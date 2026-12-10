import { describe, it, expect } from "vitest";
import { buildMonthRhythm, rhythmLabelLayout } from "../rhythm";
import type { DashboardMonthly, MonthDayPoint, MonthSummary } from "../types";

/**
 * Mês com `daily` reais por dia já vivido. `today` é o último dia que aconteceu;
 * os seguintes vêm com `hasHappened: false` e o acumulado parado, como o backend
 * manda (`BuildMonthDays`).
 */
function month(daysInMonth: number, today: number, daily: number, label = "Dezembro/2026"): MonthSummary {
  const days: MonthDayPoint[] = Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const hasHappened = day <= today;
    return {
      day,
      revenue: hasHappened ? daily : 0,
      profit: 0,
      accumulatedRevenue: daily * Math.min(day, today),
      accumulatedProfit: 0,
      salesCount: hasHappened && daily > 0 ? 1 : 0,
      hasHappened,
    };
  });

  return {
    year: 2026,
    month: 12,
    label,
    startDate: "2026-12-01T00:00:00",
    endDate: "2026-12-31T00:00:00",
    daysElapsed: today,
    daysInMonth,
    isCurrentMonth: today < daysInMonth,
    revenue: daily * today,
    profit: 0,
    discount: 0,
    salesCount: today,
    itemsCount: today,
    averageTicket: daily,
    marginPercentage: 0,
    dailyAverageRevenue: daily,
    days,
  };
}

function monthly(current: MonthSummary, previous: MonthSummary, projectedRevenue: number): DashboardMonthly {
  return {
    currentMonth: current,
    previousMonth: previous,
    previousMonthSameDayRevenue: 0,
    previousMonthSameDayProfit: 0,
    previousMonthSameDaySalesCount: 0,
    projectedRevenue,
    projectedProfit: 0,
    history: [],
    reference: { startDate: "", endDate: "", daysWithSales: 0, averageRevenue: 0, weekdays: [] },
  };
}

describe("buildMonthRhythm", () => {
  it("projeta de hoje até o último dia, terminando no projectedRevenue do backend", () => {
    // Dia 10 de 31, R$ 300/dia: R$ 3.000 até aqui, projeção de R$ 9.300.
    const rhythm = buildMonthRhythm(monthly(month(31, 10, 300), month(30, 30, 250, "Novembro/2026"), 9300));

    expect(rhythm.today).toEqual({ day: 10, value: 3000 });
    expect(rhythm.projectionEnd).toEqual({ day: 31, value: 9300 });

    const byDay = (day: number) => rhythm.points[day - 1];
    expect(byDay(9).projection).toBeNull();
    expect(byDay(10).projection).toBe(3000);
    expect(byDay(20).projection).toBeCloseTo(6000, 6);
    expect(byDay(31).projection).toBe(9300);
  });

  it("usa o número do backend na ponta, mesmo quando ele não é a reta exata do acumulado", () => {
    // O card de Faturamento escreve o projectedRevenue; o gráfico não pode chegar a outro valor.
    const rhythm = buildMonthRhythm(monthly(month(31, 10, 300), month(30, 30, 250), 9123.45));
    expect(rhythm.points[30].projection).toBe(9123.45);
    expect(rhythm.projectionEnd?.value).toBe(9123.45);
  });

  it("a curva do mês corrente para hoje e a do anterior vai até o fim dele", () => {
    const rhythm = buildMonthRhythm(monthly(month(31, 10, 300), month(30, 30, 250), 9300));

    expect(rhythm.points).toHaveLength(31);
    expect(rhythm.points[9].current).toBe(3000);
    expect(rhythm.points[10].current).toBeNull();
    expect(rhythm.points[29].previous).toBe(7500);
    expect(rhythm.points[30].previous).toBeNull();
  });

  it("mês corrente mais curto que o anterior: a projeção acaba no último dia dele", () => {
    // Fevereiro (28) depois de janeiro (31): o eixo vai até 31, a projeção até 28.
    const rhythm = buildMonthRhythm(monthly(month(28, 14, 100), month(31, 31, 100), 2800));

    expect(rhythm.projectionEnd).toEqual({ day: 28, value: 2800 });
    expect(rhythm.points[27].projection).toBe(2800);
    expect(rhythm.points[28].projection).toBeNull();
    expect(rhythm.points[30].projection).toBeNull();
  });

  it("sem projeção no último dia do mês: ela coincidiria com o real", () => {
    const rhythm = buildMonthRhythm(monthly(month(31, 31, 300), month(30, 30, 250), 9300));

    expect(rhythm.today).toEqual({ day: 31, value: 9300 });
    expect(rhythm.projectionEnd).toBeNull();
    expect(rhythm.points.every((point) => point.projection === null)).toBe(true);
  });

  it("sem projeção com o mês ainda sem venda: a reta ficaria deitada no zero", () => {
    const rhythm = buildMonthRhythm(monthly(month(31, 1, 0), month(30, 30, 250), 0));

    expect(rhythm.today).toEqual({ day: 1, value: 0 });
    expect(rhythm.projectionEnd).toBeNull();
    expect(rhythm.points.every((point) => point.projection === null)).toBe(true);
  });

  it("a ponta da projeção é o número do backend exato, sem resto de ponto flutuante", () => {
    // 0,3 + (0,93 − 0,3) × 1 dá 0,9300000000000002 em ponto flutuante.
    const current = month(31, 30, 0.01);
    current.days[29].accumulatedRevenue = 0.3;
    const rhythm = buildMonthRhythm(monthly(current, month(30, 30, 250), 0.93));
    expect(rhythm.points[30].projection).toBe(0.93);
  });

  it("no dia 1 a projeção já sai do acumulado de hoje", () => {
    const rhythm = buildMonthRhythm(monthly(month(31, 1, 400), month(30, 30, 250), 12400));

    expect(rhythm.points[0].projection).toBe(400);
    expect(rhythm.points[15].projection).toBeCloseTo(6400, 6);
    expect(rhythm.points[30].projection).toBe(12400);
  });
});

describe("rhythmLabelLayout", () => {
  const layoutAt = (today: number, daysInMonth = 31, previousDays = 30) =>
    rhythmLabelLayout(
      buildMonthRhythm(
        monthly(month(daysInMonth, today, 300), month(previousDays, previousDays, 250), 300 * daysInMonth),
      ),
    );

  it("escreve a projeção na ponta com 4 dias ou mais faltando, e na legenda com menos", () => {
    expect(layoutAt(27).projectionOnLine).toBe(true);
    expect(layoutAt(28).projectionOnLine).toBe(false);
    expect(layoutAt(30).projectionOnLine).toBe(false);
  });

  it("põe o rótulo de hoje à esquerda nos dois últimos dias do eixo, para não sair cortado", () => {
    expect(layoutAt(29).todayPosition).toBe("top");
    expect(layoutAt(30).todayPosition).toBe("left");
    expect(layoutAt(31).todayPosition).toBe("left");
  });

  it("conta a borda pelo eixo, que é o do mês mais longo, e não pelo mês corrente", () => {
    // Novembro (30) depois de outubro (31): o eixo vai até 31 e o dia 29 ainda tem folga.
    expect(layoutAt(29, 30, 31).todayPosition).toBe("top");
    // Novembro depois de setembro (30): o eixo acaba no 30 e o 29 já é o penúltimo.
    expect(layoutAt(29, 30, 30).todayPosition).toBe("left");
  });
});
