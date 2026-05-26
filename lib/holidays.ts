// Feriados nacionais fixos de Portugal.
// Móveis (Sexta Santa, Páscoa, Corpo de Deus, Carnaval) não incluídos por agora.

const FIXED: ReadonlyArray<[number, number]> = [
  [1, 1],   // Ano Novo
  [4, 25],  // Liberdade
  [5, 1],   // Trabalhador
  [6, 10],  // Portugal
  [8, 15],  // Assunção
  [10, 5],  // Implantação da República
  [11, 1],  // Todos os Santos
  [12, 1],  // Restauração da Independência
  [12, 8],  // Imaculada Conceição
  [12, 25], // Natal
];

export function isHoliday(date: Date): boolean {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return FIXED.some(([mm, dd]) => mm === m && dd === d);
}
