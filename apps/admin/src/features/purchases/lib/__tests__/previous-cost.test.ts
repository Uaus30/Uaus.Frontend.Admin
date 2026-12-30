import { describe, expect, it } from "vitest";
import { previousUnitCost } from "../previous-cost";

const variacao = (productId: number, cost: number) => ({ productId, cost });
const linha = (productId: number, quantity: number) => ({ productId, quantity });

describe("previousUnitCost", () => {
  it("produto simples: o custo da última entrada dele", () => {
    expect(previousUnitCost([variacao(1, 17.59)], [])).toEqual({ min: 17.59, max: 17.59 });
  });

  it("com grade, só as variações compradas entram", () => {
    const variacoes = [variacao(1, 17.59), variacao(2, 40)];

    expect(previousUnitCost(variacoes, [linha(1, 4), linha(2, 0)])).toEqual({ min: 17.59, max: 17.59 });
  });

  it("compradas com custos diferentes viram faixa", () => {
    const variacoes = [variacao(1, 19), variacao(2, 17.59), variacao(3, 50)];

    expect(previousUnitCost(variacoes, [linha(1, 1), linha(2, 1)])).toEqual({ min: 17.59, max: 19 });
  });

  it("grade ainda em branco, ou só a marca nova: valem todas as cadastradas", () => {
    const variacoes = [variacao(1, 10), variacao(2, 12)];

    expect(previousUnitCost(variacoes, [linha(1, 0), linha(2, 0)])).toEqual({ min: 10, max: 12 });
    expect(previousUnitCost(variacoes, [linha(1, 0), linha(-1, 3)])).toEqual({ min: 10, max: 12 });
  });

  it("sem entrada não há custo anterior — nem o de uma irmã que não foi comprada", () => {
    expect(previousUnitCost([], [])).toBeNull();
    expect(previousUnitCost([variacao(1, 0)], [])).toBeNull();
    expect(previousUnitCost([variacao(1, 0), variacao(2, 9)], [linha(1, 2)])).toBeNull();
  });
});
