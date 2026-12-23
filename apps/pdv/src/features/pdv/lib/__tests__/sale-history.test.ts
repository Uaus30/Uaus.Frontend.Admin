import { describe, expect, it } from "vitest";
import { PAYMENT_STATUS, type SaleDto } from "@workspace/api-client-react";
import { describeSaleHistory, planCancellation } from "../sale-history";

const clean = (text: string) => text.replace(/\s/g, " ");

const sale = (overrides: Partial<SaleDto> = {}) =>
  ({
    id: 10,
    createdAt: "2026-12-22T10:00:00",
    total: 40,
    discount: 0,
    paymentStatus: PAYMENT_STATUS.Paid,
    userId: 1,
    cancellableUntil: "2027-01-21T00:00:00",
    items: [
      {
        id: 1,
        productId: 1,
        quantity: 2,
        unitPrice: 15,
        paidAmount: 30,
        returnedQuantity: 0,
        returnedAmount: 0,
      },
      {
        id: 2,
        productId: 2,
        quantity: 1,
        unitPrice: 10,
        paidAmount: 10,
        returnedQuantity: 0,
        returnedAmount: 0,
      },
    ],
    ...overrides,
  }) as unknown as SaleDto;

const state = (overrides: Partial<SaleDto> = {}, today = "2026-12-22", currentUserId = 1) =>
  describeSaleHistory(sale(overrides), { currentUserId, today });

describe("ações do histórico", () => {
  it("a venda de hoje, do próprio operador, edita e cancela", () => {
    expect(state()).toEqual({ cancelled: false, returnLabel: null, editBlock: null, cancelBlock: null });
  });

  it("a de outro operador não edita nem cancela", () => {
    const other = state({ userId: 2, userName: "Bia" });
    expect(other.editBlock).toContain("Bia");
    expect(other.cancelBlock).toContain("Bia");
  });

  it("cancela até o último dia do prazo, e depois manda para a devolução", () => {
    expect(state({}, "2027-01-21").cancelBlock).toBeNull();
    expect(state({}, "2027-01-22").cancelBlock).toContain("Use a devolução");
    // Editar no caixa é só no dia.
    expect(state({}, "2026-12-23").editBlock).not.toBeNull();
  });

  it("venda com vale ou com devolução não se edita, mas o resto ainda se cancela", () => {
    expect(state({ storeCreditDiscount: 5 })).toMatchObject({ cancelBlock: null });
    expect(state({ storeCreditDiscount: 5 }).editBlock).toContain("vale-troca");

    const partial = state({ returnSituation: "Partial", returns: [{}] as SaleDto["returns"] });
    expect(partial).toMatchObject({ returnLabel: "Devolução parcial", cancelBlock: null });
    expect(partial.editBlock).toContain("devolução");
  });

  it("venda toda devolvida não tem o que cancelar", () => {
    expect(state({ returnSituation: "Full" })).toMatchObject({ returnLabel: "Devolvida" });
    expect(state({ returnSituation: "Full" }).cancelBlock).not.toBeNull();
  });
});

describe("o que o cancelamento devolve", () => {
  it("na venda comum, o total, na forma em que foi pago", () => {
    const plan = planCancellation(
      sale({ payments: [{ paymentMethodName: "Pix" }] as unknown as SaleDto["payments"] }),
    );
    expect(plan).toMatchObject({ partial: false, money: 40 });
    expect(clean(plan.description)).toContain("Devolva R$ 40,00 ao cliente (Pix)");
  });

  it("diz que o vale usado volta a valer", () => {
    const plan = planCancellation(
      sale({ total: 0, storeCredits: [{ code: "TR2345" }] as unknown as SaleDto["storeCredits"] }),
    );
    expect(plan.description).toContain("TR2345 volta a valer");
    expect(plan.description).not.toContain("Devolva");
  });

  it("depois de uma devolução, só o que restou", () => {
    const [first, second] = sale().items!;
    const plan = planCancellation(
      sale({
        returnSituation: "Partial",
        items: [{ ...first, returnedQuantity: 1, returnedAmount: 15 }, second],
      }),
    );
    expect(plan).toMatchObject({ partial: true, money: 25 });
    expect(clean(plan.description)).toContain("Devolva R$ 25,00");
  });
});
