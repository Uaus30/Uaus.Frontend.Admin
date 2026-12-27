import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getGetPurchaseBudgetQueryKey } from "@workspace/api-client-react";

const mocks = vi.hoisted(() => ({
  useGetExpenses: vi.fn(),
  useGetReinvestments: vi.fn(),
  createExpense: vi.fn(),
  updateExpense: vi.fn(),
  createReinvestment: vi.fn(),
  toast: vi.fn(),
}));

// Só o que fala com a rede é dublado; as chaves de cache vêm do módulo real.
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetExpenses: mocks.useGetExpenses,
  useGetReinvestments: mocks.useGetReinvestments,
  createExpense: mocks.createExpense,
  updateExpense: mocks.updateExpense,
  createReinvestment: mocks.createReinvestment,
}));
vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { useWalletEntries } = await import("../useWalletEntries");

const evento = { preventDefault: vi.fn() } as unknown as React.FormEvent;

function render() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { ...renderHook(() => useWalletEntries("2026-11"), { wrapper }), invalidate };
}

describe("useWalletEntries — lançamentos da Carteira (29/11/2026)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useGetExpenses.mockReturnValue({ data: undefined, isLoading: false });
    mocks.useGetReinvestments.mockReturnValue({ data: undefined, isLoading: false });
    mocks.createExpense.mockResolvedValue({ id: 1 });
    mocks.createReinvestment.mockResolvedValue({ id: 1 });
  });

  it("lança o custo com o tipo e a descrição limpa, e relê a carteira", async () => {
    const { result, invalidate } = render();
    expect(mocks.useGetExpenses).toHaveBeenCalledWith({ month: "2026-11" });

    act(() => result.current.openNewExpense());
    act(() =>
      result.current.setExpenseForm({
        ...result.current.expenseForm,
        expenseDate: "2026-11-05",
        category: "1",
        description: "  Sacolas kraft ",
        amount: "42.5",
      }),
    );
    await act(async () => result.current.submitExpense(evento));

    await waitFor(() =>
      expect(mocks.createExpense).toHaveBeenCalledWith({
        expenseDate: "2026-11-05",
        category: 1,
        description: "Sacolas kraft",
        amount: 42.5,
        notes: null,
      }),
    );
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: getGetPurchaseBudgetQueryKey() }),
    );
    expect(result.current.expenseOpen).toBe(false);
  });

  it("1.500 no custo e no reinvestimento é mil e quinhentos (varredura, 26/12/2026)", async () => {
    const { result } = render();

    act(() => result.current.openNewExpense());
    act(() =>
      result.current.setExpenseForm({
        ...result.current.expenseForm,
        description: "Conserto do freezer",
        amount: "1.500",
      }),
    );
    await act(async () => result.current.submitExpense(evento));
    await waitFor(() =>
      expect(mocks.createExpense).toHaveBeenCalledWith(expect.objectContaining({ amount: 1500 })),
    );

    act(() => result.current.openReinvestment());
    act(() => result.current.setReinvestmentForm({ ...result.current.reinvestmentForm, amount: "1.500,00" }));
    await act(async () => result.current.submitReinvestment(evento));
    await waitFor(() =>
      expect(mocks.createReinvestment).toHaveBeenCalledWith(expect.objectContaining({ amount: 1500 })),
    );
  });

  it("custo sem descrição ou com valor zero não vai à rede", async () => {
    const { result } = render();

    act(() => result.current.openNewExpense());
    act(() => result.current.setExpenseForm({ ...result.current.expenseForm, description: "", amount: "0" }));
    await act(async () => result.current.submitExpense(evento));

    expect(mocks.createExpense).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" }));
  });

  it("olhando um mês anterior ainda aberto, o custo nasce no último dia dele, e não hoje", () => {
    // 02/12/2026 com novembro na tela: o custo não pode cair em dezembro.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 2, 10, 0));
    try {
      const { result } = render();

      act(() => result.current.openNewExpense());
      act(() => result.current.openReinvestment());

      expect(result.current.expenseForm.expenseDate).toBe("2026-11-30");
      expect(result.current.reinvestmentForm.reinvestmentDate).toBe("2026-11-30");
    } finally {
      vi.useRealTimers();
    }
  });

  it("reinveste o valor e a observação", async () => {
    const { result } = render();

    act(() => result.current.openReinvestment());
    act(() =>
      result.current.setReinvestmentForm({
        reinvestmentDate: "2026-11-20",
        amount: "300",
        notes: "Parede Uaus+",
      }),
    );
    await act(async () => result.current.submitReinvestment(evento));

    await waitFor(() =>
      expect(mocks.createReinvestment).toHaveBeenCalledWith({
        reinvestmentDate: "2026-11-20",
        amount: 300,
        notes: "Parede Uaus+",
      }),
    );
  });
});
