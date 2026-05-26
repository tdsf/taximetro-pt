import { SUPLEMENTOS, Tariff, tariffFor } from "./tariffs";
import { isHoliday } from "./holidays";
import type { RouteSegment } from "./segments";

export interface FareInput {
  segments: RouteSegment[];
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  totalDurationInTrafficSeconds?: number;
  origemConcelho?: string | null;
  destinoConcelho?: string | null;
  distanciaRegressoMeters?: number | null;
  baggageCount?: number;
  phoneBooking?: boolean;
  startAt?: Date;
}

export interface FareSegmentBreakdown {
  tariff: Tariff;
  km: number;
  minutos: number;
  minutosParado: number;
  insideOrigin: boolean;
  concelho: string | null;
  custoDistancia: number;
  custoTempoParado: number;
  midTimeISO: string;
}

export interface FareBreakdown {
  segmentos: FareSegmentBreakdown[];
  primeiraTarifa: Tariff;
  bandeirada: number;
  custoDistancia: number;
  custoTempoParado: number;
  suplementoBagagem: number;
  suplementoTelefone: number;
  custoRetorno: number;
  retornoTariff: Tariff | null;
  retornoKm: number;
  subtotal: number;
  minimoAplicado: boolean;
  total: number;
  km: number;
  minutos: number;
  minutosParado: number;
}

// Estima minutos em marcha lenta para um segmento, assumindo 30 km/h teórico.
function estimateIdleMinutes(distanceMeters: number, durationSeconds: number): number {
  const distanceKm = distanceMeters / 1000;
  const flowingSeconds = (distanceKm / 30) * 3600;
  const idle = Math.max(0, durationSeconds - flowingSeconds);
  return idle / 60;
}

export function calculateFare(input: FareInput): FareBreakdown {
  const startAt = input.startAt ?? new Date();

  // Se não há segmentos (CAOP indisponível ou polyline vazia), tratar tudo
  // como um único segmento intra-concelho com a duração total.
  const segs: RouteSegment[] =
    input.segments.length > 0
      ? input.segments
      : [
          {
            distanceMeters: input.totalDistanceMeters,
            durationSeconds: input.totalDurationInTrafficSeconds ?? input.totalDurationSeconds,
            midTimeISO: new Date(
              startAt.getTime() + (input.totalDurationSeconds / 2) * 1000,
            ).toISOString(),
            insideOrigin: true,
            concelho: input.origemConcelho ?? null,
          },
        ];

  const segmentos: FareSegmentBreakdown[] = segs.map((s) => {
    const midTime = new Date(s.midTimeISO);
    const tariff = tariffFor(midTime, !s.insideOrigin, isHoliday(midTime));
    const km = s.distanceMeters / 1000;
    const minutos = s.durationSeconds / 60;
    const minutosParado = estimateIdleMinutes(s.distanceMeters, s.durationSeconds);
    const custoDistancia = km * tariff.precoPorKm;
    const custoTempoParado = (minutosParado / 60) * tariff.precoPorHora;
    return {
      tariff,
      km,
      minutos,
      minutosParado,
      insideOrigin: s.insideOrigin,
      concelho: s.concelho,
      custoDistancia,
      custoTempoParado,
      midTimeISO: s.midTimeISO,
    };
  });

  const primeiraTarifa = segmentos[0].tariff;
  const bandeirada = primeiraTarifa.bandeirada;

  const custoDistancia = sum(segmentos.map((s) => s.custoDistancia));
  const custoTempoParado = sum(segmentos.map((s) => s.custoTempoParado));

  // Retorno em vazio: se origem e destino estão em concelhos diferentes,
  // cobrar a distância de regresso à tarifa extra-concelho da hora de chegada.
  let custoRetorno = 0;
  let retornoTariff: Tariff | null = null;
  let retornoKm = 0;
  const diffConcelho =
    !!input.origemConcelho &&
    !!input.destinoConcelho &&
    input.origemConcelho !== input.destinoConcelho;
  if (diffConcelho && input.distanciaRegressoMeters && input.distanciaRegressoMeters > 0) {
    const lastSeg = segmentos[segmentos.length - 1];
    const arrival = new Date(lastSeg.midTimeISO);
    retornoTariff = tariffFor(arrival, true, isHoliday(arrival));
    retornoKm = input.distanciaRegressoMeters / 1000;
    custoRetorno = retornoKm * retornoTariff.precoPorKm;
  }

  const suplementoBagagem = (input.baggageCount ?? 0) * SUPLEMENTOS.bagagemPorVolume;
  const suplementoTelefone = input.phoneBooking ? SUPLEMENTOS.contratacaoTelefonica : 0;

  const subtotal =
    bandeirada +
    custoDistancia +
    custoTempoParado +
    custoRetorno +
    suplementoBagagem +
    suplementoTelefone;

  const minimoAplicado = subtotal < primeiraTarifa.tarifaMinima;
  const total = round2(minimoAplicado ? primeiraTarifa.tarifaMinima : subtotal);

  const km = sum(segmentos.map((s) => s.km));
  const minutos = sum(segmentos.map((s) => s.minutos));
  const minutosParado = sum(segmentos.map((s) => s.minutosParado));

  return {
    segmentos: segmentos.map((s) => ({
      ...s,
      km: round2(s.km),
      minutos: round2(s.minutos),
      minutosParado: round2(s.minutosParado),
      custoDistancia: round2(s.custoDistancia),
      custoTempoParado: round2(s.custoTempoParado),
    })),
    primeiraTarifa,
    bandeirada,
    custoDistancia: round2(custoDistancia),
    custoTempoParado: round2(custoTempoParado),
    suplementoBagagem: round2(suplementoBagagem),
    suplementoTelefone: round2(suplementoTelefone),
    custoRetorno: round2(custoRetorno),
    retornoTariff,
    retornoKm: round2(retornoKm),
    subtotal: round2(subtotal),
    minimoAplicado,
    total,
    km: round2(km),
    minutos: round2(minutos),
    minutosParado: round2(minutosParado),
  };
}

function sum(xs: number[]): number {
  let s = 0;
  for (const x of xs) s += x;
  return s;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
