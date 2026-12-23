import { round2 } from "./money";

/**
 * O vale-troca no balcão (22/12/2026): reconhecer o código e calcular quanto do
 * vale a compra usa.
 *
 * As regras são as mesmas que a API confere na gravação
 * (`Uaus.Backend.Api/docs/trocas-e-devolucoes.md`): cada vale vale uma vez, é
 * usado inteiro antes de cobrar a diferença, e só o último pode deixar sobra.
 */

/** `TR` + 4 caracteres, sem 0/O e 1/I. Espelha `StoreCreditCode` da API. */
const STORE_CREDIT_CODE = /^TR[2-9A-HJ-NP-Z]{4}$/;

/** O código como a API o guarda: sem espaços nas pontas e em maiúsculas. */
export function normalizeStoreCreditCode(code: string): string {
  return code.trim().toUpperCase();
}

/**
 * O código digitado é de vale-troca? O operador digita vale e cupom no MESMO
 * campo, e é o formato que separa os dois: a API recusa cadastrar cupom assim.
 */
export function isStoreCreditCode(code: string): boolean {
  return STORE_CREDIT_CODE.test(normalizeStoreCreditCode(code));
}

/** Um vale aplicado na venda: o código e o valor cheio dele. */
export interface StoreCreditInput {
  code: string;
  amount: number;
}

/** O que os vales fazem numa compra. */
export interface StoreCreditSplit {
  /**
   * Quanto cada vale abateu, na ordem em que foram aplicados. Só os que
   * abateram algo: um vale a mais, com a compra já coberta, continua valendo e
   * não vai na venda.
   */
  used: StoreCreditInput[];
  /** Soma do que os vales abateram. */
  usedTotal: number;
  /** O que o cliente ainda paga. Nunca negativo. */
  due: number;
  /** O que sobrou do último vale usado: vira vale novo ou dinheiro. */
  leftover: number;
}

/**
 * Abate os vales do total da compra, um de cada vez.
 *
 * @param total A compra depois de descontos e cupom.
 * @param credits Vales aplicados, na ordem em que o operador os informou.
 */
export function splitStoreCredits(total: number, credits: ReadonlyArray<StoreCreditInput>): StoreCreditSplit {
  let due = round2(Math.max(0, total));
  let leftover = 0;
  const used: StoreCreditInput[] = [];

  for (const credit of credits) {
    if (due <= 0) break;
    const amount = round2(Math.min(due, credit.amount));
    if (amount <= 0) continue;

    used.push({ code: credit.code, amount });
    due = round2(due - amount);
    leftover = round2(credit.amount - amount);
  }

  return { used, usedTotal: round2(used.reduce((sum, credit) => sum + credit.amount, 0)), due, leftover };
}

/** Menos que isso não justifica dinheiro saindo da gaveta. Espelha a API. */
export const REFUND_NOTES_MIN_LENGTH = 3;

/** A justificativa da devolução em dinheiro diz alguma coisa? */
export function isRefundNotesValid(notes: string): boolean {
  return notes.trim().length >= REFUND_NOTES_MIN_LENGTH;
}
