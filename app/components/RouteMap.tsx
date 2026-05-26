"use client";

import { useEffect, useRef } from "react";
import { decodePolyline } from "@/lib/polyline";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface Props {
  polyline: string;
  startLabel?: string;
  endLabel?: string;
}

// Ícones default do Leaflet referenciam imagens via webpack. Em Next basta
// reconfigurar para apontar para o CDN ou recriar com SVG inline.
const icon = L.divIcon({
  className: "route-pin",
  html: `<div style="
    width:14px;height:14px;border-radius:50%;
    background:var(--accent,#ffce00);border:2px solid #111;
    box-shadow:0 0 0 2px rgba(0,0,0,.25);"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

export default function RouteMap({ polyline, startLabel, endLabel }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const points = decodePolyline(polyline).map((p) => [p.lat, p.lng] as [number, number]);
    if (points.length < 2) return;

    if (!mapRef.current) {
      mapRef.current = L.map(ref.current, { zoomControl: true, attributionControl: true });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(mapRef.current);
    }
    const map = mapRef.current;

    // Limpar layers anteriores (rota e marcadores).
    map.eachLayer((layer) => {
      if (layer instanceof L.Polyline || layer instanceof L.Marker) map.removeLayer(layer);
    });

    const line = L.polyline(points, { color: "#ffce00", weight: 5, opacity: 0.9 }).addTo(map);
    L.marker(points[0], { icon }).addTo(map).bindTooltip(startLabel ?? "Origem");
    L.marker(points[points.length - 1], { icon }).addTo(map).bindTooltip(endLabel ?? "Destino");

    map.fitBounds(line.getBounds(), { padding: [20, 20] });
  }, [polyline, startLabel, endLabel]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return <div ref={ref} style={{ height: 320, borderRadius: 12, overflow: "hidden" }} />;
}
