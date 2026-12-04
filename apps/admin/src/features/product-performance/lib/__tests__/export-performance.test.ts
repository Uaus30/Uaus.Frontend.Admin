import { describe, expect, it } from "vitest";
import type { ProductPerformanceItemDto, ProductPerformanceListDto } from "@workspace/api-client-react";
import { PERFORMANCE_COLUMNS, performanceAboutRows, performanceSheetRows } from "../export-performance";

/**
 * A planilha da lista completa (04/12/2026).
 *
 * O que se protege é o que o Excel faz com o número depois: percentual tem de
 * sair como fração (senão 41,89% vira 4189%), número tem de sair como número
 * (senão não soma nem ordena), e a margem de entrada não pode se passar pela
 * realizada — na tela uma palavra embaixo avisa, na planilha não há onde.
 */

function item(overrides: Partial<ProductPerformanceItemDto>): ProductPerformanceItemDto {
  return {
    productId: 1,
    productGroupId: 1,
    productName: "CAMISETA",
    barcode: "789",
    categoryName: "Vestuário",
    supplierName: "Shopee",
    rank: 1,
    units: 10,
    sales: 6,
    revenue: 250,
    profit: 104.73,
    margin: 41.89,
    price: 25,
    costPrice: 14,
    stock: 26,
    stockCost: 364,
    sellThrough: 27.78,
    coverageDays: 234.2,
    weeksWithSales: 5,
    frequency: "Occasional",
    daysWithoutSelling: 3,
    daysInStore: 190,
    score: 72.46,
    salesScore: 72.46,
    scoreBreakdown: { turnover: 0, margin: 90, result: 70, consistency: 50, capital: 0, liquidity: 0 },
    class: "Standout",
    action: "Replicate",
    capitalAtRisk: 100.24,
    missedProfit: 0,
    ...overrides,
  };
}

/** Pega a célula pelo cabeçalho — a ordem das colunas pode mudar, o nome não. */
function celula(linha: (string | number | null)[], header: string) {
  const indice = PERFORMANCE_COLUMNS.findIndex((coluna) => coluna.header === header);
  if (indice < 0) throw new Error(`coluna inexistente: ${header}`);
  return linha[indice];
}

describe("performanceSheetRows", () => {
  it("percentuais saem como fração e dinheiro como número", () => {
    const [linha] = performanceSheetRows([item({})]);

    expect(celula(linha, "Nota")).toBe(72.46);
    expect(celula(linha, "Margem vendida")).toBeCloseTo(0.4189);
    expect(celula(linha, "Giro")).toBeCloseTo(0.2778);
    expect(celula(linha, "Lucro")).toBe(104.73);
    expect(celula(linha, "Custo em estoque")).toBe(364);
    // R$ 25 contra R$ 14 de custo: 44% de margem de entrada.
    expect(celula(linha, "Margem de entrada")).toBeCloseTo(0.44);
    expect(celula(linha, "Situação")).toBe("Destaque");
    expect(celula(linha, "Ação sugerida")).toBe("Comprar semelhantes");
    expect(celula(linha, "Nunca vendeu")).toBe("");
  });

  it("quem não vendeu não tem margem vendida — só a de entrada", () => {
    const [linha] = performanceSheetRows([item({ units: 0, margin: 0, price: 20, costPrice: 5 })]);

    // Zero por cento seria lido como "vendeu a preço de custo".
    expect(celula(linha, "Margem vendida")).toBeNull();
    expect(celula(linha, "Margem de entrada")).toBeCloseTo(0.75);
  });

  it("nunca vendeu é coluna própria, e os dias sem vender ficam vazios", () => {
    const [linha] = performanceSheetRows([item({ daysWithoutSelling: null })]);

    // Texto dentro de uma coluna de número estragaria a ordenação do Excel.
    expect(celula(linha, "Dias sem vender")).toBeNull();
    expect(celula(linha, "Nunca vendeu")).toBe("Sim");
  });

  it("em Dura, esgotado é zero e sem ritmo fica vazio", () => {
    const [esgotado, semGiro] = performanceSheetRows([
      item({ stock: 0, coverageDays: null }),
      item({ stock: 9, coverageDays: null }),
    ]);

    expect(celula(esgotado, "Dura (dias)")).toBe(0);
    expect(celula(semGiro, "Dura (dias)")).toBeNull();
  });

  it("campos que a API omite saem em branco, e não como 'undefined'", () => {
    const [linha] = performanceSheetRows([item({ categoryName: undefined, supplierName: undefined })]);

    expect(celula(linha, "Categoria")).toBe("");
    expect(celula(linha, "Fornecedor")).toBe("");
  });
});

describe("performanceAboutRows", () => {
  const lista: ProductPerformanceListDto = {
    startDate: "2026-09-05T00:00:00",
    endDate: "2026-12-03T00:00:00",
    periodDays: 90,
    snapshotAt: "2026-12-03T19:00:12",
    list: "Stalled",
    products: [item({}), item({ productId: 2 })],
  };

  it("diz de que lista, de que período e de que hora é a planilha", () => {
    const sobre = Object.fromEntries(performanceAboutRows(lista, new Date(2026, 11, 4, 10, 30)));

    expect(sobre["Lista"]).toBe("Parados");
    // Lido do texto da API, sem `Date`: em UTC o dia não volta para 02/12.
    expect(sobre["Período"]).toBe("05/09/2026 a 03/12/2026 (90 dias)");
    expect(sobre["Origem"]).toBe("Apuração diária de 03/12/2026, tirada às 19h");
    expect(sobre["Produtos"]).toBe(2);
  });

  it("sem apuração, diz que é ao vivo", () => {
    const sobre = Object.fromEntries(performanceAboutRows({ ...lista, snapshotAt: null }, new Date()));

    expect(sobre["Origem"]).toBe("Calculado ao vivo, no momento da exportação");
  });
});
