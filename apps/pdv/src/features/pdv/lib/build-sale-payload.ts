import { COUPON_REDEMPTION_CHANNEL } from "@workspace/api-client-react";
import type { PaymentMethodDto } from "@workspace/api-client-react";
import { round2, splitStoreCredits, type StoreCreditInput } from "@workspace/core";
import type { RegisterSalePayload } from "@/services/sales.service";
import { computeCartTotals, couponShortfall } from "@/stores/use-pdv-store";
import type { AppliedCoupon, CheckoutPayment, PdvItem, PdvConsumer } from "../types";

/** O que a tela tem em mãos na hora de gravar a venda. */
export interface BuildSalePayloadParams {
  /** Sessão de caixa aberta, ou `null` numa loja sem controle de caixa. */
  sessionId: number | null;
  consumer: PdvConsumer;
  /** Desconto aplicado sobre o total da venda, SEM o cupom. */
  globalDiscount: number;
  items: PdvItem[];
  payments: CheckoutPayment[];
  /** Formas em uso, com as parcelas ativas e suas taxas. */
  paymentMethods: PaymentMethodDto[];
  /** Nome de cada forma por ID, usado quando a forma não está mais na lista. */
  paymentMethodNameById: Record<number, string>;
  /**
   * Cupom aplicado na venda, ou ausente/`null` quando não houve.
   *
   * Chega como DEFINIÇÃO (código, tipo, valor), nunca como reais: o abatimento é
   * derivado aqui, do carrinho que está sendo gravado. Ver `AppliedCoupon`.
   */
  coupon?: AppliedCoupon | null;
  /** Vales-troca aplicados, com o valor cheio de cada um. */
  storeCredits?: ReadonlyArray<StoreCreditInput>;
  /** A sobra do vale sai em dinheiro, com a justificativa. Nulo: vira vale novo. */
  leftoverRefund?: { paymentMethodId: number; notes: string } | null;
  /**
   * Instante que o carrinho congelou para decidir a promoção — o primeiro item
   * da venda. Nulo quando não havia promoção a congelar (reedição, ou carrinho
   * que nunca teve item).
   *
   * Sobe no payload porque o servidor confere a janela contra ELE, e não contra
   * o momento do pagamento: a relâmpago que acaba às 18:00 tem que valer para
   * quem começou 17:59:40 e pagou 18:00:12.
   */
  promotionReferenceAt?: string | null;
  /**
   * Resposta a "É sua primeira compra aqui?", ou nula quando o caixa não
   * perguntou (`asksFirstPurchase`) — aí, com cliente, o servidor responde.
   */
  firstPurchase?: boolean | null;
}

/**
 * Traduz carrinho e checkout no payload da venda.
 *
 * Quatro decisões aqui não são óbvias e já custaram caro:
 *
 * 1. **Desconto e acréscimo vão separados do preço.** Sem o desconto o backend não
 *    distingue um produto que custa R$ 8 de um de R$ 10 com R$ 2 de desconto; sem
 *    o acréscimo ele não distingue um pendrive de R$ 30 de um de R$ 25 vendido com
 *    R$ 5 de gravação. O contrato do DTO é `unitPrice + discount - surcharge`
 *    reconstruindo o preço de tabela do momento da venda, e é disso que dependem o
 *    relatório de descontos, a margem por produto e a auditoria.
 * 2. **A taxa é calculada no PDV, sobre a parcela escolhida.** Ela sai do
 *    percentual da parcela **ativa** daquela forma; parcela inativa (ou forma
 *    que veio da base local sem a parcela) vale zero, nunca a taxa de outra
 *    parcela.
 * 3. **`discount` é o desconto TOTAL e o cupom é uma PARCELA dele.** O bloco
 *    `coupon.discountAmount` está DENTRO de `discount`, nunca somado por fora —
 *    somar os dois faria o servidor recusar a venda por total divergente, e
 *    manter o cupom fora inflaria o lucro em todo relatório que consolida venda
 *    (é a §1 do plano).
 * 4. **Venda zerada pelo cupom vai com a lista de pagamentos VAZIA.** Nada foi
 *    recebido; mandar a forma escolhida com R$ 0,00 registraria um recebimento
 *    que não existiu e o servidor recusaria a venda.
 * 5. **Cupom abaixo da compra mínima NÃO vai.** Ele está suspenso no carrinho e
 *    abate zero; mandá-lo faria o servidor recusar a venda inteira por um cupom
 *    que o cliente não alcançou (ver `couponShortfall`).
 * 6. **O vale-troca também é PARCELA de `discount`** (22/12/2026), abatido por
 *    último, sobre o que sobrou do cupom. Vale que a compra não chegou a usar não
 *    vai: ele continua valendo para o cliente.
 *
 * Os totais saem de `computeCartTotals` — a MESMA função que o carrinho usa para
 * exibir o total. Enquanto a tela e o payload calculavam cada um o seu, o
 * desconto global aparecia na tela e não era descontado do que ia ao servidor.
 *
 * O nome do produto e o da forma de pagamento viajam junto por causa da fila
 * offline: a lista de pendências e o cupom precisam deles, e a base local pode
 * ter mudado quando a venda finalmente subir.
 */
export function buildSalePayload({
  sessionId,
  consumer,
  globalDiscount,
  items,
  payments,
  paymentMethods,
  paymentMethodNameById,
  coupon = null,
  storeCredits = [],
  leftoverRefund = null,
  promotionReferenceAt = null,
  firstPurchase = null,
}: BuildSalePayloadParams): RegisterSalePayload {
  const totals = computeCartTotals(items, globalDiscount, coupon);
  const credits = splitStoreCredits(totals.total, storeCredits);

  // Base do cupom: o que restou DEPOIS do desconto global, nunca o subtotal cru.
  // O servidor confere `discountAmount <= baseAmount` e o CHECK do banco repete a
  // conferência; calcular sobre o subtotal cru daria um abatimento maior que o
  // impresso no comprovante que o cliente levou.
  const couponBase = round2(totals.subtotal - totals.globalDiscount);
  const activeCoupon = coupon && couponShortfall(coupon, couponBase) === 0 ? coupon : null;

  return {
    promotionReferenceAt,
    cashRegisterSessionId: sessionId,
    customerId: consumer.customerId,
    customerDocument: consumer.document,
    // Só sem ID: com o cliente já cadastrado, o servidor ignoraria o bloco.
    newCustomer: consumer.customerId === null ? (consumer.newCustomer ?? null) : null,
    firstPurchase,
    discount: round2(totals.globalDiscount + totals.couponDiscount + credits.usedTotal),
    storeCredit:
      credits.used.length > 0
        ? {
            credits: credits.used,
            refundPaymentMethodId: credits.leftover > 0 ? (leftoverRefund?.paymentMethodId ?? null) : null,
            refundNotes: credits.leftover > 0 ? leftoverRefund?.notes.trim() || null : null,
          }
        : null,
    coupon: activeCoupon
      ? {
          couponId: activeCoupon.couponId,
          code: activeCoupon.code,
          discountType: activeCoupon.discountType,
          discountValue: activeCoupon.discountValue,
          baseAmount: couponBase,
          discountAmount: totals.couponDiscount,
          answers: activeCoupon.answers.map((answer) => ({
            questionId: answer.questionId,
            optionId: answer.optionId,
          })),
          // O prêmio do cartão vai pelo canal "cartão": o servidor confere o
          // prêmio do cliente, e recusaria o cupom do programa pelo código.
          ...(activeCoupon.loyaltyRewardId
            ? { channel: COUPON_REDEMPTION_CHANNEL.Loyalty, loyaltyRewardId: activeCoupon.loyaltyRewardId }
            : {}),
        }
      : null,
    items: items.map((item) => {
      const surcharge = round2(item.surcharge ?? 0);

      return {
        productId: item.productId,
        quantity: item.quantity,
        // O acréscimo entra no preço praticado, e NÃO é somado por fora no
        // servidor: a conferência de total de lá é itens menos desconto, então
        // mandá-lo nos dois lugares faria a venda ser recusada por total
        // divergente com o cliente no balcão. A coluna própria abaixo é
        // auditoria — é o que separa produto de serviço no relatório.
        unitPrice: round2(item.price - item.discount + surcharge),
        discount: item.discount,
        surcharge,
        surchargeReason: surcharge > 0 ? (item.surchargeReason?.trim() ?? "") : null,
        // A promoção é PARCELA de `discount`, como o cupom é parcela do desconto
        // da venda — e pelo mesmo motivo: somá-la por fora faria o servidor
        // recusar a venda por total divergente, e omiti-la faria o desconto do
        // cartaz contar como desconto manual do operador — a promoção perderia
        // a venda na medição.
        //
        // O teto no desconto da própria linha não é paranoia: o servidor RECUSA
        // parcela maior que o desconto ("O desconto da promoção não pode ser maior
        // que o desconto do item!"), e na reedição o operador pode subir o preço
        // unitário de uma linha que veio com promoção — o desconto encolhe e a
        // parcela gravada fica maior que ele. Sem o teto, a venda seria recusada
        // no balcão por um campo que o operador não digitou.
        promotionId: item.promotionId ?? null,
        promotionDiscount: item.promotionId
          ? Math.min(round2(item.promotionDiscount ?? 0), item.discount)
          : 0,
        productName: item.name,
      };
    }),
    payments:
      credits.due === 0
        ? []
        : payments.map((payment) => {
            const method = paymentMethods.find((pm) => pm.id === payment.paymentMethodId);
            const installment = method?.installments.find(
              (i) => i.installmentNumber === payment.installmentNumber && i.isActive,
            );

            return {
              paymentMethodId: payment.paymentMethodId,
              paymentMethodInstallmentId: installment?.id ?? null,
              amount: round2(payment.amount),
              installments: payment.installmentNumber,
              transactionFee: round2((payment.amount * (installment?.feePercentage ?? 0)) / 100),
              paymentMethodName: method?.name ?? paymentMethodNameById[payment.paymentMethodId],
            };
          }),
  };
}
