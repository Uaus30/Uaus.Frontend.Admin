import type { PdvRemindersDto } from "@workspace/api-client-react";
import { describeVoucherRedemption, formatCurrency, stampProgress } from "@workspace/core";

/** O vale de volta que a venda ganha, como a tela de encerramento o mostra. */
export interface SaleVoucher {
  campaignId: number;
  campaignName: string;
  value: number;
  /** Desde quando o vale pode ser usado: o início do cupom que o resgata. Nulo sem cupom ligado à campanha. */
  redeemFrom: string | null;
  /** Até quando o vale pode ser usado (o fim do cupom). Nulo = sem prazo, ou sem cupom. */
  redeemUntil: string | null;
  /** A compra mínima para usar o vale (a do cupom). Nulo = sem mínimo, ou sem cupom. */
  redeemMinimum: number | null;
}

/**
 * O vale de volta que uma compra deste valor ganha agora, ou nulo.
 *
 * A API só devolve a campanha que está valendo; o fim é conferido de novo aqui
 * porque os lembretes ficam guardados no aparelho (`usePdvRemindersStore`) — o
 * caixa que abre sem internet no dia 2 de janeiro não pode lembrar do vale do
 * Natal.
 *
 * O mínimo é lembrete, não trava (decisão do dono, 06/12/2026): abaixo dele a
 * tela só não lembra, e o operador entrega se quiser.
 *
 * @param total O total a pagar, já com os descontos — o que o cliente gastou.
 * @param now O instante local, `yyyy-MM-ddTHH:mm:ss` (`toLocalTimestamp`), no
 *   mesmo formato da API: a comparação é de texto, sem fuso no meio.
 */
export function voucherFor(
  reminders: PdvRemindersDto | null,
  total: number,
  now: string,
): SaleVoucher | null {
  const voucher = reminders?.voucher;
  if (!voucher || !(voucher.value > 0)) return null;
  if (voucher.endsAt && voucher.endsAt < now) return null;
  if (!(total > 0) || total < voucher.minimumPurchase) return null;

  return {
    campaignId: voucher.campaignId,
    campaignName: voucher.campaignName,
    value: voucher.value,
    redeemFrom: voucher.redeemFrom ?? null,
    redeemUntil: voucher.redeemUntil ?? null,
    redeemMinimum: voucher.redeemMinimumPurchase ?? null,
  };
}

/**
 * Quando e com que compra o cliente usa o vale, nas palavras que o operador
 * repete no balcão. O prazo e o mínimo são os do cupom que resgata o vale (o
 * VOLTA5), e não os da campanha: a campanha diz quem GANHA o vale; o cupom,
 * quando ele é aceito. A frase mora no core: o admin mostra a mesma ao escolher
 * o cupom.
 */
export function describeVoucherUse(voucher: SaleVoucher): { period: string | null; condition: string } {
  return describeVoucherRedemption({
    from: voucher.redeemFrom,
    until: voucher.redeemUntil,
    minimum: voucher.redeemMinimum,
  });
}

/**
 * A frase do vale no lembrete do balcão (pedido do dono, 09/12/2026): "Esta
 * compra dá R$ 5,00 de desconto para 2027". Diz o que o cliente ganha, e não o
 * nome do papel ("vale"), que o operador lia como um item da venda.
 *
 * O ano é o do início do cupom que resgata o vale, e só aparece quando é um ano
 * à frente: o vale de fevereiro usado em março diria "para 2027" em pleno 2027.
 * Sem cupom ligado à campanha, ou no mesmo ano, "para a próxima compra".
 *
 * @param now O instante local, `yyyy-MM-ddTHH:mm:ss`, no formato da API.
 */
export function voucherReminderText(voucher: SaleVoucher, now: string): string {
  const value = formatCurrency(voucher.value);
  const year = voucher.redeemFrom?.slice(0, 4);
  const target = year && year > now.slice(0, 4) ? year : "a próxima compra";
  return `Esta compra dá ${value} de desconto para ${target}`;
}

/**
 * O que o lembrete do balcão mostra. `stage` muda quando o cartão cresce
 * ("Ofereça o cartão fidelidade" → "Esta compra dá R$ 5,00 de desconto para
 * 2027"), e é a mudança dele que anima o cartão de novo.
 */
export interface CartReminder {
  /** Oferecer o cartão fidelidade: a compra já ganha carimbo e não há cliente. */
  offerCard: boolean;
  voucher: SaleVoucher | null;
  stage: "card" | "card+voucher" | "voucher";
}

export interface CartReminderInput {
  reminders: PdvRemindersDto | null;
  hasItems: boolean;
  /** Reedição de uma venda antiga: não ganha vale nem oferta de cartão. */
  editing: boolean;
  /** Cliente escolhido ou cadastrado agora: a linha dourada do carrinho assume. */
  customerIdentified: boolean;
  /** A compra que conta para o carimbo (`loyaltyStampBase`), a mesma do servidor. */
  stampBase: number;
  total: number;
  now: string;
}

/**
 * O lembrete do balcão (pedido do dono, 06/12/2026): oferecer o cartão
 * fidelidade quando a compra passa do mínimo do carimbo, e o vale de volta
 * quando passa do mínimo da campanha.
 *
 * - O cartão some com o cliente identificado: dali em diante quem fala do
 *   programa é a linha dourada do carrinho. O vale fica — ele não pede cadastro.
 * - Reedição não lembra de nada: a venda já aconteceu, e o vale, se era o
 *   caso, já foi entregue.
 *
 * @returns Nulo quando não há o que lembrar — o cartão não aparece.
 */
export function planCartReminder(input: CartReminderInput): CartReminder | null {
  const { reminders } = input;
  if (!reminders || !input.hasItems || input.editing) return null;

  const offerCard =
    reminders.loyaltyActive &&
    !input.customerIdentified &&
    stampProgress(input.stampBase, reminders.stampMinimum).earnsStamp;
  const voucher = voucherFor(reminders, input.total, input.now);
  if (!offerCard && !voucher) return null;

  return { offerCard, voucher, stage: offerCard ? (voucher ? "card+voucher" : "card") : "voucher" };
}
