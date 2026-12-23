import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SaleReturnForm, SaleReturnList, StoreCreditTicket, type SaleReturnEntry } from "../sale-return";

function renderForm(overrides: Partial<Parameters<typeof SaleReturnForm>[0]> = {}) {
  const props = {
    lines: [
      { id: 1, name: "Fone", detail: "2 un · pago R$ 30,00", max: 2, quantity: 1, value: "R$ 15,00" },
      { id: 2, name: "Capa", detail: "Já devolvido", max: 0, quantity: 0, value: "" },
    ],
    onQuantityChange: vi.fn(),
    reasonOptions: [
      { value: 1, label: "Defeito" },
      { value: 5, label: "Outro" },
    ],
    reason: 1,
    onReasonChange: vi.fn(),
    destinationOptions: [
      { value: 1, label: "Volta ao estoque" },
      { value: 2, label: "Perda" },
    ],
    destination: 2,
    onDestinationChange: vi.fn(),
    notes: "",
    onNotesChange: vi.fn(),
    ...overrides,
  };
  render(<SaleReturnForm {...props} />);
  return props;
}

describe("SaleReturnForm", () => {
  it("soma e tira unidades só da linha que ainda pode voltar", () => {
    const props = renderForm();

    fireEvent.click(screen.getByRole("button", { name: "Devolver mais uma unidade de Fone" }));
    fireEvent.click(screen.getByRole("button", { name: "Tirar uma unidade de Fone" }));

    expect(props.onQuantityChange).toHaveBeenNthCalledWith(1, 1, 2);
    expect(props.onQuantityChange).toHaveBeenNthCalledWith(2, 1, 0);
    expect(screen.queryByRole("button", { name: /Capa/ })).toBeNull();
  });

  it("não passa do que foi comprado", () => {
    renderForm({
      lines: [{ id: 1, name: "Fone", detail: "2 un", max: 2, quantity: 2, value: "R$ 30,00" }],
    });

    expect(screen.getByRole("button", { name: /mais uma/ }).hasAttribute("disabled")).toBe(true);
  });

  it("tocar no motivo já escolhido não o desmarca", () => {
    const props = renderForm();

    fireEvent.click(screen.getByRole("radio", { name: "Defeito" }));

    expect(props.onReasonChange).toHaveBeenCalledWith(1);
  });
});

describe("SaleReturnList", () => {
  const entry: SaleReturnEntry = {
    id: 7,
    title: "Devolução · 22/12/2026",
    amount: "R$ 15,00",
    items: ["1x Fone (defeito)"],
    notes: null,
    creditCode: "TR2345",
    creditStatus: "Em aberto",
    undone: false,
    canUndo: true,
  };

  it("oferece desfazer só enquanto dá", () => {
    const onUndo = vi.fn();
    render(<SaleReturnList entries={[entry, { ...entry, id: 8, canUndo: false }]} onUndo={onUndo} />);

    fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));

    expect(onUndo).toHaveBeenCalledWith(7);
  });
});

describe("StoreCreditTicket", () => {
  it("mostra o código e o valor", () => {
    render(<StoreCreditTicket code="TR2345" amount="R$ 15,00" hint="Sem validade" />);

    expect(screen.getByText("TR2345")).toBeDefined();
    expect(screen.getByText("R$ 15,00")).toBeDefined();
  });
});
