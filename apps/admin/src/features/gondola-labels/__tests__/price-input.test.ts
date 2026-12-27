import { describe, expect, it } from "vitest";
import { parsePriceInput } from "../types";

describe("parsePriceInput", () => {
  it.each([
    ["12,50", 12.5],
    ["12.50", 12.5],
    ["12.5", 12.5],
    ["1.234,56", 1234.56],
    // Sem vírgula, o ponto era sempre decimal: a etiqueta saía por R$ 1,50.
    ["1.500", 1500],
    [" 9,90 ", 9.9],
  ])("lê %s como %s", (typed, expected) => {
    expect(parsePriceInput(typed)).toBe(expected);
  });

  it("vazio e o que não é valor viram zero, que a validação barra", () => {
    for (const typed of ["", "   ", ",", ".", "abc", "12abc", "-5", "1,2,3"]) {
      expect(parsePriceInput(typed)).toBe(0);
    }
  });
});
