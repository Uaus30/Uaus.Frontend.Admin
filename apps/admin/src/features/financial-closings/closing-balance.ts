import { formatCurrency, parseAmount, round2 } from "@workspace/core";
import type { FinancialClosingVariableCostDto } from "./types";

/**
 * A conferência de caixa do fechamento, que é OPCIONAL (26/12/2026): sem
 * contagem, o que fica na loja é o saldo calculado pelo servidor.
 */

/** Diferença acima disto, para mais ou para menos, pede observação. */
export const BALANCE_TOLERANCE = 1;

/** Tamanho máximo da observação da diferença — o `varchar(300)` da coluna. */
export const BALANCE_NOTES_MAX_LENGTH = 300;

/** O que um campo de valor diz: vazio ("não informou"), ilegível, ou um número. */
export type AmountField = { kind: "empty" } | { kind: "invalid" } | { kind: "value"; value: number };

/**
 * Lê um campo de valor separando "não informou" de "digitou bobagem" — a
 * armadilha 3 do CLAUDE.md (`Number("")` é zero, e o vazio viraria R$ 0,00).
 * Lê o formato pt-BR ("1.234,56") pelo `parseAmount` do core.
 *
 * Os campos são de TEXTO: num `type="number"`, "1.234,56" chega como vazio com o
 * texto ainda na tela, e a contagem digitada viraria "não contou".
 */
export function parseAmountField(text: string): AmountField {
  const trimmed = text.trim();
  if (!trimmed) return { kind: "empty" };
  // O `parseAmount` lê "12abc" como 12: o que não parece um valor é recusado antes.
  if (!/^-?\d[\d.]*(,\d*)?$/.test(trimmed)) return { kind: "invalid" };
  return { kind: "value", value: round2(parseAmount(trimmed)) };
}

/** O custo esquecido como está nos campos, antes de ser lançado. */
export interface CostDraft {
  description: string;
  amount: string;
}

export const EMPTY_COST_DRAFT: CostDraft = { description: "", amount: "" };

/** Algo foi digitado e não lançado: fechar assim deixaria o custo de fora do mês. */
export function hasCostDraft(draft: CostDraft): boolean {
  return draft.description.trim() !== "" || draft.amount.trim() !== "";
}

/** O custo pronto para lançar; `null` enquanto falta a descrição ou um valor maior que zero. */
export function parseCostDraft(draft: CostDraft): FinancialClosingVariableCostDto | null {
  const description = draft.description.trim();
  const amount = parseAmountField(draft.amount);
  if (!description || amount.kind !== "value" || amount.value <= 0) return null;
  return { description, amount: amount.value };
}

/** A conferência do dinheiro contado contra o calculado. */
export interface CashCheck {
  /** O valor contado; `null` quando ninguém contou ou o texto é ilegível. */
  counted: number | null;
  /** Contado − calculado; `null` sem um dos dois. */
  difference: number | null;
  /** A diferença passa de R$ 1,00: a observação é obrigatória. */
  notesRequired: boolean;
  /** O que falta para confirmar, por extenso; `null` quando pode. */
  problem: string | null;
}

/**
 * Confere o dinheiro contado. Campo vazio NÃO é pendência: quem não conferiu
 * fecha com o calculado. Contou e deu diferença acima de R$ 1,00, a observação
 * explica — o servidor confere de novo na confirmação.
 */
export function checkCash(
  calculated: number | null | undefined,
  countedText: string,
  notes: string,
): CashCheck {
  const field = parseAmountField(countedText);
  const counted = field.kind === "value" ? field.value : null;
  const difference = counted !== null && calculated != null ? round2(counted - calculated) : null;
  const notesRequired = difference !== null && Math.abs(difference) > BALANCE_TOLERANCE;

  let problem: string | null = null;
  if (field.kind === "invalid") problem = "O dinheiro contado não é um valor válido.";
  else if (notesRequired && !notes.trim())
    problem = `Explique a diferença de ${formatCurrency(difference ?? 0)} entre o contado e o calculado.`;

  return { counted, difference, notesRequired, problem };
}
