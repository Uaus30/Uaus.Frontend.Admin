import { describe, expect, it } from "vitest";
import { checkAgainstPaid, paidMismatchQuestion } from "../paid-check";

describe("checkAgainstPaid", () => {
  it("fecha com o que a compra preencheu, no arredondamento do custo", () => {
    // R$ 31,99 em 10 un. dá R$ 3,199, e o custo gravado é R$ 3,20.
    expect(checkAgainstPaid(31.99, 10, 3.2)).toMatchObject({ entryTotal: 32, matches: true });
    // Item barato em quantidade: R$ 1,96 de diferença é só arredondamento.
    expect(checkAgainstPaid(94.04, 600, 0.16)).toMatchObject({ entryTotal: 96, matches: true });
  });

  it("acusa a quantidade trocada sem refazer o custo (compra 382)", () => {
    expect(checkAgainstPaid(31.99, 20, 3.2)).toEqual({
      paid: 31.99,
      entryTotal: 64,
      matches: false,
      splitCost: 1.6,
    });
    // Dividido o valor pago, volta a fechar.
    expect(checkAgainstPaid(31.99, 20, 1.6)?.matches).toBe(true);
  });

  it("acusa também o que veio a menos", () => {
    expect(checkAgainstPaid(27, 2, 9)).toMatchObject({ entryTotal: 18, matches: false, splitCost: 13.5 });
  });

  it("sem compra, sem custo na compra ou sem quantidade, não há o que conferir", () => {
    expect(checkAgainstPaid(undefined, 10, 3.2)).toBeNull();
    expect(checkAgainstPaid(null, 10, 3.2)).toBeNull();
    expect(checkAgainstPaid(0, 10, 3.2)).toBeNull();
    expect(checkAgainstPaid(31.99, 0, 3.2)).toBeNull();
  });
});

describe("paidMismatchQuestion", () => {
  it("diz os dois totais e quanto fica por unidade", () => {
    const check = checkAgainstPaid(31.99, 20, 3.2)!;
    const texto = paidMismatchQuestion(check).description.replace(/\u00a0/g, " ");

    expect(texto).toContain("paga por R$ 31,99");
    expect(texto).toContain("soma R$ 64,00");
    expect(texto).toContain("R$ 1,60 por unidade");
  });
});
