import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProfitHeadline } from "../ProfitHeadline";
import { ProfitPodium } from "../ProfitPodium";
import { ProfitRow } from "../ProfitRow";
import { BUCKETS_DE_TESTE, RELATORIO_DE_TESTE, liderDeTeste } from "../../__tests__/fixtures";

/**
 * O alerta vermelho nas três peças da tela (04/12/2026): a manchete, o pódio e
 * a linha do ranking. O pedido do dono foi que o campeão esgotado ou acabando
 * se DESTACASSE dos demais — antes ele saía no mesmo âmbar de "estoque curto".
 */

describe("ProfitHeadline — campeões em falta", () => {
  it("abre um aviso vermelho com a contagem e o lucro em jogo", () => {
    render(
      <ProfitHeadline
        report={{
          ...RELATORIO_DE_TESTE,
          summary: {
            ...RELATORIO_DE_TESTE.summary,
            stockOutLeaders: 3,
            runningOutLeaders: 4,
            shortageProfit: 1234.5,
          },
        }}
      />,
    );

    const aviso = screen.getByRole("alert");
    expect(aviso.textContent).toMatch(/3 campeões esgotados e 4 acabando/);
    expect(aviso.textContent).toMatch(/1\.234,50 do lucro do período/);
    // Vermelho de verdade, e não o âmbar do dinheiro parado.
    expect(aviso.className).toContain("text-destructive");
  });

  it("cala quando nenhum campeão está em falta", () => {
    render(<ProfitHeadline report={RELATORIO_DE_TESTE} />);

    expect(screen.queryByRole("alert")).toBeNull();
    // O aviso âmbar de quem perdeu ritmo continua onde estava.
    expect(screen.getByText(/25 campeões perderam/)).toBeTruthy();
  });
});

describe("ProfitPodium — medalha com a prateleira vazia", () => {
  it("o cartão em falta ganha a faixa vermelha com o prazo escrito", () => {
    const [ouro, prata, bronze] = RELATORIO_DE_TESTE.leaders;
    render(
      <ProfitPodium
        podium={[
          { ...ouro, archetype: "Workhorse", alert: "RunningOut", stock: 2, coverageDays: 3.4 },
          prata,
          bronze,
        ]}
        buckets={BUCKETS_DE_TESTE}
      />,
    );

    const faixas = screen.getAllByRole("alert");
    expect(faixas).toHaveLength(1);
    expect(faixas[0].textContent).toMatch(/Acabando/);
    expect(faixas[0].textContent).toMatch(/Restam 2 peças — acaba em 3 dias/);
  });

  it("sem falta, nenhuma faixa", () => {
    render(<ProfitPodium podium={RELATORIO_DE_TESTE.leaders} buckets={BUCKETS_DE_TESTE} />);

    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("ProfitRow — campeão esgotado", () => {
  it("a linha diz Esgotado em texto e pinta o saldo de vermelho", () => {
    const { container } = render(
      <ol>
        <ProfitRow
          leader={liderDeTeste({ archetype: "Workhorse", alert: "StockOut", stock: 0, coverageDays: 0 })}
          buckets={BUCKETS_DE_TESTE}
          median={4.98}
        />
      </ol>,
    );

    // Cor nunca sozinha: a palavra é o que sobrevive à impressão em preto e branco.
    expect(screen.getByText("Esgotado")).toBeTruthy();
    expect(screen.getByText(/cada dia sem ele é lucro que não entra/)).toBeTruthy();
    expect(container.querySelector("li")?.className).toContain("border-destructive/40");

    for (const saldo of screen.getAllByText(/sem estoque/)) {
      expect(saldo.className).toContain("text-destructive");
    }
  });
});
