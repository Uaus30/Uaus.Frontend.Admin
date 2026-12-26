import { describe, expect, it } from "vitest";
import { checkCash, hasCostDraft, parseAmountField, parseCostDraft } from "../closing-balance";
import { distributesWholeProfit, nextMonthName } from "../closing-statement";

describe("parseAmountField", () => {
  it("separa o vazio do ilegível — vazio não é zero", () => {
    expect(parseAmountField("  ")).toEqual({ kind: "empty" });
    expect(parseAmountField("abc")).toEqual({ kind: "invalid" });
    expect(parseAmountField("1727.5")).toEqual({ kind: "value", value: 1727.5 });
    expect(parseAmountField("10,25")).toEqual({ kind: "value", value: 10.25 });
    expect(parseAmountField("-30")).toEqual({ kind: "value", value: -30 });
  });

  it("lê o milhar pt-BR, e recusa o que só começa com número", () => {
    expect(parseAmountField("1.234,56")).toEqual({ kind: "value", value: 1234.56 });
    expect(parseAmountField("1.234")).toEqual({ kind: "value", value: 1234 });
    expect(parseAmountField("12abc")).toEqual({ kind: "invalid" });
  });
});

describe("custo esquecido", () => {
  it("só está pronto com descrição e valor maior que zero", () => {
    expect(parseCostDraft({ description: " Laços ", amount: "20,50" })).toEqual({
      description: "Laços",
      amount: 20.5,
    });
    expect(parseCostDraft({ description: "Laços", amount: "0" })).toBeNull();
    expect(parseCostDraft({ description: "Laços", amount: "-5" })).toBeNull();
    expect(parseCostDraft({ description: "  ", amount: "20" })).toBeNull();
  });

  it("qualquer campo preenchido já é rascunho", () => {
    expect(hasCostDraft({ description: "", amount: "20" })).toBe(true);
    expect(hasCostDraft({ description: " ", amount: "" })).toBe(false);
  });
});

describe("checkCash — a conferência é opcional", () => {
  it("sem contagem não há pendência nem diferença", () => {
    expect(checkCash(872, "", "")).toEqual({
      counted: null,
      difference: null,
      notesRequired: false,
      problem: null,
    });
  });

  it("contagem ilegível trava, em vez de virar 'não contou'", () => {
    expect(checkCash(872, "abc", "").problem).toMatch(/não é um valor válido/);
  });

  it("zero contado é contagem, não campo vazio", () => {
    expect(checkCash(872, "0", "")).toMatchObject({ counted: 0, difference: -872, notesRequired: true });
  });

  it("diferença de até R$ 1,00 passa sem observação; acima, exige", () => {
    expect(checkCash(872, "871", "")).toMatchObject({ difference: -1, notesRequired: false, problem: null });

    const above = checkCash(872, "870.99", "   ");
    expect(above).toMatchObject({ difference: -1.01, notesRequired: true });
    expect(above.problem).toMatch(/Explique a diferença/);

    expect(checkCash(872, "900", "Venda no cartão que não caiu").problem).toBeNull();
  });

  it("sem saldo calculado não há diferença a explicar", () => {
    expect(checkCash(undefined, "5000", "")).toMatchObject({
      counted: 5000,
      difference: null,
      problem: null,
    });
  });
});

describe("closing-statement", () => {
  it("só a versão 4 distribui o lucro inteiro", () => {
    expect(distributesWholeProfit({ calculationVersion: 4 })).toBe(true);
    expect(distributesWholeProfit({ calculationVersion: 3 })).toBe(false);
    expect(distributesWholeProfit({})).toBe(false);
  });

  it("o mês seguinte vira o ano", () => {
    expect(nextMonthName("2026-12-31T00:00:00")).toBe("janeiro");
    expect(nextMonthName("2026-10-31")).toBe("novembro");
  });
});
