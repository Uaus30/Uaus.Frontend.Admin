import React from "react";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EXPENSE_CATEGORY,
  getFinancialReportSummaryQueryKey,
  getGetCapitalContributionsQueryKey,
  getGetExpensesQueryKey,
  getGetFinancialClosingsQueryKey,
  getGetPurchaseBudgetQueryKey,
  type FinancialClosingNextDto,
} from "@workspace/api-client-react";
import { closingFixture, previewFixture } from "../../__tests__/fixtures";

const mocks = vi.hoisted(() => ({
  useGetFinancialClosings: vi.fn(),
  useGetFinancialClosingNext: vi.fn(),
  previewFinancialClosing: vi.fn(),
  createFinancialClosing: vi.fn(),
  createExpense: vi.fn(),
  toast: vi.fn(),
}));

// Só o que fala com a rede é dublado — as chaves de cache vêm do módulo real.
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  useGetFinancialClosings: mocks.useGetFinancialClosings,
  useGetFinancialClosingNext: mocks.useGetFinancialClosingNext,
  previewFinancialClosing: mocks.previewFinancialClosing,
  createFinancialClosing: mocks.createFinancialClosing,
  createExpense: mocks.createExpense,
}));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { useNewClosing } = await import("../useNewClosing");

type Hook = { current: ReturnType<typeof useNewClosing> };

const freezer = { description: "Conserto do freezer", amount: "300,00" };

/** Outubro aguarda fechamento; setembro (o último) deixou R$ 1.000. */
const nextOctober: FinancialClosingNextDto = {
  month: "2026-10",
  periodStart: "2026-10-01T00:00:00",
  periodEnd: "2026-10-31T00:00:00",
  isImplantation: false,
  previousClosingBalance: 1000,
};

function createWrapper(queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

/** Abre o diálogo e calcula a prévia do mês sugerido (outubro). */
async function previewSuggested(result: Hook) {
  act(() => result.current.openNewClosing());
  expect(result.current.competence.month).toBe(10);
  await act(async () => {
    result.current.handleCalculatePreview();
  });
  await waitFor(() => expect(result.current.step).toBe("conferencia"));
}

/** Digita o custo esquecido e clica em lançar. */
async function addFreezer(result: Hook) {
  act(() => result.current.costEntry.onDraftChange(freezer));
  await act(async () => {
    result.current.costEntry.onAdd();
  });
}

describe("useNewClosing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 23, 10, 0));
    mocks.useGetFinancialClosings.mockReturnValue({
      data: { data: [closingFixture], page: 1, limit: 200, total: 1, totalPages: 1 },
      isLoading: false,
    });
    mocks.useGetFinancialClosingNext.mockReturnValue({ data: nextOctober, isLoading: false, isError: false });
    mocks.previewFinancialClosing.mockResolvedValue(previewFixture);
    mocks.createExpense.mockResolvedValue(31);
    mocks.createFinancialClosing.mockResolvedValue(9);
  });

  afterEach(() => vi.useRealTimers());

  it("sugere o mês que aguarda fechamento e trava os outros, cada um com o motivo", () => {
    const { result } = renderHook(() => useNewClosing(), { wrapper: createWrapper() });

    act(() => result.current.openNewClosing());
    const { competence } = result.current;

    expect({ year: competence.year, month: competence.month }).toEqual({ year: 2026, month: 10 });
    expect(competence.monthOptions[9]).toMatchObject({ availability: "disponivel", disabled: false });
    expect(competence.monthOptions[8]).toMatchObject({ availability: "fechado", disabled: true });
    expect(competence.monthOptions[10]).toMatchObject({
      availability: "aguardando",
      disabled: true,
      statusLabel: "Aguardando outubro",
    });
    expect(competence.monthOptions[7]).toMatchObject({ availability: "anterior", disabled: true });
    expect(competence.monthOptions[11]).toMatchObject({ availability: "nao-iniciado" });
  });

  it("não calcula a prévia de um mês travado pela corrente de saldos", async () => {
    const { result } = renderHook(() => useNewClosing(), { wrapper: createWrapper() });

    act(() => result.current.openNewClosing());
    act(() => result.current.competence.handleMonthChange(11));
    await act(async () => {
      result.current.handleCalculatePreview();
    });

    expect(mocks.previewFinancialClosing).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Mês indisponível", variant: "destructive" }),
    );
  });

  it("calcula a prévia só com o mês, e já dá para fechar sem digitar nada", async () => {
    const { result } = renderHook(() => useNewClosing(), { wrapper: createWrapper() });

    await previewSuggested(result);

    expect(mocks.previewFinancialClosing).toHaveBeenCalledWith({
      periodStart: "2026-10-01",
      periodEnd: "2026-10-31",
    });
    expect(result.current.canConfirm).toBe(true);
  });

  it("fecha sem contagem: vai saldo nulo, e quem calcula é o servidor", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useNewClosing(), { wrapper: createWrapper(queryClient) });

    await previewSuggested(result);
    act(() => result.current.setNotes("  Primeiro mês com saldo  "));
    await act(async () => {
      result.current.handleConfirmClosing();
    });

    await waitFor(() => expect(result.current.open).toBe(false));
    expect(mocks.createFinancialClosing).toHaveBeenCalledWith({
      periodStart: "2026-10-01",
      periodEnd: "2026-10-31",
      closingBalance: null,
      balanceNotes: null,
      notes: "Primeiro mês com saldo",
    });
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Mês fechado",
        description: expect.stringContaining("aporte em novembro"),
      }),
    );
    for (const queryKey of [
      getGetFinancialClosingsQueryKey(),
      getGetPurchaseBudgetQueryKey(),
      getGetCapitalContributionsQueryKey(),
      getGetExpensesQueryKey(),
    ]) {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey });
    }
  });

  it("quem conta o caixa vê o contado, e explica a diferença acima de R$ 1,00", async () => {
    const { result } = renderHook(() => useNewClosing(), { wrapper: createWrapper() });

    await previewSuggested(result);
    act(() => result.current.setCountedText("850"));
    expect(result.current.preview).toMatchObject({ closingBalance: 850, balanceDifference: -22 });
    expect(result.current.canConfirm).toBe(false);

    await act(async () => {
      result.current.handleConfirmClosing();
    });
    expect(mocks.createFinancialClosing).not.toHaveBeenCalled();

    act(() => result.current.setBalanceNotes("  Venda que não caiu "));
    await act(async () => {
      result.current.handleConfirmClosing();
    });
    await waitFor(() =>
      expect(mocks.createFinancialClosing).toHaveBeenCalledWith(
        expect.objectContaining({ closingBalance: 850, balanceNotes: "Venda que não caiu" }),
      ),
    );
  });

  it("custo esquecido vira custo da Carteira no último dia do mês, e a prévia é refeita", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useNewClosing(), { wrapper: createWrapper(queryClient) });

    await previewSuggested(result);
    mocks.previewFinancialClosing.mockResolvedValue({ ...previewFixture, netProfit: 3500 });
    await addFreezer(result);

    expect(result.current.costEntry.draft).toEqual({ description: "", amount: "" });
    expect(mocks.createExpense.mock.calls[0][0]).toEqual({
      expenseDate: "2026-10-31",
      category: EXPENSE_CATEGORY.Occasional,
      description: "Conserto do freezer",
      amount: 300,
    });
    await waitFor(() => expect(result.current.preview?.netProfit).toBe(3500));
    expect(result.current.canConfirm).toBe(true);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: getGetExpensesQueryKey() });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: getFinancialReportSummaryQueryKey() });
  });

  it("com o mês em andamento o custo leva a data de hoje — a futura seria recusada", async () => {
    mocks.useGetFinancialClosings.mockReturnValue({
      data: { data: [], page: 1, limit: 200, total: 0, totalPages: 0 },
      isLoading: false,
    });
    mocks.useGetFinancialClosingNext.mockReturnValue({
      data: {
        ...nextOctober,
        month: "2026-11",
        periodStart: "2026-11-01T00:00:00",
        periodEnd: "2026-11-30T00:00:00",
      },
      isLoading: false,
      isError: false,
    });
    const { result } = renderHook(() => useNewClosing(), { wrapper: createWrapper() });

    act(() => result.current.openNewClosing());
    await act(async () => {
      result.current.handleCalculatePreview();
    });
    await waitFor(() => expect(result.current.step).toBe("conferencia"));
    await addFreezer(result);

    expect(mocks.createExpense.mock.calls[0][0]).toMatchObject({ expenseDate: "2026-11-23" });
  });

  it("custo digitado e não lançado trava o fechar — senão o lucro iria a mais para os sócios", async () => {
    const { result } = renderHook(() => useNewClosing(), { wrapper: createWrapper() });

    await previewSuggested(result);
    act(() => result.current.costEntry.onDraftChange({ description: "Freezer", amount: "" }));
    expect(result.current.blockedReason).toMatch(/custo digitado que não foi lançado/);
    await act(async () => {
      result.current.handleConfirmClosing();
    });
    expect(mocks.createFinancialClosing).not.toHaveBeenCalled();

    act(() => result.current.costEntry.onDraftChange({ description: "", amount: "" }));
    expect(result.current.canConfirm).toBe(true);
  });

  it("custo recusado: avisa, não refaz a prévia e mantém o que foi digitado", async () => {
    mocks.createExpense.mockRejectedValue(new Error("O mês já foi fechado!"));
    const { result } = renderHook(() => useNewClosing(), { wrapper: createWrapper() });

    await previewSuggested(result);
    await addFreezer(result);

    // O que foi digitado continua lá, e fechar sem resolver deixaria o custo de fora.
    expect(result.current.costEntry.draft).toEqual(freezer);
    expect(result.current.canConfirm).toBe(false);
    expect(mocks.previewFinancialClosing).toHaveBeenCalledTimes(1);
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Erro ao lançar o custo" }));
  });

  it("custo lançado mas recálculo falhou: fechar fica travado até a conta voltar", async () => {
    const { result } = renderHook(() => useNewClosing(), { wrapper: createWrapper() });

    await previewSuggested(result);
    mocks.previewFinancialClosing.mockRejectedValueOnce(new Error("Sem conexão"));
    await addFreezer(result);
    await waitFor(() => expect(result.current.isCalculating).toBe(false));

    // A tela mostra um lucro sem o custo que já está na Carteira.
    expect(result.current.canConfirm).toBe(false);
    expect(result.current.blockedReason).toMatch(/a conta não foi refeita/);

    act(() => result.current.backToCompetence());
    await act(async () => {
      result.current.handleCalculatePreview();
    });
    await waitFor(() => expect(result.current.canConfirm).toBe(true));
  });

  it("mantém o diálogo aberto e mostra a recusa do servidor", async () => {
    mocks.createFinancialClosing.mockRejectedValue(new Error("Feche 09/2026 antes!"));
    const { result } = renderHook(() => useNewClosing(), { wrapper: createWrapper() });

    await previewSuggested(result);
    await act(async () => {
      result.current.handleConfirmClosing();
    });

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Erro ao confirmar o fechamento",
          description: "Feche 09/2026 antes!",
        }),
      ),
    );
    expect(result.current.open).toBe(true);
  });

  it("voltar ao mês descarta a prévia e a contagem, e mantém a observação", async () => {
    const { result } = renderHook(() => useNewClosing(), { wrapper: createWrapper() });

    await previewSuggested(result);
    act(() => result.current.setCountedText("850"));
    act(() => result.current.setNotes("Mês de Natal"));
    act(() => result.current.backToCompetence());

    expect(result.current.preview).toBeNull();
    expect(result.current.countedText).toBe("");
    expect(result.current.notes).toBe("Mês de Natal");
    expect(result.current.canConfirm).toBe(false);
  });

  it("sem o next (consulta falhou), sugere o último mês encerrado e não trava pela sequência", () => {
    mocks.useGetFinancialClosingNext.mockReturnValue({ data: undefined, isLoading: false, isError: true });
    const { result } = renderHook(() => useNewClosing(), { wrapper: createWrapper() });

    act(() => result.current.openNewClosing());

    expect(result.current.competence.month).toBe(10);
    expect(result.current.competence.monthOptions[7]).toMatchObject({ availability: "disponivel" });
  });
});
