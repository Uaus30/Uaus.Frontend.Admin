import { formatBrasiliaDateTime, parseAmountOrNull, round2 } from "@workspace/core";
import type { CashCountExpectedDto } from "@workspace/api-client-react";

/** O formulário da conferência, como digitado (valores em texto: vazio é zero). */
export type CashCountForm = {
  drawer: string;
  bank: string;
  cardReceivable: string;
  paidFixedCostIds: number[];
  notes: string;
};

/** O resultado da contagem, como a tela mostra enquanto o dono digita. */
export type CashCountPreview = {
  counted: number;
  fixedCostsPaid: number;
  expected: number;
  /** Contado − previsto. */
  difference: number;
  /**
   * Sobra (acima do previsto), bateu (igual, ao centavo) ou falta (abaixo). Antes
   * de digitar qualquer valor é "pending": a modal não abre gritando "Faltam" o
   * previsto inteiro (smoke de 29/11/2026).
   */
  outcome: "pending" | "surplus" | "match" | "shortfall";
  /**
   * Qualquer falta, mesmo de centavos, exige o motivo — pedido do dono
   * (29/11/2026): "se for lançado com valor negativo ao previsto pelo sistema,
   * deveria ter que informar um motivo". O servidor confere a mesma regra.
   */
  needsReason: boolean;
};

/** "20/11 15:04" — o instante da contagem (hora da API, sem fuso), sem os segundos nem o ano. */
export function shortStamp(value: string): string {
  // "20/11/2026 às 15:04:10" ou "20/11/2026, 15:04:10": o separador varia com o ICU.
  const full = formatBrasiliaDateTime(value);
  const match = /(\d{2}\/\d{2})\/\d{4}\D+(\d{2}:\d{2})/.exec(full);
  return match ? `${match[1]} ${match[2]}` : full;
}

/**
 * Valor digitado em reais ("1.800,50", "1800,5"); vazio ou ilegível é zero. O
 * ilegível não chega a ser gravado: o envio o recusa antes (`useCashCount`).
 */
export function amountOf(value: string): number {
  return parseAmountOrNull(value) ?? 0;
}

/**
 * A conta da conferência no navegador, só para mostrar: contado = gaveta + banco
 * + maquininha; previsto = o de antes dos fixos menos os fixos marcados como
 * pagos. O servidor refaz a mesma conta ao gravar, com os números da hora.
 */
export function cashCountPreview(expected: CashCountExpectedDto, form: CashCountForm): CashCountPreview {
  const counted = round2(amountOf(form.drawer) + amountOf(form.bank) + amountOf(form.cardReceivable));
  const paid = new Set(form.paidFixedCostIds);
  const fixedCostsPaid = round2(
    expected.fixedCosts
      .filter((item) => paid.has(item.fixedCostId))
      .reduce((sum, item) => sum + item.amount, 0),
  );
  const expectedAmount = round2(expected.expectedBeforeFixedCosts - fixedCostsPaid);
  const difference = round2(counted - expectedAmount);
  const hasCount = [form.drawer, form.bank, form.cardReceivable].some((value) => value.trim() !== "");

  return {
    counted,
    fixedCostsPaid,
    expected: expectedAmount,
    difference,
    outcome: !hasCount ? "pending" : difference > 0 ? "surplus" : difference < 0 ? "shortfall" : "match",
    needsReason: hasCount && difference < 0,
  };
}
