// Reparte a rota em segmentos por (dentro/fora do concelho da praça) × (janela tarifária).
// Recebe a polyline já decodificada, a duração total estimada e o concelho de origem.

import { haversineMeters, LatLng } from "./polyline";
import { concelhoAt, ConcelhoInfo } from "./concelhos";
import { isHoliday } from "./holidays";

export interface RouteSegment {
  distanceMeters: number;
  durationSeconds: number;
  midTimeISO: string;
  insideOrigin: boolean;
  concelho: string | null;
}

export interface SegmentResult {
  segments: RouteSegment[];
  origemConcelho: ConcelhoInfo | null;
  destinoConcelho: ConcelhoInfo | null;
}

// Chave usada para juntar arestas contíguas com a mesma classificação.
function periodKey(date: Date): string {
  const day = date.getDay();
  const hour = date.getHours();
  const weekend = day === 0 || day === 6;
  const night = hour >= 21 || hour < 6;
  const holiday = isHoliday(date);
  return weekend || night || holiday ? "off" : "day";
}

export async function buildSegments(
  points: LatLng[],
  totalDurationSeconds: number,
  startAt: Date,
): Promise<SegmentResult> {
  if (points.length < 2) {
    return { segments: [], origemConcelho: null, destinoConcelho: null };
  }

  // Comprimentos por aresta + total para distribuir tempo proporcionalmente.
  const edgeLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const l = haversineMeters(points[i], points[i + 1]);
    edgeLens.push(l);
    totalLen += l;
  }
  if (totalLen === 0) {
    return { segments: [], origemConcelho: null, destinoConcelho: null };
  }

  // Concelho por vértice (em paralelo).
  const concelhos = await Promise.all(
    points.map((p) => concelhoAt(p.lat, p.lng)),
  );
  // Preencher nulls com o vizinho anterior conhecido.
  for (let i = 0; i < concelhos.length; i++) {
    if (!concelhos[i] && i > 0) concelhos[i] = concelhos[i - 1];
  }
  for (let i = concelhos.length - 1; i >= 0; i--) {
    if (!concelhos[i] && i < concelhos.length - 1) concelhos[i] = concelhos[i + 1];
  }

  const origemConcelho = concelhos[0] ?? null;
  const destinoConcelho = concelhos[concelhos.length - 1] ?? null;
  const origemName = origemConcelho?.concelho ?? null;

  // Classificar cada aresta e juntar contíguas com a mesma chave.
  const raw: RouteSegment[] = [];
  let accumLen = 0;
  for (let i = 0; i < edgeLens.length; i++) {
    const len = edgeLens[i];
    const dur = (len / totalLen) * totalDurationSeconds;
    const midOffsetSec = ((accumLen + len / 2) / totalLen) * totalDurationSeconds;
    const midTime = new Date(startAt.getTime() + midOffsetSec * 1000);
    // Aresta classificada pelo vértice final (chegada ao ponto).
    const c = concelhos[i + 1] ?? concelhos[i];
    const inside = !!origemName && !!c && c.concelho === origemName;

    raw.push({
      distanceMeters: len,
      durationSeconds: dur,
      midTimeISO: midTime.toISOString(),
      insideOrigin: inside,
      concelho: c?.concelho ?? null,
    });
    accumLen += len;
  }

  // Juntar consecutivos com (insideOrigin × periodKey × concelho) iguais.
  const merged: RouteSegment[] = [];
  for (const s of raw) {
    const last = merged[merged.length - 1];
    const sameKey =
      last &&
      last.insideOrigin === s.insideOrigin &&
      last.concelho === s.concelho &&
      periodKey(new Date(last.midTimeISO)) === periodKey(new Date(s.midTimeISO));
    if (sameKey) {
      // Recalcular midTime como média ponderada pela distância.
      const total = last.distanceMeters + s.distanceMeters;
      const t1 = new Date(last.midTimeISO).getTime();
      const t2 = new Date(s.midTimeISO).getTime();
      const newMid = (t1 * last.distanceMeters + t2 * s.distanceMeters) / total;
      last.distanceMeters = total;
      last.durationSeconds += s.durationSeconds;
      last.midTimeISO = new Date(newMid).toISOString();
    } else {
      merged.push({ ...s });
    }
  }

  return { segments: merged, origemConcelho, destinoConcelho };
}
