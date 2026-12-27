import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getGetCashCountExpectedQueryKey,
  getGetPurchaseBudgetQueryKey,
  type CashCountExpectedDto,
} from "@workspace/api-client-react";

const mocks = vi.hoisted(() => ({
  useGetCashCounts: vi.fn(),
  useGetCashCountExpected: vi.fn(),
  createCashCount: vi.fn(),
  deleteCashCount: vi.fn(),
  toast: vi.fn(),
}));

// Só o que fala com a rede é dublado; as chaves de cache vêm do módulo real.
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetCashCounts: mocks.useGetCashCounts,
  useGetCashCountExpected: mocks.useGetCashCountExpected,
  createCashCount: mocks.createCashCount,
  deleteCashCount: mocks.deleteCashCount,
}));
vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { useCashCount } = await import("../useCashCount");

const evento = { preventDefault: vi.fn() } as unknown as React.FormEvent;

const expected: CashCountExpectedDto = {
  canCount: true,
  month: "2026-11",
  openingBalance: 2000,
  revenue: 1000,
  contributions: 200,
  purchasesPaid: 400,
  variableCosts: 80,
  previousAdjustments: -20,
  expectedBeforeFixedCosts: 2700,
  fixedCosts: [
    { fixedCostId: 1, name: "Aluguel", amount: 500, paidInLastCount: true },
    { fixedCostId: 2, name: "Luz", amount: 100, paidInLastCount: false },
  ],
};

function render() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { ...renderHook(() => useCashCount("2026-11", true), { wrapper }), invalidate };
}

describe("useCashCount — conferência de caixa da Carteira (29/11/2026)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useGetCashCounts.mockReturnValue({ data: undefined, isLoading: false });
    mocks.useGetCashCountExpected.mockReturnValue({
      data: expected,
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
    });
    mocks.createCashCount.mockResolvedValue({ id: 1 });
  });

  it("só busca o previsto com a modal aberta e começa com os fixos da última contagem marcados", async () => {
    const { result } = render();
    expect(mocks.useGetCashCountExpected).toHaveBeenLastCalledWith({
      query: { enabled: false, staleTime: 0, refetchOnWindowFocus: false },
    });

    act(() => result.current.openCount());

    expect(mocks.useGetCashCountExpected).toHaveBeenLastCalledWith({
      query: { enabled: true, staleTime: 0, refetchOnWindowFocus: false },
    });
    await waitFor(() => expect(result.current.form.paidFixedCostIds).toEqual([1]));
    expect(result.current.isLoadingExpected).toBe(false);
    expect(result.current.preview?.expected).toBe(2200);
  });

  it("dois cliques seguidos nos fixos guardam os dois (smoke de 29/11/2026)", async () => {
    const { result } = render();
    act(() => result.current.openCount());
    await waitFor(() => expect(result.current.isLoadingExpected).toBe(false));

    act(() => {
      result.current.toggleFixedCost(2, true);
      result.current.toggleFixedCost(1, false);
    });

    expect(result.current.form.paidFixedCostIds).toEqual([2]);
  });

  it("a falta sem motivo não chega ao servidor", async () => {
    const { result } = render();
    act(() => result.current.openCount());
    await waitFor(() => expect(result.current.isLoadingExpected).toBe(false));

    act(() => result.current.setForm({ ...result.current.form, drawer: "2100" }));
    await act(async () => result.current.submit(evento));

    expect(mocks.createCashCount).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Informe o motivo da falta" }));
  });

  it("com o motivo, grava o contado e os fixos pagos e relê a carteira", async () => {
    const { result, invalidate } = render();
    act(() => result.current.openCount());
    await waitFor(() => expect(result.current.isLoadingExpected).toBe(false));

    act(() => result.current.toggleFixedCost(2, true));
    act(() =>
      result.current.setForm({
        ...result.current.form,
        drawer: "250",
        bank: "1800,50",
        notes: "  Troco dado a mais ",
      }),
    );
    await act(async () => result.current.submit(evento));

    await waitFor(() =>
      expect(mocks.createCashCount).toHaveBeenCalledWith({
        drawerAmount: 250,
        bankAmount: 1800.5,
        cardReceivableAmount: 0,
        paidFixedCostIds: [1, 2],
        notes: "Troco dado a mais",
      }),
    );
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: getGetPurchaseBudgetQueryKey() }),
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: getGetCashCountExpectedQueryKey() });
    expect(result.current.open).toBe(false);
  });

  it("valor ilegível é recusado, e não gravado como zero", async () => {
    const { result } = render();
    act(() => result.current.openCount());
    await waitFor(() => expect(result.current.isLoadingExpected).toBe(false));

    act(() => result.current.setForm({ ...result.current.form, drawer: "2.200", bank: ",", notes: "Troco" }));
    await act(async () => result.current.submit(evento));

    expect(mocks.createCashCount).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Confira os valores contados" }),
    );
  });

  it("recusada pelo servidor, a modal fica aberta e relê o previsto (revisão de 29/11/2026)", async () => {
    mocks.createCashCount.mockRejectedValue(new Error("A contagem ficou R$ 30,00 abaixo do previsto"));
    const { result, invalidate } = render();
    act(() => result.current.openCount());
    await waitFor(() => expect(result.current.isLoadingExpected).toBe(false));

    act(() => result.current.setForm({ ...result.current.form, drawer: "2200" }));
    await act(async () => result.current.submit(evento));

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: getGetCashCountExpectedQueryKey() }),
    );
    expect(result.current.open).toBe(true);
    expect(result.current.form.drawer).toBe("2200");
  });

  it("não envia sem nada contado nem quando a conferência está bloqueada", async () => {
    const { result } = render();
    act(() => result.current.openCount());
    await waitFor(() => expect(result.current.isLoadingExpected).toBe(false));
    await act(async () => result.current.submit(evento));
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Informe o que foi contado" }));

    mocks.useGetCashCountExpected.mockReturnValue({
      data: { ...expected, canCount: false, blockedReason: "Feche outubro/2026 primeiro." },
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
    });
    const bloqueado = render();
    act(() => bloqueado.result.current.openCount());
    act(() => bloqueado.result.current.setForm({ ...bloqueado.result.current.form, drawer: "100" }));
    await act(async () => bloqueado.result.current.submit(evento));
    expect(mocks.createCashCount).not.toHaveBeenCalled();
  });
});
