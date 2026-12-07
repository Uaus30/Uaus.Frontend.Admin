import { describe, expect, it } from "vitest";
import { buildReceiptImageModel } from "./image-model";
import { wrapText } from "./image-render";
import type { ReceiptData } from "./types";

function makeReceipt(overrides: Partial<ReceiptData> = {}): ReceiptData {
  return {
    saleId: 142291,
    createdAt: "2026-07-25T12:30:15",
    items: [{ name: "CHICLETE DE BOLA", quantity: 2, unitPrice: 0.5 }],
    payments: [{ name: "Dinheiro", amount: 1 }],
    discount: 0,
    total: 1,
    store: { name: "UAUS! MÁXIMO 30" },
    ...overrides,
  };
}

describe("buildReceiptImageModel", () => {
  it("o alto da imagem: loja, selo, total, a data na pílula e o número", () => {
    const model = buildReceiptImageModel(makeReceipt());

    expect(model).toMatchObject({
      storeName: "UAUS! MÁXIMO 30",
      badge: { text: "Pagamento confirmado", tone: "success" },
      total: "R$ 1,00",
      dateLabel: "25/07/2026 · 12:30",
      saleLabel: "Venda 142291",
    });
    expect(model.footer.at(-1)).toBe("Documento sem valor fiscal");
  });

  it("sem o espaço inquebrável do R$: na imagem ele vira quadradinho", () => {
    const model = buildReceiptImageModel(makeReceipt());

    expect(JSON.stringify(model)).not.toMatch(/\u00a0/);
  });

  it("fecha a mesma conta do papel: promoção, desconto, cupom, troco e economia", () => {
    // O mesmo caso do texto: esmalte de tabela R$ 7,00 vendido a R$ 6,00
    // (R$ 0,70 de promoção e R$ 0,30 do balcão), duas unidades, R$ 2,00 de
    // desconto da venda, cupom de R$ 1,00, pago R$ 20,00 em dinheiro.
    const model = buildReceiptImageModel(
      makeReceipt({
        items: [
          { name: "ESMALTE RISQUÉ", quantity: 2, unitPrice: 6, unitDiscount: 1, unitPromotionDiscount: 0.7 },
        ],
        discount: 2,
        coupon: { code: "NATAL2026", label: "R$ 1,00", amount: 1 },
        payments: [{ name: "Dinheiro", amount: 9 }],
        total: 9,
        amountReceived: 20,
        change: 11,
      }),
    );

    expect(model.items[0]).toEqual({
      name: "ESMALTE RISQUÉ",
      total: "R$ 12,00",
      detail: "2 UN x R$ 7,00",
      adjustments: [
        { label: "Promoção", value: "- R$ 1,40", tone: "discount" },
        { label: "Desconto", value: "- R$ 0,60", tone: "discount" },
      ],
    });
    expect(model.totals).toEqual([
      { label: "Subtotal", value: "R$ 12,00" },
      { label: "Desconto", value: "- R$ 2,00", tone: "discount" },
      { label: "Cupom NATAL2026 (R$ 1,00)", value: "- R$ 1,00", tone: "discount" },
    ]);
    expect(model.payments).toEqual([
      { label: "Dinheiro", value: "R$ 9,00" },
      { label: "Recebido", value: "R$ 20,00" },
      { label: "Troco", value: "R$ 11,00" },
    ]);
    expect(model.savings).toBe("Você economizou R$ 1,40");
  });

  it("acréscimo com o motivo, e o preço de tabela sem ele", () => {
    const model = buildReceiptImageModel(
      makeReceipt({
        items: [
          { name: "PENDRIVE", quantity: 1, unitPrice: 30, unitSurcharge: 5, surchargeReason: "músicas" },
        ],
        total: 30,
      }),
    );

    expect(model.items[0].detail).toBe("1 UN x R$ 25,00");
    expect(model.items[0].adjustments).toEqual([
      { label: "Acréscimo (músicas)", value: "+ R$ 5,00", tone: "surcharge" },
    ]);
  });

  it("troco zero não vira linha, e parcelas aparecem no nome", () => {
    const model = buildReceiptImageModel(
      makeReceipt({ payments: [{ name: "Crédito", amount: 1, installments: 3 }], change: 0 }),
    );

    expect(model.payments).toEqual([{ label: "Crédito (3x)", value: "R$ 1,00" }]);
  });

  it("venda sem internet e cancelada mudam o selo", () => {
    expect(buildReceiptImageModel(makeReceipt({ offline: true, saleId: "OFF-3" }))).toMatchObject({
      badge: { tone: "warning" },
      saleLabel: "Venda OFF-3 · número provisório",
    });
    expect(buildReceiptImageModel(makeReceipt({ cancelled: true })).badge.tone).toBe("danger");
  });

  it("o cartão fidelidade com as casas e o próximo prêmio", () => {
    const model = buildReceiptImageModel(
      makeReceipt({
        loyalty: {
          stamped: true,
          stamps: 4,
          stampsRequired: 10,
          toNextReward: 1,
          nextRewardLabel: "R$\u00a05,00",
          expiresAt: "2027-10-01T23:59:59",
        },
      }),
    );

    expect(model.loyalty).toEqual({
      stamps: 4,
      stampsRequired: 10,
      headline: "Esta compra ganhou 1 carimbo.",
      nextLine: "Faltam 1 para o prêmio de R$ 5,00.",
      expiresLine: "Válido até 01/10/2027",
    });
  });
});

describe("wrapText", () => {
  // Uma letra = 1 de largura: dá para conferir a quebra sem canvas.
  const byLength = (text: string) => text.length;

  it("quebra nas palavras sem passar da largura", () => {
    expect(wrapText("CANETA DELINEADORA RUBY ROSE", byLength, 12)).toEqual([
      "CANETA",
      "DELINEADORA",
      "RUBY ROSE",
    ]);
  });

  it("palavra maior que a linha vai sozinha; texto vazio é uma linha vazia", () => {
    expect(wrapText("ABCDEFGHIJ K", byLength, 5)).toEqual(["ABCDEFGHIJ", "K"]);
    expect(wrapText("   ", byLength, 5)).toEqual([""]);
  });
});
