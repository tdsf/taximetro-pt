import { SUPLEMENTOS, Tariff, tariffFor } from "./tariffs";

export interface FareInput {
  distanceMeters: number;       // distância total da rota
  durationSeconds: number;      // duração estimada com trânsito atual
  durationInTrafficSeconds?: number; // se vier do Directions API com tráfego
  rural?: boolean;
  baggageCount?: number;        // nº de volumes acima do limite
  phoneBooking?: boolean;
  startAt?: Date;               // data/hora de início do serviço
}

export interface FareBreakdown {
  tariff: Tariff;
  bandeirada: number;
  custoDistancia: number;       // EUR pelos km
  custoTempoParado: number;     // EUR pela espera/marcha lenta estimada
  suplementoBagagem: number;
  suplementoTelefone: number;
  subtotal: number;
  minimoAplicado: boolean;
  total: number;                // EUR (arredondado a 2 casas)
  km: number;
  minutos: number;
  minutosParado: number;
}

// Estima minutos em "marcha lenta" comparando a duração com tráfego e a
// duração teórica em movimento (assumindo 30 km/h em meio urbano).
function estimateIdleMinutes(
  distanceMeters: number,
  durationInTrafficSeconds: number,
): number {
  const distanceKm = distanceMeters / 1000;
  const flowingSeconds = (distanceKm / 30) * 3600;
  const idle = Math.max(0, durationInTrafficSeconds - flowingSeconds);
  return idle / 60;
}

export function calculateFare(input: FareInput): FareBreakdown {
  const startAt = input.startAt ?? new Date();
  const tariff = tariffFor(startAt, input.rural ?? false);

  const km = input.distanceMeters / 1000;
  const trafficSeconds = input.durationInTrafficSeconds ?? input.durationSeconds;
  const minutos = trafficSeconds / 60;
  const minutosParado = estimateIdleMinutes(input.distanceMeters, trafficSeconds);

  const custoDistancia = km * tariff.precoPorKm;
  const custoTempoParado = (minutosParado / 60) * tariff.precoPorHora;

  const suplementoBagagem = (input.baggageCount ?? 0) * SUPLEMENTOS.bagagemPorVolume;
  const suplementoTelefone = input.phoneBooking ? SUPLEMENTOS.contratacaoTelefonica : 0;

  const subtotal =
    tariff.bandeirada +
    custoDistancia +
    custoTempoParado +
    suplementoBagagem +
    suplementoTelefone;

  const minimoAplicado = subtotal < tariff.tarifaMinima;
  const total = Math.round((minimoAplicado ? tariff.tarifaMinima : subtotal) * 100) / 100;

  return {
    tariff,
    bandeirada: tariff.bandeirada,
    custoDistancia: round2(custoDistancia),
    custoTempoParado: round2(custoTempoParado),
    suplementoBagagem: round2(suplementoBagagem),
    suplementoTelefone: round2(suplementoTelefone),
    subtotal: round2(subtotal),
    minimoAplicado,
    total,
    km: round2(km),
    minutos: round2(minutos),
    minutosParado: round2(minutosParado),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
