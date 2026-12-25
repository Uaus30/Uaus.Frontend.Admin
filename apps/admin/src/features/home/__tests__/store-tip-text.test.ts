import { describe, expect, it } from "vitest";
import type { StoreTipDto, StoreTipKindName } from "@workspace/api-client-react";
import { ROUTES } from "@/routes";
import { describeStoreTip } from "../store-tip-text";

/**
 * As frases da caixa "Sugestão inteligente" (23/12/2026). Os mocks OMITEM o campo que o
 * tipo não tem, como a API faz (`WhenWritingNull`), em vez de mandar `null`.
 */

const WINDOWS = { salesWindowDays: 90, recentWindowDays: 30 };
const POTE = { productGroupId: 7, name: "POTE OVAL" };
const BOWL = { productGroupId: 8, name: "BOWL" };

const TIPS: Record<StoreTipKindName, StoreTipDto> = {
  StoppedSelling: { kind: "StoppedSelling", product: POTE, stock: 10, daysWithoutSales: 40, salesCount: 12 },
  PlaceTogether: {
    kind: "PlaceTogether",
    product: POTE,
    companion: BOWL,
    stock: 3,
    salesCount: 14,
    togetherCount: 9,
  },
  MoveShelf: {
    kind: "MoveShelf",
    product: POTE,
    stock: 3,
    daysWithoutSales: 45,
    neverSold: false,
    categoryName: "Cozinha",
    categoryUnitsSold: 62,
  },
  Promotion: {
    kind: "Promotion",
    product: POTE,
    stock: 10,
    daysWithoutSales: 100,
    neverSold: false,
    stockCost: 50,
    safeDiscountPercent: 42,
  },
  Advertise: { kind: "Advertise", product: POTE, stock: 10, salesCount: 3, marginPercentage: 51.6 },
  NewArrival: { kind: "NewArrival", product: POTE, stock: 6, daysInStore: 5 },
  RestockChampion: {
    kind: "RestockChampion",
    product: POTE,
    stock: 2,
    profit: 80,
    daysOfCover: 3,
    restockProductId: 71,
  },
};

/** A frase inteira, como a pessoa lê. O espaço do real é não separável; aqui vira comum. */
function read(tip: StoreTipDto) {
  const text = describeStoreTip(tip, WINDOWS)!;
  return {
    headline: text.headline.map((part) => (typeof part === "string" ? part : part.name)).join(""),
    reason: text.reason.replace(/\u00a0/g, " "),
    action: text.action,
  };
}

describe("describeStoreTip", () => {
  it("parou de vender: há quantos dias, e leva à conferência do produto", () => {
    expect(read(TIPS.StoppedSelling)).toEqual({
      headline:
        "O produto POTE OVAL vendia bem e parou de vender há 40 dias. Verifique o estoque ou o lugar dele na prateleira.",
      reason: "Antes de parar foram 12 vendas em 90 dias. O sistema mostra 10 unidades em estoque.",
      action: { label: "Conferir estoque", href: "/estoque/conferencia?produto=7" },
    });
  });

  it("dupla: cita os dois produtos e em quantas vendas saíram juntos", () => {
    const text = read(TIPS.PlaceTogether);

    expect(text.headline).toBe(
      "O produto POTE OVAL costuma ser vendido junto com o produto BOWL. Deixe os dois próximos na prateleira.",
    );
    expect(text.reason).toBe("Saíram juntos em 9 das 14 vendas do primeiro, nos últimos 90 dias.");
  });

  it("troca de lugar: compara com a categoria", () => {
    const text = read(TIPS.MoveShelf);

    expect(text.headline).toBe("Troque de lugar o produto POTE OVAL para tentar aumentar as vendas dele.");
    expect(text.reason).toBe(
      "Não vende há 45 dias, enquanto a categoria Cozinha vendeu 62 unidades em 30 dias.",
    );
  });

  it("promoção: quanto está parado, até onde dá para descontar e o cadastro com o produto", () => {
    const text = read(TIPS.Promotion);

    expect(text.headline).toBe("Coloque o produto POTE OVAL em promoção para recuperar o valor investido.");
    expect(text.reason).toBe(
      "Não vende há 100 dias: são R$ 50,00 parados em 10 unidades. Dá para descontar até 42% sem vender abaixo do custo.",
    );
    expect(text.action.href).toBe("/marketing/promocoes/nova?produto=7&nome=POTE+OVAL");
  });

  it("quem nunca vendeu não 'parou': a frase conta o tempo na loja", () => {
    expect(read({ ...TIPS.Promotion, neverSold: true }).reason).toContain(
      "Está há 100 dias na loja e ainda não vendeu",
    );
  });

  it("divulgação: vendas, margem arredondada e saldo", () => {
    expect(read(TIPS.Advertise).reason).toContain(
      "Teve 3 vendas em 90 dias, com 52% de margem e 10 unidades",
    );
  });

  it("novidade: a que chegou hoje não 'chegou há 0 dias'", () => {
    expect(read(TIPS.NewArrival).reason).toContain("Chegou há 5 dias, com 6 unidades.");
    expect(read({ ...TIPS.NewArrival, daysInStore: 0 }).reason).toContain("Chegou hoje, com 6 unidades.");
  });

  it("novidade: o catálogo abre com o produto garantido na peça", () => {
    expect(read(TIPS.NewArrival).action).toEqual({
      label: "Montar catálogo",
      href: "/marketing/catalogo?produto=7&nome=POTE+OVAL",
    });
  });

  it("campeão: acabando ou acabou, e o pedido abre na variação indicada", () => {
    const low = read(TIPS.RestockChampion);
    expect(low.headline).toBe("Reponha o produto POTE OVAL: é um dos que mais dão lucro e está acabando.");
    expect(low.reason).toBe("Deu R$ 80,00 de lucro em 30 dias e só tem 2 unidades em estoque.");
    expect(low.action.href).toBe("/estoque/compras?produto=71");

    const out = read({ ...TIPS.RestockChampion, stock: 0 });
    expect(out.headline).toContain("e acabou.");
    expect(out.reason).toContain("está sem estoque");
  });

  it("singular: um dia, uma unidade, uma venda", () => {
    const text = read({ ...TIPS.StoppedSelling, daysWithoutSales: 1, stock: 1, salesCount: 1 });

    expect(text.headline).toContain("há 1 dia.");
    expect(text.reason).toContain("1 venda em 90 dias");
    expect(text.reason).toContain("1 unidade em estoque");
  });

  it("tipo que esta versão não conhece, ou dupla sem o par, é pulado", () => {
    // A API publica antes do front, e o app instalado pode ficar dias numa versão velha.
    expect(describeStoreTip({ kind: "Futuro" as StoreTipKindName, product: POTE }, WINDOWS)).toBeNull();
    expect(describeStoreTip({ kind: "PlaceTogether", product: POTE }, WINDOWS)).toBeNull();
  });

  it("todo botão leva a uma tela que existe no routes.ts", () => {
    const known = ROUTES.filter((route) => route.label && !route.hidden && !route.publica).map((r) => r.path);

    for (const tip of Object.values(TIPS)) {
      const { href } = describeStoreTip(tip, WINDOWS)!.action;
      const path = href.split("?")[0];
      expect(known.some((route) => path === route || path.startsWith(`${route}/`))).toBe(true);
    }
  });
});
