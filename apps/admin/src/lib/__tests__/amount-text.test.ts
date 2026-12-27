import { describe, expect, it } from "vitest";
import { parseAmount } from "@workspace/core";
import { sanitizeAmountText } from "../amount-text";

describe("sanitizeAmountText", () => {
  it("deixa o ponto como foi digitado: quem decide se é milhar é a leitura", () => {
    // Trocar o ponto por vírgula na hora fazia "1.500" virar R$ 1,50.
    expect(sanitizeAmountText("1.500")).toBe("1.500");
    expect(sanitizeAmountText("1.234,56")).toBe("1.234,56");
    expect(sanitizeAmountText("10.50")).toBe("10.50");
  });

  it("tira letra, sinal e espaço, e só guarda a primeira vírgula", () => {
    expect(sanitizeAmountText("R$ 12,50")).toBe("12,50");
    expect(sanitizeAmountText("-5e3")).toBe("53");
    expect(sanitizeAmountText("1,2,3")).toBe("1,23");
    expect(sanitizeAmountText("")).toBe("");
  });

  it.each([
    ["1.500", 1500],
    ["1.500,00", 1500],
    ["1.234,56", 1234.56],
    ["12.5", 12.5],
    ["12,5", 12.5],
    ["10.50", 10.5],
    ["0.125", 0.125],
  ])("digitado %s, o campo e o leitor do core entregam %s", (typed, expected) => {
    expect(parseAmount(sanitizeAmountText(typed))).toBe(expected);
  });
});
