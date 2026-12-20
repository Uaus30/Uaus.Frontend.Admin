import { describe, expect, it } from "vitest";
import type { PerformanceMonthDayDto } from "@workspace/api-client-react";
import { buildMonthCalendar, dayLevel, parseReferenceMonth } from "./month-calendar";

/** Dezembro/2026: o dia 1 é terça; o 6, o 13 e o 20 são domingos. */
function december(revenueByDay: Record<number, number> = {}, lastHappened = 31): PerformanceMonthDayDto[] {
  return Array.from({ length: 31 }, (_, index) => ({
    day: index + 1,
    revenue: revenueByDay[index + 1] ?? 0,
    salesCount: revenueByDay[index + 1] ? 1 : 0,
    hasHappened: index + 1 <= lastHappened,
  }));
}

describe("parseReferenceMonth", () => {
  it("lê o mês do texto, sem passar por Date (nada de fuso)", () => {
    expect(parseReferenceMonth("2026-12-20T00:00:00")).toEqual({ year: 2026, month: 12 });
    expect(parseReferenceMonth("2026-10-01")).toEqual({ year: 2026, month: 10 });
    expect(parseReferenceMonth("lixo")).toBeNull();
  });
});

describe("dayLevel", () => {
  it("dia sem venda fica fora da escala; os outros vão de fraco a forte pelo dia típico", () => {
    expect(dayLevel(0, 300)).toBe(0);
    expect(dayLevel(100, 300)).toBe(1);
    expect(dayLevel(300, 300)).toBe(2);
    expect(dayLevel(380, 300)).toBe(3);
    expect(dayLevel(600, 300)).toBe(4);
  });

  it("sem média (nenhum dia com venda), o dia com venda cai no meio", () => {
    expect(dayLevel(50, 0)).toBe(2);
  });
});

describe("buildMonthCalendar", () => {
  const month = { year: 2026, month: 12 };

  it("abre o mês na coluna certa: dia 1 é terça, então a segunda da primeira semana fica vazia", () => {
    const { columns, weeks } = buildMonthCalendar(december({ 1: 100 }), month);

    expect(columns).toEqual([1, 2, 3, 4, 5, 6]);
    expect(weeks[0][0]).toBeNull();
    expect(weeks[0][1]?.day).toBe(1);
  });

  it("domingo sem venda não ganha coluna; com venda, ganha", () => {
    expect(buildMonthCalendar(december({ 1: 100 }), month).columns).not.toContain(0);

    const withSunday = buildMonthCalendar(december({ 1: 100, 6: 80 }), month);
    expect(withSunday.columns).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it("dia que ainda não aconteceu fica sem cor, mesmo com valor", () => {
    const { weeks } = buildMonthCalendar(december({ 1: 100, 25: 999 }, 20), month);
    const cells = weeks.flat().filter((cell) => cell !== null);

    expect(cells.find((cell) => cell.day === 25)?.level).toBe(0);
    expect(cells.find((cell) => cell.day === 1)?.level).toBeGreaterThan(0);
  });

  it("a média usa só dias com venda, não o mês inteiro com zeros", () => {
    const { averageRevenue } = buildMonthCalendar(december({ 1: 100, 2: 300 }), month);

    expect(averageRevenue).toBe(200);
  });

  it("mês sem venda nenhuma monta o calendário sem quebrar", () => {
    const { weeks, averageRevenue } = buildMonthCalendar(december(), month);

    expect(averageRevenue).toBe(0);
    expect(weeks.length).toBeGreaterThan(0);
  });
});
