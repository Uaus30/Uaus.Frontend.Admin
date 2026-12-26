import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FinancialClosingDto } from "@workspace/api-client-react";
import {
  closingFixture,
  currentClosingFixture,
  distributedClosingFixture,
  legacyClosingFixture,
} from "../../__tests__/fixtures";
import { ClosingDetailsDialog } from "../ClosingDetailsDialog";

function renderDetails(closing: FinancialClosingDto) {
  render(
    <ClosingDetailsDialog
      open
      closing={closing}
      isLoading={false}
      isDeleting={false}
      onClose={vi.fn()}
      onDelete={vi.fn()}
    />,
  );
}

describe("ClosingDetailsDialog", () => {
  afterEach(() => cleanup());

  it("o último fechamento pode ser excluído", () => {
    renderDetails(closingFixture);

    expect(screen.getByRole("button", { name: /Excluir fechamento/ })).toBeTruthy();
    expect(screen.queryByTestId("delete-locked")).toBeNull();
  });

  it("os outros não têm o botão, e dizem por quê", () => {
    renderDetails({ ...closingFixture, isLatest: false });

    expect(screen.queryByRole("button", { name: /Excluir fechamento/ })).toBeNull();
    expect(screen.getByTestId("delete-locked").textContent).toMatch(
      /Só o último fechamento pode ser excluído/,
    );
  });

  it("mostra os três blocos do documento, com o saldo confirmado e a explicação da diferença", () => {
    renderDetails(closingFixture);

    expect(screen.getByText("Resultado do mês")).toBeTruthy();
    expect(screen.getByText("Caixa do mês")).toBeTruthy();
    expect(screen.getByText("Rateio e retiradas")).toBeTruthy();
    expect(screen.getByText("Saldo confirmado")).toBeTruthy();
    expect(screen.getByText("Taxa da maquininha")).toBeTruthy();
  });

  it("versão 2 (23/11 a 10/12/2026): a sobra soma no lucro, como foi fechado", () => {
    renderDetails(closingFixture);

    expect(screen.getByText("Sobras de estoque")).toBeTruthy();
    expect(screen.getByText("Perda, doação, consumo e inventário")).toBeTruthy();
    expect(screen.queryByTestId("inventory-adjustments")).toBeNull();
  });

  it("versão 3: faltas e sobras da contagem à parte, fora do lucro", () => {
    renderDetails(currentClosingFixture);

    expect(screen.queryByText("Sobras de estoque")).toBeNull();
    expect(screen.getByText("Perda, doação e consumo")).toBeTruthy();
    const acertos = (screen.getByTestId("inventory-adjustments").textContent ?? "").replace(/\u00a0/g, " ");
    expect(acertos).toContain("Acertos de inventário");
    expect(acertos).toContain("R$ 22,00");
    expect(acertos).toContain("faltasR$ 38,00");
    expect(acertos).toContain("sobrasR$ 60,00");
  });

  it("versão 4: as três respostas no lugar do caixa e das retiradas digitadas", () => {
    renderDetails(distributedClosingFixture);

    expect(screen.getByTestId("closing-highlights")).toBeTruthy();
    expect(screen.getByText("O que fica na loja")).toBeTruthy();
    expect(screen.getByText("Taxas de cartão")).toBeTruthy();
    expect(screen.queryByText("Rateio e retiradas")).toBeNull();
    expect(screen.queryByText("Saldo confirmado")).toBeNull();
    // Ninguém contou o caixa: não há diferença a mostrar.
    expect(screen.queryByText("Dinheiro contado")).toBeNull();
  });

  it("versão 4 com contagem: vale o contado, com a explicação", () => {
    renderDetails({
      ...distributedClosingFixture,
      closingBalance: 850,
      balanceDifference: -22,
      balanceNotes: "Venda que não caiu",
    });

    expect(screen.getByText("Dinheiro contado")).toBeTruthy();
    expect(screen.getByText("Venda que não caiu")).toBeTruthy();
  });

  it("fechamento da conta antiga: a nota e '—' nos campos novos", () => {
    renderDetails(legacyClosingFixture);

    expect(screen.getAllByText(/Fechado com a conta antiga/).length).toBeGreaterThan(0);
    expect(screen.getByText("Descontos (só o da venda)")).toBeTruthy();
    // Vendas brutas, sobras, aportes, compras pagas, retiradas, saldos... e o retirado por sócio.
    expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(8);
  });
});
