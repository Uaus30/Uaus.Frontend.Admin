import type {
  StockCountDepartmentDto,
  StockCountGroupDto,
  StockCountGroupSummaryDto,
  StockCountSummaryDto,
  StockCountVariationDto,
} from "@workspace/api-client-react";

export type {
  StockCountDepartmentDto,
  StockCountGroupDto,
  StockCountGroupSummaryDto,
  StockCountSummaryDto,
  StockCountVariationDto,
};

/**
 * O porquê de uma diferença, em pastilhas (decisão do dono, 10/12/2026). O texto
 * da pastilha é o que vai gravado no documento; `other` abre o campo livre.
 */
export type CountReason =
  "not-found" | "damaged" | "old-stock-error" | "unrecorded-sale" | "found-in-storage" | "other";

/** O rascunho de uma variação no cartão. Tudo texto: são campos de formulário. */
export interface VariationDraft {
  /** Vazio é "ainda não contou" — e não zero, que é resposta legítima. */
  counted: string;
  reason: CountReason | null;
  /** O texto livre de "Outro". */
  otherText: string;
}

/**
 * Em que passo o cartão está. A contagem é às CEGAS: o saldo do sistema só
 * aparece em `review`, depois de a pessoa se comprometer com o número.
 */
export type CardStep = "count" | "review";

/** Uma variação depois de contada, com o que vai ser lançado. */
export interface CountedVariation {
  variation: StockCountVariationDto;
  counted: number;
  /** Positivo é sobra, negativo é falta, zero confere. */
  difference: number;
}
