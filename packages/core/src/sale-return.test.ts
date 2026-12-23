import { describe, expect, it } from "vitest";
import {
  EMPTY_SALE_RETURN_DRAFT,
  SALE_RETURN_DESTINATION,
  SALE_RETURN_REASON,
  describeReturnProblem,
  draftReturnItems,
  draftReturnTotal,
  initialSaleReturnDraft,
  returnValue,
  returnableQuantity,
} from "./sale-return";

const MUG = { id: 1, quantity: 3, returnedQuantity: 0, paidAmount: 10, returnedAmount: 0 };
const TOY = { id: 2, quantity: 1, returnedQuantity: 0, paidAmount: 18, returnedAmount: 0 };

describe("returnValue", () => {
  it("três unidades devolvidas uma a uma somam o que foi pago", () => {
    const first = returnValue(MUG, 1);
    const second = returnValue({ ...MUG, returnedQuantity: 1, returnedAmount: first }, 1);
    const third = returnValue({ ...MUG, returnedQuantity: 2, returnedAmount: first + second }, 1);
    expect([first, second, third]).toEqual([3.33, 3.34, 3.33]);
    expect(first + second + third).toBeCloseTo(10, 10);
  });

  it("zero unidades, ou item sem valor pago, não vale nada", () => {
    expect(returnValue(MUG, 0)).toBe(0);
    expect(returnValue({ id: 9, quantity: 1 }, 1)).toBe(0);
  });
});

describe("returnableQuantity", () => {
  it("desconta o que já voltou, e trata o campo ausente como zero", () => {
    expect(returnableQuantity({ ...MUG, returnedQuantity: 2 })).toBe(1);
    expect(returnableQuantity({ id: 1, quantity: 2 })).toBe(2);
  });
});

describe("rascunho da devolução", () => {
  it("abre marcado quando só há uma unidade para devolver", () => {
    expect(initialSaleReturnDraft([TOY, { ...MUG, returnedQuantity: 3 }]).quantities).toEqual({ 2: 1 });
    expect(initialSaleReturnDraft([TOY, MUG]).quantities).toEqual({});
    expect(initialSaleReturnDraft([]).quantities).toEqual({});
  });

  it("diz o que falta, na ordem da tela", () => {
    const draft = EMPTY_SALE_RETURN_DRAFT;
    expect(describeReturnProblem(draft, [TOY])).toBe("Marque o que o cliente trouxe");
    expect(describeReturnProblem({ ...draft, quantities: { 2: 1 } }, [TOY])).toBe("Escolha o motivo");
    const other = { ...draft, quantities: { 2: 1 }, reason: SALE_RETURN_REASON.Other };
    expect(describeReturnProblem(other, [TOY])).toBe("Descreva o motivo");
    expect(describeReturnProblem({ ...other, notes: "Veio sem pilha" }, [TOY])).toBeNull();
  });

  it("defeito vai para perda, o resto volta ao estoque, e a escolha do operador vence", () => {
    const draft = { ...EMPTY_SALE_RETURN_DRAFT, quantities: { 2: 1 }, reason: SALE_RETURN_REASON.Defect };
    expect(draftReturnItems(draft, [TOY, MUG])).toEqual([
      { saleItemId: 2, quantity: 1, reason: 1, destination: SALE_RETURN_DESTINATION.Loss },
    ]);
    expect(draftReturnItems({ ...draft, reason: SALE_RETURN_REASON.Gift }, [TOY])[0].destination).toBe(
      SALE_RETURN_DESTINATION.Stock,
    );
    const changed = { ...draft, destination: SALE_RETURN_DESTINATION.Stock };
    expect(draftReturnItems(changed, [TOY])[0].destination).toBe(SALE_RETURN_DESTINATION.Stock);
  });

  it("soma o vale de vários itens", () => {
    expect(draftReturnTotal({ ...EMPTY_SALE_RETURN_DRAFT, quantities: { 1: 3, 2: 1 } }, [MUG, TOY])).toBe(28);
  });
});
