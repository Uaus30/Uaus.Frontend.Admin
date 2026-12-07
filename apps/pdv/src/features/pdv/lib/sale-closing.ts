import type { LoyaltySaleOutcomeDto } from "@workspace/api-client-react";
import { stampsToNextReward } from "@workspace/core";
import type { ReceiptData } from "@workspace/receipt";
import { describeLoyaltyPrize } from "../hooks/use-loyalty";

/**
 * O primeiro nome para o "Obrigado, Maria!" da tela de encerramento.
 *
 * O cadastro chega de todo jeito: "MARIA APARECIDA" importado do sistema
 * antigo, "maria" digitado às pressas no balcão. Em letra grande, na frente do
 * cliente, o nome todo em maiúsculas parece grito e o minúsculo parece descuido;
 * só esses dois casos são acertados. O que já veio misturado ("McDonald",
 * "DiCaprio") fica como o operador escreveu.
 */
export function greetingName(fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0] ?? "";
  if (!first) return "";
  const uniformCase = first === first.toUpperCase() || first === first.toLowerCase();
  if (!uniformCase) return first;
  return first.charAt(0).toLocaleUpperCase("pt-BR") + first.slice(1).toLocaleLowerCase("pt-BR");
}

/**
 * O comprovante com o saldo do cartão fidelidade embaixo (01/10/2026), que o
 * cliente leva para casa sabendo quanto falta para o prêmio.
 *
 * Sem cartão no resultado (programa desligado, venda na fila) devolve o
 * comprovante como veio: não há saldo verdadeiro para imprimir.
 */
export function withLoyaltyBalance(receipt: ReceiptData, outcome: LoyaltySaleOutcomeDto | null): ReceiptData {
  const card = outcome?.card;
  if (!outcome || !card) return receipt;
  return {
    ...receipt,
    loyalty: {
      stamped: outcome.stamped,
      reason: outcome.reason,
      stamps: card.stamps,
      stampsRequired: card.stampsRequired,
      toNextReward: stampsToNextReward(card.stamps, card.nextRewardAt),
      nextRewardLabel: describeLoyaltyPrize(card.nextRewardType, card.nextRewardValue),
      expiresAt: card.expiresAt,
      cardCompleted: outcome.cardCompleted,
    },
  };
}

/**
 * A pergunta ao operador sobre o cartão de PAPEL, que é espelho do digital.
 *
 * Nula quando a compra não carimbou: não há o que carimbar, e a pergunta
 * treinaria o operador a responder sem olhar. No cartão que completou, o gesto
 * é outro — recolher o cheio e entregar um novo já com o carimbo extra.
 */
export function paperCardQuestion(outcome: LoyaltySaleOutcomeDto | null): string | null {
  if (!outcome?.stamped) return null;
  if (outcome.cardCompleted) {
    const extra = outcome.card?.stamps ?? 0;
    return extra > 0
      ? `Recolheu o cartão completo e entregou um novo com ${extra} ${extra === 1 ? "carimbo" : "carimbos"}?`
      : "Recolheu o cartão completo e entregou um novo?";
  }
  return outcome.stampNumber
    ? `Já carimbou o cartão de papel? É o ${outcome.stampNumber}º carimbo.`
    : "Já carimbou o cartão de papel?";
}
