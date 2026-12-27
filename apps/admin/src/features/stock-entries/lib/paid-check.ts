import { formatCurrency, round2 } from "@workspace/core";

/** A entrada que se está lançando, comparada com o que a compra pagou. */
export type PaidCheck = {
  /** Total final da compra. */
  paid: number;
  /** Quantidade × custo unitário do que está digitado. */
  entryTotal: number;
  matches: boolean;
  /** Custo por unidade se o valor pago for o mesmo: o total dividido pela quantidade digitada. */
  splitCost: number;
};

/**
 * Confere a entrada com o total pago na compra que a preencheu.
 *
 * A janela abre com 10 un. a R$ 3,20; chegaram 20, e trocar só a quantidade
 * gravava R$ 64,00 de mercadoria por um pagamento de R$ 31,99. O lote nascia com o
 * dobro do custo, e o lucro de cada venda dele saía errado (compra 382, 02/12/2026;
 * 6 de 327 recebimentos de produto novo ficaram sem fechar).
 *
 * A folga é o arredondamento do custo, de meio centavo por unidade: 600 un. a
 * R$ 0,16 somam R$ 96,00 numa compra de R$ 94,04, e isso fecha.
 *
 * @returns `null` sem compra, com a compra ainda sem custo ou sem quantidade.
 */
export function checkAgainstPaid(
  paidTotal: number | null | undefined,
  quantity: number,
  unitCost: number,
): PaidCheck | null {
  if (!paidTotal || paidTotal <= 0 || !(quantity > 0)) return null;

  const entryTotal = quantity * unitCost;
  return {
    paid: paidTotal,
    entryTotal: round2(entryTotal),
    // O milionésimo cobre o ponto flutuante na borda exata da folga.
    matches: Math.abs(entryTotal - paidTotal) <= quantity * 0.005 + 1e-6,
    splitCost: round2(paidTotal / quantity),
  };
}

/** Os textos do `ConfirmDialog` de quando a entrada não fecha com a compra. */
export function paidMismatchQuestion(check: PaidCheck) {
  return {
    title: "A entrada não fecha com a compra",
    description:
      `A compra foi paga por ${formatCurrency(check.paid)}, e esta entrada soma ${formatCurrency(check.entryTotal)}. ` +
      `Se o valor pago é o mesmo, volte e divida: ${formatCurrency(check.splitCost)} por unidade. ` +
      "Se veio só uma parte, ou o valor mudou, grave assim mesmo.",
    confirmLabel: "Gravar assim mesmo",
    cancelLabel: "Revisar",
  };
}
