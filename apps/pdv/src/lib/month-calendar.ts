import type { PerformanceMonthDayDto } from "@workspace/api-client-react";

/**
 * Calendário do mês corrente da modal de Desempenho (20/12/2026): o "Faturamento
 * por dia" do painel administrativo, só de leitura e sem lucro.
 *
 * As regras ficam aqui, fora do componente, porque são elas que decidem o que a
 * tela afirma — em que coluna cai cada dia e que tom ele recebe.
 */

/** Segunda a sábado; o domingo só ganha coluna se alguma venda caiu nele. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export type CalendarDay = PerformanceMonthDayDto & {
  /** 0 é domingo, como em `Date.getDay()`. */
  dayOfWeek: number;
  /** Nível da cor, de 0 (sem venda) a 4 (bem acima do dia típico). */
  level: 0 | 1 | 2 | 3 | 4;
};

export type CalendarWeek = Array<CalendarDay | null>;

export type MonthCalendar = {
  /** Dias da semana de cada coluna (0 é domingo), na ordem exibida. */
  columns: number[];
  weeks: CalendarWeek[];
  /** Média dos dias com venda — a régua das cores. Zero sem nenhuma venda. */
  averageRevenue: number;
};

/** Ano e mês de `referenceDate`, lidos do TEXTO (`2026-12-20T00:00:00`): sem `Date`, sem fuso. */
export function parseReferenceMonth(referenceDate: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})/.exec(referenceDate);
  return match ? { year: Number(match[1]), month: Number(match[2]) } : null;
}

/**
 * Nível da cor pelo múltiplo do dia típico (a média dos dias com venda do mês).
 * Quatro níveis bastam no balcão: a leitura é "dia fraco, normal ou forte".
 */
export function dayLevel(revenue: number, average: number): CalendarDay["level"] {
  if (revenue <= 0) return 0;
  if (average <= 0) return 2;

  const ratio = revenue / average;
  if (ratio < 0.6) return 1;
  if (ratio < 1.1) return 2;
  if (ratio < 1.5) return 3;
  return 4;
}

/**
 * Monta as semanas do mês, de segunda a sábado.
 *
 * @param days Os dias do mês, do 1 ao último.
 * @param month Ano e mês a que os dias pertencem.
 */
export function buildMonthCalendar(
  days: PerformanceMonthDayDto[],
  month: { year: number; month: number },
): MonthCalendar {
  const dayOfWeekOf = (day: number) => new Date(month.year, month.month - 1, day).getDay();

  const withSales = days.filter((day) => day.hasHappened && day.revenue > 0);
  const averageRevenue = withSales.length
    ? withSales.reduce((sum, day) => sum + day.revenue, 0) / withSales.length
    : 0;

  const hasSundaySales = withSales.some((day) => dayOfWeekOf(day.day) === 0);
  const columns: number[] = WEEK_ORDER.filter((dayOfWeek) => dayOfWeek !== 0 || hasSundaySales);

  const weeks: CalendarWeek[] = [];
  let current: CalendarWeek | null = null;

  for (const day of days) {
    const dayOfWeek = dayOfWeekOf(day.day);
    // A semana abre na segunda (ou no dia 1); domingo sem coluna não aparece.
    if (current === null || dayOfWeek === 1) {
      current = columns.map(() => null);
      weeks.push(current);
    }

    const column = columns.indexOf(dayOfWeek);
    if (column < 0) continue;

    current[column] = {
      ...day,
      dayOfWeek,
      level: day.hasHappened ? dayLevel(day.revenue, averageRevenue) : 0,
    };
  }

  return { columns, weeks: weeks.filter((week) => week.some((cell) => cell !== null)), averageRevenue };
}
