import { describe, expect, it } from "vitest";
import { buildReceiptFromSale } from "./from-sale";
import { buildReceiptImageModel } from "./image-model";
import { buildReceiptHtml } from "./render";
import { buildStoreCreditHtml, buildStoreCreditText } from "./store-credit";
import { buildReceiptText } from "./text";

const clean = (text: string) => text.replace(/\s+/g, " ");

const TICKET = {
  code: "TR2345",
  amount: 15.5,
  issuedAt: "2026-12-22T14:30:00",
  saleId: 1945,
  customerName: "Maria <Silva>",
};

describe("comprovante do vale-troca", () => {
  it("imprime código, valor, regra e a compra de origem", () => {
    const html = clean(buildStoreCreditHtml(TICKET));

    expect(html).toContain("TR2345");
    expect(html).toContain("R$ 15,50");
    expect(html).toContain("Sem data de validade");
    expect(html).toContain("#1945");
    expect(html).toContain("Maria &lt;Silva&gt;");
  });

  it("em texto, com o espaço normal depois do R$", () => {
    expect(buildStoreCreditText(TICKET)).toContain("Valor: *R$ 15,50*");
  });
});

describe("vale usado na venda", () => {
  /** Compra de R$ 50,00: R$ 2,00 do operador, vale de R$ 30,00, R$ 18,00 pagos. */
  const receipt = buildReceiptFromSale(
    {
      id: 10,
      createdAt: "2026-12-22T15:00:00",
      total: 18,
      discount: 32,
      storeCredits: [{ code: "TR2345", redeemedAmount: 30 }],
    },
    [{ productId: 1, productName: "Mochila", quantity: 1, unitPrice: 50 }],
  );

  it("separa o vale do desconto do operador", () => {
    expect(receipt.discount).toBe(2);
    expect(receipt.storeCredits).toEqual([{ code: "TR2345", amount: 30 }]);
  });

  it("sai igual no papel, no texto e na imagem", () => {
    expect(clean(buildReceiptHtml(receipt))).toContain("VALE-TROCA TR2345");
    expect(buildReceiptText(receipt)).toContain("Vale-troca TR2345: - R$ 30,00");
    expect(buildReceiptImageModel(receipt).totals.map((row) => row.label)).toEqual([
      "Subtotal",
      "Desconto",
      "Vale-troca TR2345",
    ]);
  });

  it("venda só com vale também mostra o subtotal", () => {
    const text = buildReceiptText({ ...receipt, discount: 0, total: 20 });
    expect(text).toContain("Subtotal: R$ 50,00");
  });
});
