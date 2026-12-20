/**
 * Escolha do mês do gráfico "Faturamento por dia".
 *
 * Mês é sempre o par `{ year, month }` (mês de 1 a 12), nunca uma `Date`: o dia 1
 * à meia-noite desliza para o mês anterior quando alguém o converte por UTC
 * (armadilha 2 do CLAUDE.md).
 */
export type MonthKey = { year: number; month: number };

export function sameMonth(a: MonthKey, b: MonthKey): boolean {
  return a.year === b.year && a.month === b.month;
}

/** Desloca o mês em `delta` meses (negativo volta no tempo). */
export function shiftMonth(key: MonthKey, delta: number): MonthKey {
  const index = key.year * 12 + (key.month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** O mês de uma data da API (`2026-03-01T00:00:00`), lido do texto — sem `Date`, sem fuso. */
export function monthKeyOf(value: string): MonthKey | null {
  const match = /^(\d{4})-(\d{2})/.exec(value);
  return match ? { year: Number(match[1]), month: Number(match[2]) } : null;
}

/**
 * Os meses que o seletor oferece, do mais recente (o corrente) ao mais antigo: o
 * mês da primeira venda. Sem venda nenhuma, só o corrente.
 *
 * Teto de 120 meses: dez anos de lista num seletor já é relatório, e protege a
 * tela de uma data de primeira venda absurda.
 */
export function monthOptions(current: MonthKey, earliest: MonthKey | null): MonthKey[] {
  const options: MonthKey[] = [current];
  if (!earliest) return options;

  for (let step = 1; step < 120; step++) {
    const key = shiftMonth(current, -step);
    if (key.year * 12 + key.month < earliest.year * 12 + earliest.month) break;
    options.push(key);
  }
  return options;
}

/** `yyyy-MM` do mês — o valor do seletor. */
export function monthValue(key: MonthKey): string {
  return `${key.year}-${String(key.month).padStart(2, "0")}`;
}

/** Primeiro e último dia do mês em `yyyy-MM-dd`, para pedir as observações dele. */
export function monthRange(key: MonthKey): { startDate: string; endDate: string } {
  const mm = String(key.month).padStart(2, "0");
  const lastDay = new Date(key.year, key.month, 0).getDate();
  return {
    startDate: `${key.year}-${mm}-01`,
    endDate: `${key.year}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}
