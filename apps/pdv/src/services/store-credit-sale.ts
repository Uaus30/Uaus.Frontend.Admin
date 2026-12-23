import { ApiError, type SaleDto } from "@workspace/api-client-react";
import { formatCurrency } from "@workspace/core";

/** O vale gerado com a sobra de outro. */
export interface LeftoverCredit {
  code: string;
  amount: number;
}

/** O que o operador lê enquanto não se sabe se a venda com vale foi gravada. */
export const CREDIT_AWAITING_MESSAGE =
  "A venda pode já ter sido gravada. Não mude nada: confirme de novo quando a conexão voltar, e ela não é gravada duas vezes.";

/**
 * A venda com vale-troca não vai para a fila: só o servidor sabe se o código já
 * foi usado em outro caixa.
 *
 * `sent` separa os dois casos, porque a saída é oposta. Sem ter enviado, tirar o vale
 * e vender sem ele é seguro. Enviada e sem resposta, tirar o vale cobraria de novo
 * uma compra que o servidor pode já ter gravado com ele.
 */
export class StoreCreditOfflineError extends Error {
  readonly sent: boolean;

  constructor(sent: boolean) {
    super(
      sent
        ? CREDIT_AWAITING_MESSAGE
        : "O vale-troca precisa de internet para ser conferido. Tente de novo quando a conexão voltar, ou tire o vale da venda.",
    );
    this.name = "StoreCreditOfflineError";
    this.sent = sent;
  }
}

/** Recusas que não dizem nada sobre a venda enviada antes: sessão, limite de chamadas. */
const INCONCLUSIVE_STATUS = [401, 403, 429];

/**
 * Depois desta falha, a venda com vale pode estar gravada no servidor?
 *
 * @param before O que se sabia antes da tentativa.
 */
export function isCreditOutcomeUnknown(error: unknown, before: boolean): boolean {
  if (error instanceof StoreCreditOfflineError) return error.sent || before;
  if (!(error instanceof ApiError)) return before;
  if (error.status >= 500 || error.status === 408) return true;
  return INCONCLUSIVE_STATUS.includes(error.status) && before;
}

/**
 * A chave da venda é a da primeira tentativa, e o servidor responde com a venda que já
 * gravou por ela. Se o carrinho mudou de lá para cá, o dinheiro cobrado agora não
 * estaria em venda nenhuma: é melhor parar do que mostrar sucesso.
 *
 * @param sentTotal O total do carrinho de agora.
 */
export function ensureSameSale(saved: SaleDto, sentTotal: number): void {
  if (!(saved.storeCreditDiscount ?? 0) || Math.abs(saved.total - sentTotal) < 0.01) return;
  throw new Error(
    `Esta compra já estava gravada como a venda #${saved.id}, com vale-troca e ${formatCurrency(saved.total)} a pagar. ` +
      "Confira no histórico e cancele a venda que está na tela.",
  );
}

/** O vale novo que a venda gravada devolveu, ou nulo quando não sobrou nada. */
export function findLeftoverCredit(sale: SaleDto): LeftoverCredit | null {
  const credit = sale.storeCredits?.find((used) => used.leftoverCode);
  return credit?.leftoverCode ? { code: credit.leftoverCode, amount: credit.leftoverAmount ?? 0 } : null;
}
