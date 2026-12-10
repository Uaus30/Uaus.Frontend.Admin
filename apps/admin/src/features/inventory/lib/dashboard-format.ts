import type { InventoryDashboardMonthDto } from "../types";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "2026-12" → "dez/26". Chave fora do formato volta como veio. */
export function monthLabel(key: string): string {
  const [ano, mes] = key.split("-").map(Number);
  if (!ano || !mes || mes < 1 || mes > 12) return key;
  return `${MESES[mes - 1]}/${String(ano).slice(-2)}`;
}

/** Percentual com uma casa, no formato brasileiro: "62,9%". */
export function formatPercent1(value: number): string {
  return `${value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

/** "R$ 1,2 mil", "R$ 37 mil": para o eixo, onde o número inteiro não cabe. */
export function compactMoney(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000)
    return `${(value / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (abs >= 1_000)
    return `${(value / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: abs >= 10_000 ? 0 : 1 })} mil`;
  return String(Math.round(value));
}

/**
 * Somas do período do "investido × vendido": o que entrou em compra e o que
 * saiu vendido, a custo. A diferença NÃO é a variação do estoque — baixa,
 * acerto de contagem e compra ainda a caminho também mexem nele —, e por isso a
 * tela a chama de "compra a mais que a venda", não de "o estoque cresceu".
 */
export function summarizeMonths(months: InventoryDashboardMonthDto[]) {
  const invested = months.reduce((total, month) => total + month.invested, 0);
  const costOfSales = months.reduce((total, month) => total + month.costOfSales, 0);
  return { invested, costOfSales, difference: invested - costOfSales };
}

/** "dura 120 dias no ritmo atual", ou "sem venda nos últimos 90 dias" quando não há ritmo. */
export function describeStockDays(days: number | undefined): string {
  if (days === undefined) return "sem venda nos últimos 90 dias";
  return `dura ${days.toLocaleString("pt-BR")} ${days === 1 ? "dia" : "dias"} no ritmo atual`;
}
