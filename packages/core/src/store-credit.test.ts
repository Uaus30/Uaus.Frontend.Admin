import { describe, expect, it } from "vitest";
import { isRefundNotesValid, isStoreCreditCode, splitStoreCredits } from "./store-credit";

describe("isStoreCreditCode", () => {
  it("reconhece o vale como o operador digita, em minúsculas e com espaço", () => {
    expect(isStoreCreditCode(" tr7k2m ")).toBe(true);
  });

  it("não confunde cupom com vale", () => {
    expect(isStoreCreditCode("TROCA10")).toBe(false);
    expect(isStoreCreditCode("TR10OFF")).toBe(false);
    // 0, O, 1 e I não existem no código do vale.
    expect(isStoreCreditCode("TR0O1I")).toBe(false);
    expect(isStoreCreditCode("")).toBe(false);
  });
});

describe("splitStoreCredits", () => {
  it("compra maior que o vale: cobra só a diferença", () => {
    expect(splitStoreCredits(25, [{ code: "TRAAAA", amount: 20 }])).toEqual({
      used: [{ code: "TRAAAA", amount: 20 }],
      usedTotal: 20,
      due: 5,
      leftover: 0,
    });
  });

  it("compra menor que o vale: zera e guarda a sobra", () => {
    const split = splitStoreCredits(12.5, [{ code: "TRAAAA", amount: 20 }]);
    expect(split.due).toBe(0);
    expect(split.usedTotal).toBe(12.5);
    expect(split.leftover).toBe(7.5);
  });

  it("dois vales: o primeiro vai inteiro, a sobra é só do segundo", () => {
    const split = splitStoreCredits(30, [
      { code: "TRAAAA", amount: 20 },
      { code: "TRBBBB", amount: 15 },
    ]);
    expect(split.used).toEqual([
      { code: "TRAAAA", amount: 20 },
      { code: "TRBBBB", amount: 10 },
    ]);
    expect(split.leftover).toBe(5);
  });

  it("vale que a compra não precisou fica de fora e continua valendo", () => {
    const split = splitStoreCredits(20, [
      { code: "TRAAAA", amount: 20 },
      { code: "TRBBBB", amount: 15 },
    ]);
    expect(split.used).toHaveLength(1);
    expect(split.leftover).toBe(0);
  });

  it("carrinho vazio não usa vale nenhum", () => {
    expect(splitStoreCredits(0, [{ code: "TRAAAA", amount: 20 }])).toEqual({
      used: [],
      usedTotal: 0,
      due: 0,
      leftover: 0,
    });
  });

  it("não deixa resto de ponto flutuante", () => {
    expect(splitStoreCredits(0.3, [{ code: "TRAAAA", amount: 0.1 }]).due).toBe(0.2);
  });
});

describe("isRefundNotesValid", () => {
  it("exige uma justificativa de verdade", () => {
    expect(isRefundNotesValid("  ok ")).toBe(false);
    expect(isRefundNotesValid("não quis outro produto")).toBe(true);
  });
});
