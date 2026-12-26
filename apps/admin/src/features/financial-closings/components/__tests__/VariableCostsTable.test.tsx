import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CostDraft } from "../../closing-balance";
import { VariableCostsTable } from "../VariableCostsTable";

const freezer = { description: "Conserto do freezer", amount: 300 };

const descriptionInput = () => screen.getByLabelText("Descrição do custo que faltou") as HTMLInputElement;
const amountInput = () => screen.getByLabelText("Valor do custo que faltou") as HTMLInputElement;
const addButton = () => screen.getByRole("button", { name: /lançar custo/i }) as HTMLButtonElement;

/** Preenche o formulário de lançamento com o que for passado. */
function fillForm({ description, amount }: { description?: string; amount?: string }) {
  if (description !== undefined) fireEvent.change(descriptionInput(), { target: { value: description } });
  if (amount !== undefined) fireEvent.change(amountInput(), { target: { value: amount } });
}

/** A tabela com o rascunho que o hook guardaria. */
function Editable({
  onAdd,
  isRecalculating,
}: {
  onAdd: (draft: CostDraft) => void;
  isRecalculating?: boolean;
}) {
  const [draft, setDraft] = useState<CostDraft>({ description: "", amount: "" });
  return (
    <VariableCostsTable
      items={[freezer]}
      total={300}
      entry={{ draft, onDraftChange: setDraft, onAdd: () => onAdd(draft) }}
      isRecalculating={isRecalculating}
    />
  );
}

describe("VariableCostsTable", () => {
  it("lança o que foi digitado, no formato pt-BR, pelo botão ou pelo Enter", () => {
    const onAdd = vi.fn();
    render(<Editable onAdd={onAdd} />);

    fillForm({ description: "Conserto do freezer", amount: "1.300,50" });
    fireEvent.click(addButton());
    fireEvent.keyDown(amountInput(), { key: "Enter" });

    expect(onAdd).toHaveBeenCalledTimes(2);
    expect(onAdd).toHaveBeenCalledWith({ description: "Conserto do freezer", amount: "1.300,50" });
  });

  it.each([
    ["sem descrição", { description: "   ", amount: "300" }],
    ["sem valor", { description: "Conserto", amount: "" }],
    ["com valor zero", { description: "Conserto", amount: "0" }],
    ["com valor negativo", { description: "Conserto", amount: "-10" }],
    ["com valor ilegível", { description: "Conserto", amount: "trezentos" }],
  ])("não deve lançar %s", (_caso, form) => {
    // Valor negativo entraria como receita disfarçada de custo, e o documento
    // diria que o mês foi melhor do que foi. O backend também recusa.
    const onAdd = vi.fn();
    render(<Editable onAdd={onAdd} />);

    fillForm(form);

    expect(addButton().disabled).toBe(true);
    fireEvent.click(addButton());
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("trava o lançamento enquanto o servidor calcula, inclusive pelo Enter", () => {
    const onAdd = vi.fn();
    const { rerender } = render(<Editable onAdd={onAdd} />);
    fillForm({ description: "Laços", amount: "20" });
    rerender(<Editable onAdd={onAdd} isRecalculating />);

    expect(addButton().disabled).toBe(true);
    fireEvent.keyDown(amountInput(), { key: "Enter" });
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("corrigir e excluir são na Carteira", () => {
    render(<Editable onAdd={vi.fn()} />);

    expect(screen.getByRole("link", { name: "Carteira" }).getAttribute("href")).toBe("/financeiro/painel");
    expect(screen.queryByRole("button", { name: /remover/i })).toBeNull();
  });

  it("deve sumir no documento confirmado sem gasto eventual", () => {
    // Sem handlers a tabela é só de leitura: tabela vazia num fechamento
    // confirmado seria ruído, porque ali não há nada a lançar.
    const { container } = render(<VariableCostsTable items={[]} total={0} />);

    expect(container.innerHTML).toBe("");
  });

  it("deve listar sem formulário no documento confirmado", () => {
    render(<VariableCostsTable items={[freezer]} total={300} />);

    expect(screen.queryByText("Conserto do freezer")).not.toBeNull();
    expect(screen.queryByRole("button", { name: /lançar custo/i })).toBeNull();
  });
});
