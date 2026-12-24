/**
 * As respostas do balcão sobre quem comprou, na venda já finalizada (23/12/2026):
 * ler do `SaleDto`, descrever em texto e corrigir. A regra do que pode ser salvo é
 * do `@workspace/core` (`buyer-answers.ts`).
 */

import { apiPatch } from "../client";
import {
  CUSTOMER_GENDER,
  CUSTOMER_GENDER_LABEL,
  enumCode,
  OBSERVED_AGE_RANGE,
  OBSERVED_AGE_RANGE_LABEL,
  type SaleDto,
} from "../models";

type SaleBuyerFields = Pick<SaleDto, "customerId" | "firstPurchase" | "observedGender" | "observedAgeRange">;

/** As opções do "Quem comprou?", na ordem da tela de encerramento. */
export const BUYER_GENDER_OPTIONS = [CUSTOMER_GENDER.Female, CUSTOMER_GENDER.Male].map((value) => ({
  value: value as number,
  label: CUSTOMER_GENDER_LABEL[value],
}));
export const BUYER_AGE_OPTIONS = [
  OBSERVED_AGE_RANGE.UpTo17,
  OBSERVED_AGE_RANGE.From18To34,
  OBSERVED_AGE_RANGE.From35To59,
  OBSERVED_AGE_RANGE.From60,
].map((value) => ({ value: value as number, label: OBSERVED_AGE_RANGE_LABEL[value] }));

/** As respostas gravadas na venda. A API omite o campo nulo: ausente = sem resposta. */
export function saleBuyerAnswers(sale: SaleBuyerFields) {
  return {
    firstPurchase: sale.firstPurchase ?? null,
    gender: enumCode(sale.observedGender, CUSTOMER_GENDER),
    ageRange: enumCode(sale.observedAgeRange, OBSERVED_AGE_RANGE),
  };
}

/**
 * As respostas em uma linha: "Primeira compra · Feminino · 35–59".
 * `null` quando ninguém respondeu nada.
 *
 * O perfil só na venda SEM cliente: com cliente vale a ficha do cadastro, e é
 * assim que o relatório Perfil dos clientes conta.
 */
export function describeSaleBuyerAnswers(sale: SaleBuyerFields): string | null {
  const { firstPurchase, gender, ageRange } = saleBuyerAnswers(sale);
  const parts = [
    firstPurchase === null ? null : firstPurchase ? "Primeira compra" : "Já comprou aqui",
    !sale.customerId && gender ? CUSTOMER_GENDER_LABEL[gender] : null,
    !sale.customerId && ageRange ? OBSERVED_AGE_RANGE_LABEL[ageRange] : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Campo ausente mantém o que está gravado. Sexo e idade vão juntos; zero nos dois limpa. */
export interface UpdateSaleBuyerAnswersPayload {
  firstPurchase?: boolean;
  /** Enum `CustomerGender` (`CUSTOMER_GENDER`). */
  observedGender?: number;
  /** Enum `ObservedAgeRange` (`OBSERVED_AGE_RANGE`). */
  observedAgeRange?: number;
}

/**
 * Corrige as respostas de uma venda de qualquer dia e de qualquer operador. As
 * recusas chegam como `ApiError` com a frase para o usuário: venda cancelada, e
 * perfil em venda com cliente identificado.
 */
export async function updateSaleBuyerAnswers(
  saleId: number,
  payload: UpdateSaleBuyerAnswersPayload,
): Promise<void> {
  await apiPatch<void>(`/Sales/${saleId}/buyer-answers`, payload);
}
