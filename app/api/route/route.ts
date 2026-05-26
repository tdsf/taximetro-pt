import { NextRequest, NextResponse } from "next/server";
import { decodePolyline } from "@/lib/polyline";
import { buildSegments } from "@/lib/segments";

export const runtime = "nodejs";

// Proxy para a Google Directions API. A chave nunca é exposta ao cliente.
// GET /api/route?origin=...&destination=...&departureTime=now&startAt=ISO
export async function GET(req: NextRequest) {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "GOOGLE_MAPS_API_KEY missing" }, { status: 500 });
  }

  const { searchParams } = new URL(req.url);
  const origin = searchParams.get("origin");
  const destination = searchParams.get("destination");
  if (!origin || !destination) {
    return NextResponse.json({ error: "origin and destination are required" }, { status: 400 });
  }
  const startAtParam = searchParams.get("startAt");
  const startAt = startAtParam ? new Date(startAtParam) : new Date();

  const outbound = await fetchDirections(origin, destination, key, searchParams.get("departureTime"));
  if ("error" in outbound) {
    return NextResponse.json({ error: outbound.error }, { status: 502 });
  }
  const { leg, polyline, summary } = outbound;

  const points = decodePolyline(polyline);
  const trafficSeconds = leg.duration_in_traffic?.value ?? leg.duration.value;
  const { segments, origemConcelho, destinoConcelho } = await buildSegments(
    points,
    trafficSeconds,
    startAt,
  );

  // Retorno em vazio: chamar Directions ao contrário apenas se concelhos diferem.
  let distanciaRegressoMeters: number | null = null;
  if (
    origemConcelho &&
    destinoConcelho &&
    origemConcelho.concelho !== destinoConcelho.concelho
  ) {
    const back = await fetchDirections(destination, origin, key, "now");
    if (!("error" in back)) {
      distanciaRegressoMeters = back.leg.distance.value;
    }
  }

  return NextResponse.json({
    distanceMeters: leg.distance.value,
    durationSeconds: leg.duration.value,
    durationInTrafficSeconds: trafficSeconds,
    startAddress: leg.start_address,
    endAddress: leg.end_address,
    summary,
    polyline,
    segments,
    origemConcelho: origemConcelho?.concelho ?? null,
    destinoConcelho: destinoConcelho?.concelho ?? null,
    origemDistrito: origemConcelho?.distrito ?? null,
    destinoDistrito: destinoConcelho?.distrito ?? null,
    distanciaRegressoMeters,
  });
}

interface DirectionsLeg {
  distance: { value: number };
  duration: { value: number };
  duration_in_traffic?: { value: number };
  start_address: string;
  end_address: string;
}

async function fetchDirections(
  origin: string,
  destination: string,
  key: string,
  departureTime: string | null,
): Promise<
  | { leg: DirectionsLeg; polyline: string; summary: string }
  | { error: string }
> {
  const params = new URLSearchParams({
    origin,
    destination,
    key,
    mode: "driving",
    region: "pt",
    language: "pt-PT",
    departure_time: departureTime ?? "now",
    traffic_model: "best_guess",
  });
  const url = `https://maps.googleapis.com/maps/api/directions/json?${params}`;
  const res = await fetch(url, { cache: "no-store" });
  const data = await res.json();
  if (data.status !== "OK" || !data.routes?.length) {
    return { error: data.error_message ?? data.status ?? "no route" };
  }
  const route = data.routes[0];
  return {
    leg: route.legs[0] as DirectionsLeg,
    polyline: route.overview_polyline?.points ?? "",
    summary: route.summary ?? "",
  };
}
