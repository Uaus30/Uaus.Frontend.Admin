import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { useMonthHeatmap } from "../useMonthHeatmap";
import type { DashboardMonthly, MonthSummary } from "../../types";

const getDashboardMonthView = vi.fn();
const saveDailyNote = vi.fn();
const deleteDailyNote = vi.fn();
const useGetDailyNotes = vi.fn();

vi.mock("@/features/dashboard/api", () => ({
  getDashboardMonthView: (...args: unknown[]) => getDashboardMonthView(...args),
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  saveDailyNote: (...args: unknown[]) => saveDailyNote(...args),
  deleteDailyNote: (...args: unknown[]) => deleteDailyNote(...args),
  useGetDailyNotes: (...args: unknown[]) => useGetDailyNotes(...args),
}));

function summary(year: number, month: number): MonthSummary {
  return { year, month, label: `${month}/${year}`, days: [] } as unknown as MonthSummary;
}

const monthly = {
  currentMonth: summary(2026, 12),
  previousMonth: summary(2026, 11),
  reference: { averageRevenue: 300 },
  earliestMonth: "2026-09-01T00:00:00",
} as unknown as DashboardMonthly;

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe("useMonthHeatmap", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useGetDailyNotes.mockReturnValue({ data: [{ date: "2026-12-08", text: "Maringá" }] });
  });

  it("abre no mês corrente SEM pedir o mês ao servidor e oferece os meses desde a primeira venda", () => {
    const { result } = renderHook(() => useMonthHeatmap(monthly), { wrapper: createWrapper() });

    expect(getDashboardMonthView).not.toHaveBeenCalled();
    expect(result.current.month).toBe(monthly.currentMonth);
    expect(result.current.options.map((o) => `${o.year}-${o.month}`)).toEqual([
      "2026-12",
      "2026-11",
      "2026-10",
      "2026-9",
    ]);
    expect(result.current.notes).toEqual({ "2026-12-08": "Maringá" });
  });

  it("outro mês vem do endpoint de mês, com a régua dele, e pede as observações desse mês", async () => {
    getDashboardMonthView.mockResolvedValue({
      month: summary(2026, 10),
      previousMonth: summary(2026, 9),
      reference: { averageRevenue: 250 },
    });
    const { result } = renderHook(() => useMonthHeatmap(monthly), { wrapper: createWrapper() });

    act(() => result.current.selectMonth({ year: 2026, month: 10 }));

    await waitFor(() => expect(result.current.month?.month).toBe(10));
    expect(getDashboardMonthView).toHaveBeenCalledWith({ year: 2026, month: 10 });
    expect(result.current.reference).toEqual({ averageRevenue: 250 });
    expect(useGetDailyNotes).toHaveBeenLastCalledWith({ startDate: "2026-10-01", endDate: "2026-10-31" });
  });

  it("voltar ao mês corrente descarta a escolha e volta a usar o que já estava carregado", async () => {
    getDashboardMonthView.mockResolvedValue({ month: summary(2026, 10), previousMonth: summary(2026, 9) });
    const { result } = renderHook(() => useMonthHeatmap(monthly), { wrapper: createWrapper() });

    act(() => result.current.selectMonth({ year: 2026, month: 10 }));
    await waitFor(() => expect(result.current.isCurrent).toBe(false));
    act(() => result.current.selectMonth({ year: 2026, month: 12 }));

    expect(result.current.isCurrent).toBe(true);
    expect(result.current.month).toBe(monthly.currentMonth);
  });

  it("texto com conteúdo grava a observação; texto vazio apaga", async () => {
    saveDailyNote.mockResolvedValue({ date: "2026-12-08", text: "Maringá" });
    deleteDailyNote.mockResolvedValue(undefined);
    const { result } = renderHook(() => useMonthHeatmap(monthly), { wrapper: createWrapper() });

    await act(() => result.current.saveNote("2026-12-08", "  Maringá  "));
    expect(saveDailyNote).toHaveBeenCalledWith("2026-12-08", { text: "Maringá" });

    await act(() => result.current.saveNote("2026-12-08", "   "));
    expect(deleteDailyNote).toHaveBeenCalledWith("2026-12-08");
  });

  it("sem o mensal carregado fica carregando", () => {
    const { result } = renderHook(() => useMonthHeatmap(undefined), { wrapper: createWrapper() });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.options).toEqual([]);
  });
});
