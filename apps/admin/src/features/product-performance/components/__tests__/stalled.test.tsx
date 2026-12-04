import { fireEvent, render, screen, within } from "@testing-library/react";
import { XCircle } from "lucide-react";
import { describe, expect, it } from "vitest";
import type { ProductGroupSummaryDto, ProductPerformanceItemDto } from "@workspace/api-client-react";
import { PerformanceComparison } from "../PerformanceComparison";
import { ProductRankingTable } from "../ProductRankingTable";
import { PARAMETROS, parado } from "./fixtures";

/**
 * A lista dos parados (04/12/2026) e o lado deles na comparação.
 *
 * Antes os parados tomavam a lista dos piores inteira — os cem piores não
 * tinham vendido nada em trinta dias, e quem vendia mal nunca aparecia. O que se
 * protege aqui é a leitura própria da lista: o dinheiro preso e há quanto tempo,
 * sem uma coluna de notas zero que não distingue ninguém.
 */

function tabelaDosParados(products: ProductPerformanceItemDto[]) {
  return (
    <ProductRankingTable
      title="Parados"
      description="pelo dinheiro preso"
      icon={XCircle}
      variant="stalled"
      products={products}
      total={products.length}
      fullSize={401}
      parameters={PARAMETROS}
      focusLabel={null}
      emptyMessage="vazio"
      onExport={() => undefined}
      exporting={false}
    />
  );
}

const nomes = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((linha) => within(linha).getAllByRole("cell")[1].textContent);

describe("ProductRankingTable — parados", () => {
  it("troca nota, vendidos e giro por custo parado e tempo sem vender", () => {
    render(tabelaDosParados([parado({ productName: "CHAPEU PESCADOR", stockCost: 104.4 })]));

    expect(screen.getByText("Custo parado")).toBeTruthy();
    expect(screen.getByText("Sem vender")).toBeTruthy();

    // Uma coluna de zeros não ordena nem distingue ninguém.
    expect(screen.queryByText("Nota")).toBeNull();
    expect(screen.queryByText("Vendidos")).toBeNull();
    expect(screen.queryByText("Em risco")).toBeNull();
    expect(screen.getByText("Queimar estoque")).toBeTruthy();
  });

  it("nunca ter vendido é dito por extenso, e o tempo de casa vai embaixo", () => {
    render(
      tabelaDosParados([
        parado({ productId: 1, productName: "NUNCA SAIU", daysWithoutSelling: null, daysInStore: 190 }),
        parado({ productId: 2, productName: "SAIU UMA VEZ", daysWithoutSelling: 45, daysInStore: 400 }),
      ]),
    );

    // Vermelho sozinho não sobrevive à impressão em preto e branco; o texto sim.
    expect(screen.getByText("nunca vendeu")).toBeTruthy();
    expect(screen.getByText("há 45 dias")).toBeTruthy();
    expect(screen.getByText("na loja há 6 meses")).toBeTruthy();
    expect(screen.getByText("na loja há 13 meses")).toBeTruthy();
  });

  it("a margem é a de entrada, dizendo que é ela", () => {
    render(tabelaDosParados([parado({ productName: "CHAPEU PESCADOR", price: 20, costPrice: 5 })]));

    // R$ 20 de preço contra R$ 5 do último lote: 75% de espaço para descontar —
    // a informação que decide se dá para queimar o estoque.
    expect(screen.getByText("75,0%")).toBeTruthy();
    // E a origem em texto, não só num tom apagado: a tela vai impressa ao balcão.
    expect(screen.getByText("entrada")).toBeTruthy();
  });

  it("abre pelo dinheiro preso e reordena pelo tempo sem vender", () => {
    render(
      tabelaDosParados([
        parado({
          productId: 1,
          productName: "CARO RECENTE",
          stockCost: 900,
          daysWithoutSelling: 40,
          rank: 1,
        }),
        parado({
          productId: 2,
          productName: "MEDIO ANTIGO",
          stockCost: 300,
          daysWithoutSelling: 200,
          rank: 2,
        }),
        parado({
          productId: 3,
          productName: "BARATO NUNCA",
          stockCost: 20,
          daysWithoutSelling: null,
          rank: 3,
        }),
      ]),
    );

    // A mesma ordem do servidor: o custo na prateleira.
    expect(nomes()).toEqual([
      expect.stringContaining("CARO RECENTE"),
      expect.stringContaining("MEDIO ANTIGO"),
      expect.stringContaining("BARATO NUNCA"),
    ]);

    // Pelo tempo, quem nunca vendeu vem antes de qualquer número de dias.
    fireEvent.click(screen.getByRole("button", { name: /Sem vender/ }));
    expect(nomes()).toEqual([
      expect.stringContaining("BARATO NUNCA"),
      expect.stringContaining("MEDIO ANTIGO"),
      expect.stringContaining("CARO RECENTE"),
    ]);
  });
});

function grupo(overrides: Partial<ProductGroupSummaryDto>): ProductGroupSummaryDto {
  return {
    products: 100,
    units: 0,
    revenue: 0,
    profit: 0,
    margin: 0,
    stockCost: 0,
    capitalAtRisk: 0,
    sellThrough: 0,
    averageScore: 0,
    profitShare: 0,
    stockCostShare: 0,
    ...overrides,
  };
}

describe("PerformanceComparison", () => {
  it("diz em uma frase o que cada lado significa — e os parados são todos", () => {
    render(
      <PerformanceComparison
        size={100}
        comparison={{
          best: grupo({
            profit: 5992.54,
            stockCost: 7336.42,
            averageScore: 91.99,
            profitShare: 64.21,
            stockCostShare: 23.98,
          }),
          worst: grupo({
            profit: 391.59,
            stockCost: 4200,
            averageScore: 46.3,
            profitShare: 4.2,
            stockCostShare: 13.7,
          }),
          stalled: grupo({ products: 401, stockCost: 11300, stockCostShare: 36.9 }),
        }}
      />,
    );

    expect(screen.getByText(/Ocupam 24% do capital em estoque e devolvem 64% do lucro/)).toBeTruthy();
    expect(screen.getByText(/Ocupam 14% do capital em estoque e devolvem 4% do lucro\. Vendem/)).toBeTruthy();
    expect(screen.getByText(/Ocupam 37% do capital em estoque e não venderam nada/)).toBeTruthy();

    // O lado dos parados soma TODOS, e o título não pode dizer "100".
    expect(screen.getByText("Todos os parados")).toBeTruthy();
    expect(screen.getByText("401")).toBeTruthy();
  });
});
