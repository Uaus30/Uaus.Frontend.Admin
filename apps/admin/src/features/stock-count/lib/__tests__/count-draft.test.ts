import { describe, expect, it } from "vitest";
import type { StockCountVariationDto } from "@workspace/api-client-react";
import {
  buildRegisterItems,
  canCheck,
  canRegister,
  countedVariations,
  emptyDraft,
  parseCounted,
  reasonText,
  stepCounted,
} from "../count-draft";
import type { VariationDraft } from "../../types";

function variacao(productId: number, stock: number, name = `COR ${productId}`): StockCountVariationDto {
  return { productId, name, stock, price: 10, status: "Active", upToDate: false };
}

function rascunho(counted: string, extras: Partial<VariationDraft> = {}): VariationDraft {
  return { ...emptyDraft(), counted, ...extras };
}

describe("parseCounted", () => {
  it("campo vazio é 'ainda não contou', e não zero", () => {
    expect(parseCounted("")).toBeNull();
    expect(parseCounted("   ")).toBeNull();
    expect(parseCounted("0")).toBe(0);
  });

  it("recusa negativo, fração e lixo", () => {
    expect(parseCounted("-1")).toBeNull();
    expect(parseCounted("2.5")).toBeNull();
    expect(parseCounted("abc")).toBeNull();
    expect(parseCounted(" 12 ")).toBe(12);
  });
});

describe("stepCounted", () => {
  it("o − não passa de zero, e o + de campo vazio começa em 1", () => {
    expect(stepCounted("0", -1)).toBe("0");
    expect(stepCounted("", 1)).toBe("1");
    expect(stepCounted("4", -1)).toBe("3");
  });
});

describe("canCheck", () => {
  const variacoes = [variacao(1, 3), variacao(2, 0)];

  it("exige número em toda variação COM saldo; a sem saldo é opcional", () => {
    expect(canCheck(variacoes, {})).toBe(false);
    expect(canCheck(variacoes, { 1: rascunho("3") })).toBe(true);
  });

  it("zero digitado é resposta: libera o Conferir", () => {
    expect(canCheck(variacoes, { 1: rascunho("0") })).toBe(true);
  });

  it("produto sem saldo nenhum só confere se a pessoa contou alguma variação", () => {
    const zeradas = [variacao(1, 0), variacao(2, 0)];
    expect(canCheck(zeradas, {})).toBe(false);
    expect(canCheck(zeradas, { 2: rascunho("1") })).toBe(true);
  });
});

describe("countedVariations e canRegister", () => {
  const variacoes = [variacao(1, 5), variacao(2, 2), variacao(3, 0)];

  it("calcula a diferença só das contadas: falta negativa, sobra positiva", () => {
    const contadas = countedVariations(variacoes, { 1: rascunho("3"), 2: rascunho("4") });

    expect(contadas.map((item) => [item.variation.productId, item.difference])).toEqual([
      [1, -2],
      [2, 2],
    ]);
  });

  it("toda diferença precisa do porquê; 'Outro' exige o texto", () => {
    const drafts = {
      1: rascunho("3", { reason: "not-found" as const }),
      2: rascunho("4", { reason: "other" as const }),
    };
    const contadas = countedVariations(variacoes, drafts);

    expect(canRegister(contadas, drafts)).toBe(false);

    drafts[2] = { ...drafts[2], otherText: "  veio no pedido trocado " };
    expect(canRegister(contadas, drafts)).toBe(true);
    expect(reasonText(drafts[2])).toBe("veio no pedido trocado");
  });

  it("o que confere não pede justificativa", () => {
    const drafts = { 1: rascunho("5") };
    expect(canRegister(countedVariations(variacoes, drafts), drafts)).toBe(true);
  });

  it("nada contado não registra", () => {
    expect(canRegister([], {})).toBe(false);
  });
});

describe("buildRegisterItems", () => {
  it("manda o saldo VISTO e o texto da pastilha; o que confere vai sem nota", () => {
    const variacoes = [variacao(1, 5), variacao(2, 2)];
    const drafts = { 1: rascunho("3", { reason: "damaged" as const }), 2: rascunho("2") };

    expect(buildRegisterItems(countedVariations(variacoes, drafts), drafts)).toEqual([
      { productId: 1, countedQuantity: 3, expectedStock: 5, notes: "Avariado" },
      { productId: 2, countedQuantity: 2, expectedStock: 2, notes: null },
    ]);
  });
});
