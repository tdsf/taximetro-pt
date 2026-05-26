// Tarifário de táxi — Portugal Continental
// Fonte: Convenção tarifária DGAE / ANTRAL / FPT (em vigor desde 01/2024,
// com revisão em 06/2024). Identificação técnica: Portaria n.º 451/2023.
//
// Os valores aqui são uma referência prática. Antes de produção devem ser
// validados contra o texto oficial da convenção em vigor.
// Consulta: https://www.gov.pt (consultar tarifas de táxis).

export type TariffCode = "T1" | "T2" | "T3" | "T4";

export interface Tariff {
  code: TariffCode;
  label: string;
  description: string;
  bandeirada: number;      // EUR
  precoPorKm: number;      // EUR/km
  precoPorHora: number;    // EUR/h (marcha lenta / espera)
  tarifaMinima: number;    // EUR
}

export const TARIFFS: Record<TariffCode, Tariff> = {
  T1: {
    code: "T1",
    label: "T1 — Diurna",
    description: "Dias úteis 06h00–21h00",
    bandeirada: 3.25,
    precoPorKm: 0.51,
    precoPorHora: 15.6,
    tarifaMinima: 3.25,
  },
  T2: {
    code: "T2",
    label: "T2 — Noturna / Fim-de-semana / Feriados",
    description: "21h00–06h00, sábados, domingos e feriados",
    bandeirada: 3.9,
    precoPorKm: 0.61,
    precoPorHora: 18.72,
    tarifaMinima: 3.9,
  },
  T3: {
    code: "T3",
    label: "T3 — Extra-concelho diurna",
    description: "Serviço fora do concelho da praça, em horário diurno",
    bandeirada: 3.25,
    precoPorKm: 0.64,
    precoPorHora: 15.6,
    tarifaMinima: 3.25,
  },
  T4: {
    code: "T4",
    label: "T4 — Extra-concelho noturna / fim-de-semana",
    description: "Serviço fora do concelho da praça, à noite, fim-de-semana ou feriado",
    bandeirada: 3.9,
    precoPorKm: 0.77,
    precoPorHora: 18.72,
    tarifaMinima: 3.9,
  },
};

// Suplementos previstos na convenção.
export const SUPLEMENTOS = {
  bagagemPorVolume: 1.6,         // EUR por volume > 55x35x20 cm
  contratacaoTelefonica: 0.8,    // EUR por chamada
} as const;

// Determina a tarifa aplicável a um instante.
// - extraConcelho: viagem fora do concelho da praça → T3/T4.
// - holiday: feriado nacional → trata como off-peak (T2/T4).
export function tariffFor(date: Date, extraConcelho: boolean, holiday: boolean): Tariff {
  const day = date.getDay();              // 0 = domingo, 6 = sábado
  const hour = date.getHours();
  const isWeekend = day === 0 || day === 6;
  const isNight = hour >= 21 || hour < 6;
  const isOff = isWeekend || isNight || holiday;

  if (extraConcelho) return isOff ? TARIFFS.T4 : TARIFFS.T3;
  return isOff ? TARIFFS.T2 : TARIFFS.T1;
}
