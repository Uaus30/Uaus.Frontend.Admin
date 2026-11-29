import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CashCountExpectedDto } from "@workspace/api-client-react";
import { CashCountModal } from "../CashCountModal";
import { cashCountPreview, type CashCountForm } from "../../lib/cash-count";
import type { CashCountState } from "../../hooks/useCashCount";

const expected: CashCountExpectedDto = {
  canCount: true,
  month: "2026-11",
  openingBalance: 2000,
  revenue: 1000,
  contributions: 200,
  purchasesPaid: 400,
  variableCosts: 80,
  previousAdjustments: 0,
  expectedBeforeFixedCosts: 2720,
  fixedCosts: [{ fixedCostId: 1, name: "Aluguel", amount: 500, paidInLastCount: false }],
};

function state(form: Partial<CashCountForm>, overrides: Partial<CashCountState> = {}): CashCountState {
  const full: CashCountForm = {
    drawer: "",
    bank: "",
    cardReceivable: "",
    paidFixedCostIds: [],
    notes: "",
    ...form,
  };
  return {
    open: true,
    close: vi.fn(),
    expected,
    isLoadingExpected: false,
    expectedError: null,
    form: full,
    setForm: vi.fn(),
    toggleFixedCost: vi.fn(),
    preview: cashCountPreview(expected, full),
    submit: vi.fn(),
    isSaving: false,
    ...overrides,
  } as unknown as CashCountState;
}

// O Checkbox do Radix mede o próprio tamanho; o jsdom não tem ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

describe("CashCountModal — conferir caixa (29/11/2026)", () => {
  it("a falta aparece em vermelho e o motivo vira obrigatório", () => {
    render(<CashCountModal state={state({ drawer: "2200", paidFixedCostIds: [1] })} />);

    expect(screen.getByTestId("cash-count-result").dataset.outcome).toBe("shortfall");
    expect(screen.getByText(/^Faltam R\$\s20,00$/)).toBeTruthy();
    expect(screen.getByText(/Faltou dinheiro/)).toBeTruthy();
    expect(screen.getByLabelText("Aluguel")).toBeTruthy();
  });

  it("a sobra aparece em verde, sem exigir motivo", () => {
    render(<CashCountModal state={state({ drawer: "2800" })} />);

    expect(screen.getByTestId("cash-count-result").dataset.outcome).toBe("surplus");
    expect(screen.getByText(/^Sobrou R\$\s80,00$/)).toBeTruthy();
    expect(screen.queryByText(/Faltou dinheiro/)).toBeNull();
  });

  it("sem nada digitado, o resultado espera em vez de acusar falta", () => {
    render(<CashCountModal state={state({})} />);

    expect(screen.getByTestId("cash-count-result").dataset.outcome).toBe("pending");
    expect(screen.getByText("Digite o que contou")).toBeTruthy();
    expect(screen.queryByText(/Faltou dinheiro/)).toBeNull();
  });

  it("sem o fechamento do mês anterior, só explica por quê", () => {
    const bloqueado = { ...expected, canCount: false, blockedReason: "Feche outubro/2026 primeiro." };
    render(<CashCountModal state={state({}, { expected: bloqueado, preview: null })} />);

    expect(screen.getByText("Feche outubro/2026 primeiro.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Registrar conferência" })).toBeNull();
  });
});
