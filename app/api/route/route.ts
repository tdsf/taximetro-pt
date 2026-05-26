import { NextRequest, NextResponse } from "next/server";

// Proxy para a Google Directions API. A chave nunca é exposta ao cliente.
// Pedidos: GET /api/route?origin=...&destination=...&departureTime=now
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

  const params = new URLSearchParams({
    origin,
    destination,
    key,
    mode: "driving",
    region: "pt",
    language: "pt-PT",
    departure_time: searchParams.get("departureTime") ?? "now",
    traffic_model: "best_guess",
  });

  const url = `https://maps.googleapis.com/maps/api/directions/json?${params}`;
  const res = await fetch(url, { cache: "no-store" });
  const data = await res.json();

  if (data.status !== "OK" || !data.routes?.length) {
    return NextResponse.json(
      { error: data.error_message ?? data.status ?? "no route" },
      { status: 502 },
    );
  }

  const leg = data.routes[0].legs[0];
  return NextResponse.json({
    distanceMeters: leg.distance.value,
    durationSeconds: leg.duration.value,
    durationInTrafficSeconds: leg.duration_in_traffic?.value ?? leg.duration.value,
    startAddress: leg.start_address,
    endAddress: leg.end_address,
    summary: data.routes[0].summary,
  });
}
