/**
 * O "Cupom que resgata o vale" do bloco Vale de volta (07/12/2026).
 *
 * O caixa tira deste cupom o prazo e a compra mínima que fala ao cliente
 * ("Para usar de 01/01 a 28/02/2027 · Na próxima compra a partir de R$ 30,00").
 * Escolher pelo valor não serve: o cupom de rua da campanha (o NATAL2026) também
 * é de R$ 5, e o balcão daria o prazo dele. Por isso a escolha é à mão, entre os
 * cupons de valor fixo ligados à campanha — os mesmos que o servidor aceita.
 */

import { describeVoucherRedemption, formatCurrency } from "@workspace/core";
import { COUPON_DISCOUNT_TYPE, enumCode, type CouponDto } from "@workspace/api-client-react";

/** Valor do select para "nenhum cupom": o `Select` do Radix não aceita valor vazio. */
export const NO_VOUCHER_COUPON = "none";

export interface VoucherCouponChoice {
  value: string;
  label: string;
}

function isFixedAmount(coupon: CouponDto): boolean {
  return enumCode(coupon.discountType, COUPON_DISCOUNT_TYPE) === COUPON_DISCOUNT_TYPE.Amount;
}

/**
 * As opções do select: os cupons de valor fixo da campanha. O escolhido que
 * saiu da lista (excluído, desligado da campanha, virou porcentagem) continua
 * aparecendo, marcado: sumir com ele mostraria "Nenhum" sem ninguém ter tirado,
 * e salvar daria o erro do servidor sem a tela explicar por quê.
 */
export function voucherCouponChoices(coupons: CouponDto[], selectedId: number | null): VoucherCouponChoice[] {
  const choices = coupons.filter(isFixedAmount).map((coupon) => ({
    value: String(coupon.id),
    label: `${coupon.code} (${formatCurrency(coupon.discountValue)})${coupon.isActive ? "" : " · inativo"}`,
  }));
  if (selectedId != null && !choices.some((choice) => choice.value === String(selectedId)))
    choices.push({ value: String(selectedId), label: "Cupom que não está mais nesta campanha" });
  return choices;
}

/**
 * O que o caixa vai falar com o cupom escolhido, em uma linha — a prévia para o
 * dono conferir o prazo antes de salvar. Nulo sem cupom escolhido ou fora da lista.
 */
export function previewVoucherCoupon(coupons: CouponDto[], selectedId: number | null): string | null {
  const coupon = coupons.find((item) => item.id === selectedId && isFixedAmount(item));
  if (!coupon) return null;
  const { period, condition } = describeVoucherRedemption({
    from: coupon.validFrom,
    until: coupon.validUntil ?? null,
    minimum: coupon.minimumPurchaseAmount ?? null,
  });
  return [period, condition].filter(Boolean).join(" · ");
}
