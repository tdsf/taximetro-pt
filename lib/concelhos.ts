// Resolve concelho (município) a partir de coordenadas usando CAOP em GeoJSON.
// O ficheiro `data/concelhos.geojson` é carregado uma vez à primeira invocação
// e fica em cache no módulo. Ver README para como obter o ficheiro.

import { readFile } from "node:fs/promises";
import path from "node:path";

export interface ConcelhoInfo {
  concelho: string;
  distrito: string;
}

type Ring = [number, number][]; // [lng, lat]
type Polygon = Ring[];          // [outer, hole1, hole2, ...]

interface GeoJsonFeature {
  type: "Feature";
  properties: Record<string, unknown> | null;
  geometry:
    | { type: "Polygon"; coordinates: Polygon }
    | { type: "MultiPolygon"; coordinates: Polygon[] }
    | { type: string; coordinates: unknown };
}
interface GeoJsonFC {
  type: "FeatureCollection";
  features: GeoJsonFeature[];
}

interface IndexedFeature {
  info: ConcelhoInfo;
  polygons: Polygon[];          // MultiPolygon = vários, Polygon = um
  bbox: [number, number, number, number]; // minLng, minLat, maxLng, maxLat
}

let index: IndexedFeature[] | null = null;
let loadPromise: Promise<IndexedFeature[] | null> | null = null;

async function load(): Promise<IndexedFeature[] | null> {
  if (index) return index;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const file = path.join(process.cwd(), "data", "concelhos.geojson");
    try {
      const raw = await readFile(file, "utf8");
      const fc = JSON.parse(raw) as GeoJsonFC;
      index = fc.features.map(buildFeature).filter((f): f is IndexedFeature => f !== null);
      return index;
    } catch (err) {
      // Sem CAOP disponível: a lógica de concelho fica desativada e tudo
      // será tratado como intra-concelho. Avisar em runtime uma vez.
      console.warn(
        `[concelhos] data/concelhos.geojson não disponível (${(err as Error).message}); ` +
          `tarifa extra-concelho não será aplicada.`,
      );
      index = [];
      return index;
    }
  })();
  return loadPromise;
}

function buildFeature(f: GeoJsonFeature): IndexedFeature | null {
  const props = (f.properties ?? {}) as Record<string, unknown>;
  const concelho = pickString(props, ["concelho", "Concelho", "NAME_2", "MUNICIPIO"]);
  const distrito = pickString(props, ["distrito", "Distrito", "NAME_1", "DISTRITO"]) ?? "";
  if (!concelho) return null;

  const geom = f.geometry;
  let polygons: Polygon[];
  if (geom.type === "Polygon") polygons = [geom.coordinates as Polygon];
  else if (geom.type === "MultiPolygon") polygons = geom.coordinates as Polygon[];
  else return null;

  let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity;
  for (const poly of polygons) {
    for (const [lng, lat] of poly[0]) {
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  }

  return {
    info: { concelho, distrito },
    polygons,
    bbox: [minLng, minLat, maxLng, maxLat],
  };
}

function pickString(props: Record<string, unknown>, keys: string[]): string | null {
  for (const k of keys) {
    const v = props[k];
    if (typeof v === "string" && v.length > 0) return v;
  }
  return null;
}

// Ray-casting point-in-polygon. Considera buracos.
function pointInPolygon(lng: number, lat: number, polygon: Polygon): boolean {
  let inside = false;
  for (let r = 0; r < polygon.length; r++) {
    const ring = polygon[r];
    let ringInside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      const intersect =
        yi > lat !== yj > lat &&
        lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) ringInside = !ringInside;
    }
    // anel exterior (r==0) define entrada; anéis seguintes são buracos.
    if (r === 0) inside = ringInside;
    else if (ringInside) inside = false;
  }
  return inside;
}

export async function concelhoAt(lat: number, lng: number): Promise<ConcelhoInfo | null> {
  const idx = await load();
  if (!idx) return null;
  for (const f of idx) {
    const [minLng, minLat, maxLng, maxLat] = f.bbox;
    if (lng < minLng || lng > maxLng || lat < minLat || lat > maxLat) continue;
    for (const poly of f.polygons) {
      if (pointInPolygon(lng, lat, poly)) return f.info;
    }
  }
  return null;
}

export async function concelhosAvailable(): Promise<boolean> {
  const idx = await load();
  return !!idx && idx.length > 0;
}
