import type { RegisterGroupStockCountItem, StockCountVariationDto } from "@workspace/api-client-react";
import type { CountReason, CountedVariation, VariationDraft } from "../types";

/** O texto gravado no documento para cada pastilha. */
export const REASON_LABELS: Record<CountReason, string> = {
  "not-found": "Não encontrado",
  damaged: "Avariado",
  "old-stock-error": "Erro antigo de estoque",
  "unrecorded-sale": "Venda sem registro",
  "found-in-storage": "Achado no depósito",
  other: "Outro",
};

/**
 * As pastilhas que fazem sentido para cada lado da diferença. "Achado no
 * depósito" não explica uma falta, e "Venda sem registro" não explica sobra.
 */
export const SHORTAGE_REASONS: CountReason[] = [
  "not-found",
  "unrecorded-sale",
  "damaged",
  "old-stock-error",
  "other",
];
export const SURPLUS_REASONS: CountReason[] = ["found-in-storage", "old-stock-error", "other"];

export function emptyDraft(): VariationDraft {
  return { counted: "", reason: null, otherText: "" };
}

/** O número contado, ou `null` enquanto o campo não tem um inteiro ≥ 0. */
export function parseCounted(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const number = Number(trimmed);
  return Number.isInteger(number) && number >= 0 ? number : null;
}

/** Soma `delta` ao campo, sem passar de zero para baixo. Campo vazio parte de zero. */
export function stepCounted(value: string, delta: number): string {
  const current = parseCounted(value) ?? 0;
  return String(Math.max(0, current + delta));
}

/**
 * As variações a contar: as que têm saldo no sistema. A sem saldo fica no cartão
 * só se a pessoa quiser contar (achou mercadoria de uma cor zerada).
 */
export function variationsToCount(variations: StockCountVariationDto[]): StockCountVariationDto[] {
  return variations.filter((variation) => variation.stock > 0);
}

/**
 * Pronto para conferir: toda variação com saldo tem número, e a sem saldo só
 * entra se tiver número. Contar é o que a pessoa acabou de fazer — o cartão não
 * adivinha zero por ela.
 */
export function canCheck(
  variations: StockCountVariationDto[],
  drafts: Record<number, VariationDraft>,
): boolean {
  const withStock = variationsToCount(variations);
  if (withStock.length === 0) {
    return variations.some((variation) => parseCounted(drafts[variation.productId]?.counted ?? "") !== null);
  }
  return withStock.every((variation) => parseCounted(drafts[variation.productId]?.counted ?? "") !== null);
}

/** As variações com número digitado, com a diferença para o sistema. */
export function countedVariations(
  variations: StockCountVariationDto[],
  drafts: Record<number, VariationDraft>,
): CountedVariation[] {
  return variations.flatMap((variation) => {
    const counted = parseCounted(drafts[variation.productId]?.counted ?? "");
    return counted === null ? [] : [{ variation, counted, difference: counted - variation.stock }];
  });
}

/** A justificativa de uma variação, ou `null` quando falta. "Outro" exige o texto. */
export function reasonText(draft: VariationDraft | undefined): string | null {
  if (!draft?.reason) return null;
  if (draft.reason !== "other") return REASON_LABELS[draft.reason];
  const text = draft.otherText.trim();
  return text === "" ? null : text;
}

/** Toda diferença tem o porquê — é o que libera o Registrar. */
export function canRegister(counted: CountedVariation[], drafts: Record<number, VariationDraft>): boolean {
  return (
    counted.length > 0 &&
    counted.every((item) => item.difference === 0 || reasonText(drafts[item.variation.productId]) !== null)
  );
}

/** O corpo da gravação: o saldo VISTO vai junto, e o servidor recusa se ele mudou. */
export function buildRegisterItems(
  counted: CountedVariation[],
  drafts: Record<number, VariationDraft>,
): RegisterGroupStockCountItem[] {
  return counted.map((item) => ({
    productId: item.variation.productId,
    countedQuantity: item.counted,
    expectedStock: item.variation.stock,
    notes: item.difference === 0 ? null : reasonText(drafts[item.variation.productId]),
  }));
}
