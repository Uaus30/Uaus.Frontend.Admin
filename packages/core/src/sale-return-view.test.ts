import { describe, expect, it } from "vitest";
import { EMPTY_SALE_RETURN_DRAFT } from "./sale-return";
import { cancellationRefund, describeReturnLines, describeSaleReturns } from "./sale-return-view";

const clean = (text: string | null) => (text ?? "").replace(/\s/g, " ");

describe("describeReturnLines", () => {
  const items = [
    {
      id: 1,
      productId: 10,
      productName: "Fone",
      quantity: 2,
      paidAmount: 30,
      returnedQuantity: 0,
      returnedAmount: 0,
    },
    {
      id: 2,
      productId: 11,
      productName: "Capa",
      quantity: 3,
      paidAmount: 10,
      returnedQuantity: 1,
      returnedAmount: 3.33,
    },
    { id: 3, productId: 12, quantity: 1, paidAmount: 5, returnedQuantity: 1, returnedAmount: 5 },
  ];

  it("diz quanto cada linha vale e o que já voltou", () => {
    const lines = describeReturnLines({ ...EMPTY_SALE_RETURN_DRAFT, quantities: { 1: 1 } }, items);

    expect(clean(lines[0].detail)).toBe("2 un · pago R$ 30,00");
    expect(clean(lines[0].value)).toBe("R$ 15,00");
    expect(clean(lines[1].detail)).toBe("Restam 2 de 3 · pago R$ 10,00");
    expect(lines[1].value).toBe("");
    expect(lines[2]).toMatchObject({ name: "Produto #12", detail: "Já devolvido", max: 0 });
  });
});

describe("describeSaleReturns", () => {
  const base = {
    id: 1,
    kind: "Return",
    status: "Confirmed",
    occurredAt: "2026-12-22T14:30:00",
    userName: "Maria",
    amount: 15,
    canUndo: true,
    storeCredit: { code: "TR2345", statusName: "Em aberto" },
    items: [{ productId: 10, productName: "Fone", quantity: 1, reasonName: "Defeito" }],
  };

  it("escreve a devolução com o vale em aberto", () => {
    const [entry] = describeSaleReturns([base]);

    expect(entry.title).toContain("Devolução · 22/12/2026");
    expect(entry.title).toContain("Maria");
    expect(entry.items).toEqual(["1x Fone (defeito)"]);
    expect(entry).toMatchObject({ creditCode: "TR2345", creditStatus: "Em aberto", canUndo: true });
  });

  it("diz em que venda o vale foi usado, e não oferece desfazer o que já foi desfeito", () => {
    const [used, undone] = describeSaleReturns([
      { ...base, canUndo: false, storeCredit: { code: "TR2345", statusName: "Usado", redeemedSaleId: 99 } },
      { ...base, status: 2, storeCredit: null },
    ]);

    expect(used.creditStatus).toBe("Usado na venda #99");
    expect(undone).toMatchObject({ undone: true, canUndo: false, creditCode: null });
    expect(undone.title).toContain("Devolução desfeita");
  });

  it("venda sem devolução não tem lista", () => {
    expect(describeSaleReturns(undefined)).toEqual([]);
  });
});

describe("cancellationRefund", () => {
  const items = [
    { id: 1, quantity: 2, paidAmount: 30, returnedQuantity: 1, returnedAmount: 15 },
    { id: 2, quantity: 1, paidAmount: 10, returnedQuantity: 0, returnedAmount: 0 },
  ];

  it("devolve só o que ainda não voltou", () => {
    expect(cancellationRefund({ total: 40, items })).toEqual({ money: 25, credit: 0 });
  });

  it("a parte paga com vale volta como vale, e não como dinheiro", () => {
    expect(cancellationRefund({ total: 20, items })).toEqual({ money: 20, credit: 5 });
  });

  it("conta o dinheiro da sobra de um vale, que só o total da venda mostra", () => {
    const returns = [{ storeCredit: { refundedAmount: 0 } }];
    expect(cancellationRefund({ total: 40, refundedAmount: 20, items, returns })).toEqual({
      money: 20,
      credit: 5,
    });
  });

  it("desconta o vale que já foi trocado por dinheiro", () => {
    const returns = [{ storeCredit: { refundedAmount: 20 } }, { storeCredit: null }];
    expect(cancellationRefund({ total: 40, items, returns })).toEqual({ money: 20, credit: 5 });
  });
});
