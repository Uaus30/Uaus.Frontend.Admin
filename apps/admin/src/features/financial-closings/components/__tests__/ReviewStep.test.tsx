import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { FinancialClosingPreviewDto } from "@workspace/api-client-react";
import { previewFixture } from "../../__tests__/fixtures";
import { checkCash } from "../../closing-balance";
import { ReviewStep } from "../ReviewStep";

const text = (element: HTMLElement) => (element.textContent ?? "").replace(/\u00a0/g, " ");

/** O passo com o estado que o hook daria a ele. */
function Harness({ preview }: { preview: FinancialClosingPreviewDto }) {
  const [counted, setCounted] = useState("");
  const [balanceNotes, setBalanceNotes] = useState("");
  return (
    <>
      <ReviewStep
        preview={preview}
        isRecalculating={false}
        costEntry={{ draft: { description: "", amount: "" }, onDraftChange: vi.fn(), onAdd: vi.fn() }}
        countedText={counted}
        onCountedChange={setCounted}
        balanceNotes={balanceNotes}
        onBalanceNotesChange={setBalanceNotes}
        cashCheck={checkCash(preview.calculatedBalance, counted, balanceNotes)}
        notes=""
        onNotesChange={vi.fn()}
      />
      <output data-testid="counted">{counted}</output>
    </>
  );
}

const renderStep = (overrides: Partial<FinancialClosingPreviewDto> = {}) =>
  render(<Harness preview={{ ...previewFixture, ...overrides }} />);

describe("ReviewStep", () => {
  it("abre com as três respostas: lucro, parte de cada sócio e o que fica na loja", () => {
    renderStep();

    const highlights = text(screen.getByTestId("closing-highlights"));
    expect(highlights).toContain("Lucro do mêsR$ 3.800,00");
    expect(highlights).toContain("Vai para os sóciosR$ 3.800,00");
    expect(highlights).toMatch(/Ana \(40.*%\)R\$ 1\.520,00/);
    expect(highlights).toMatch(/Bruno \(60.*%\)R\$ 2\.280,00/);
    expect(highlights).toContain("Fica na lojaR$ 872,00");
    expect(highlights).toContain("abre novembro");
  });

  it("não pede retirada nem saldo, e a conferência de caixa nasce recolhida", () => {
    renderStep();

    expect(screen.queryByLabelText(/retirada/i)).toBeNull();
    expect(screen.queryByLabelText(/saldo/i)).toBeNull();
    expect(screen.queryByLabelText(/Dinheiro que ficou na loja/)).toBeNull();
    expect(screen.getByRole("button", { name: /Conferir o caixa \(opcional\)/ })).toBeTruthy();
  });

  it("orienta quem vai reinvestir a lançar um aporte no mês seguinte", () => {
    renderStep();

    expect(text(document.body)).toMatch(/lance o valor em Aportes.*Capital de Giro de novembro/);
  });

  it("as linhas do que fica na loja fecham com o total", () => {
    renderStep();

    // 1.000 + 7.309 + 175 − 7.612 = 872: a conta que a tela mostra é a do servidor.
    const block = text(screen.getByText("O que fica na loja").closest("section")!);
    expect(block).toContain("R$ 1.000,00");
    expect(block).toContain("R$ 7.309,00");
    expect(block).toContain("R$ 175,00");
    expect(block).toContain("R$ 7.612,00");
    expect(block).toContain("R$ 872,00");
  });

  it("no prejuízo ninguém recebe, e ele sai do que fica na loja", () => {
    renderStep({
      netProfit: -120,
      withdrawalsTotal: 0,
      shares: previewFixture.shares.map((share) => ({ ...share, amount: -60, withdrawnAmount: 0 })),
    });

    expect(text(screen.getByTestId("closing-highlights"))).toContain("Sem lucro, não há o que distribuir.");
    // Nos destaques e na linha que o desconta do que fica na loja.
    expect(screen.getAllByText("Prejuízo do mês")).toHaveLength(2);
  });

  it("contagem com ponto de milhar não vira 'não contou'", () => {
    renderStep();

    fireEvent.click(screen.getByRole("button", { name: /Conferir o caixa/ }));
    // Num type="number" o navegador entregaria vazio, com o texto ainda na tela.
    const field = screen.getByLabelText(/Dinheiro que ficou na loja/) as HTMLInputElement;
    expect(field.type).toBe("text");
    fireEvent.change(field, { target: { value: "1.234,56" } });

    expect(text(screen.getByTestId("cash-difference"))).toContain("R$ 362,56");
  });

  it("no primeiro fechamento com saldo, diz como informar o dinheiro que já havia", () => {
    renderStep({ isImplantation: true, openingBalance: undefined, calculatedBalance: undefined });

    expect(text(document.body)).toMatch(/primeiro fechamento com saldo.*Conferir o caixa.*vale o contado/);
  });

  it("quem conta e acha diferença explica; recolher descarta a contagem", () => {
    renderStep();
    const toggle = screen.getByRole("button", { name: /Conferir o caixa/ });

    fireEvent.click(toggle);
    fireEvent.change(screen.getByLabelText(/Dinheiro que ficou na loja/), { target: { value: "850" } });
    expect(text(screen.getByTestId("cash-difference"))).toContain("-R$ 22,00");
    expect(screen.getByLabelText(/Explique a diferença/)).toBeTruthy();

    // Valor escondido não pode entrar no documento.
    fireEvent.click(toggle);
    expect(screen.getByTestId("counted").textContent).toBe("");
  });
});
