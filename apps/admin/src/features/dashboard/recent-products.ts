/**
 * Rótulo da data da última venda de um produto, na lista de últimos vendidos.
 *
 * A API manda o relógio da loja SEM fuso (`2026-12-20T14:32:10`, armadilha 8). Por
 * isso o texto é fatiado, nunca passado por `new Date()`: no CI (UTC) ou num
 * aparelho fora de Brasília a hora sairia deslocada.
 *
 * - hoje → "hoje 14:32"
 * - ontem → "ontem 18:05"
 * - antes → "17/12 09:40"
 *
 * @param lastSoldAt Instante da venda, `yyyy-MM-ddTHH:mm:ss`.
 * @param today Dia de hoje (`yyyy-MM-dd`, via `toDateKey`).
 * @param yesterday Dia de ontem (`yyyy-MM-dd`).
 */
export function lastSoldLabel(lastSoldAt: string, today: string, yesterday: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(lastSoldAt);
  if (!match) return "";

  const [, year, month, day, hour, minute] = match;
  const dateKey = `${year}-${month}-${day}`;
  const time = `${hour}:${minute}`;

  if (dateKey === today) return `hoje ${time}`;
  if (dateKey === yesterday) return `ontem ${time}`;
  return `${day}/${month} ${time}`;
}
