/**
 * O "Cupom que resgata o vale" do bloco Vale de volta (07/12/2026).
 *
 * O caixa tira deste cupom o prazo e a compra mínima que fala ao cliente
 * ("Para usar de 01/01 a 28/02/2027 · Na próxima compra a partir de R$ 30,00").
 * Escolher pelo valor não serve: o cupom de rua da campanha (o NATAL2026) também
 * é de R$ 5, e o balcão daria o prazo dele. Por isso a escolha é à mão, entre os
 * cupons de valor fixo ligados à campanha — os mesmos que o servidor aceita.
 */

import {
  describeVoucherRedemption,
  formatCurrency,
  formatShortDate,
  toLocalTimestamp,
} from "@workspace/core";
import { COUPON_DISCOUNT_TYPE, enumCode, type CouponDto } from "@workspace/api-client-react";

/** Valor do select para "nenhum cupom": o `Select` do Radix não aceita valor vazio. */
export const NO_VOUCHER_COUPON = "none";

export interface VoucherCouponChoice {
  value: string;
  label: string;
}

/** Por que o caixa deixa de lado o cupom escolhido. */
export type VoucherCouponProblem = "inactive" | "expired" | "exhausted";

/**
 * A prévia embaixo do select: a frase que o caixa vai falar (`ok`) ou, com o
 * cupom fora de uso, o aviso de que o caixa vai dizer só "Na próxima compra" e
 * o que fazer (`warning`).
 */
export interface VoucherCouponPreview {
  tone: "ok" | "warning";
  text: string;
}

function isFixedAmount(coupon: CouponDto): boolean {
  return enumCode(coupon.discountType, COUPON_DISCOUNT_TYPE) === COUPON_DISCOUNT_TYPE.Amount;
}

/**
 * O cupom escolhido que o caixa NÃO usa — o mesmo filtro do servidor
 * (`PdvReminderService.FindVoucherCouponAsync`): inativo, vencido ou sem uso
 * sobrando. Começar no futuro não é problema: o VOLTA5 nasce assim (vale a
 * partir de 01/01/2027) e o caixa já fala o prazo dele em dezembro.
 *
 * O esgotado segue o teto gravado (`usageLimit` zero = ilimitado), como o
 * servidor, e não o `remainingUses`, que é só para exibir. `now` é o horário
 * local em `"yyyy-MM-ddTHH:mm:ss"`, o formato das datas da API — a comparação de
 * texto vale como a de datas.
 */
export function voucherCouponProblem(coupon: CouponDto, now: string): VoucherCouponProblem | null {
  if (!coupon.isActive) return "inactive";
  if (coupon.validUntil && coupon.validUntil < now) return "expired";
  if (coupon.usageLimit > 0 && coupon.redeemedCount >= coupon.usageLimit) return "exhausted";
  return null;
}

const PROBLEM_LABEL: Record<VoucherCouponProblem, string> = {
  inactive: "inativo",
  expired: "vencido",
  exhausted: "esgotado",
};

/**
 * As opções do select: os cupons de valor fixo da campanha, com o que está fora
 * de uso marcado (o caixa vai ignorá-lo). O escolhido que saiu da lista
 * (excluído, desligado da campanha, virou porcentagem) continua aparecendo,
 * marcado: sumir com ele mostraria "Nenhum" sem ninguém ter tirado, e salvar
 * daria o erro do servidor sem a tela explicar por quê.
 */
export function voucherCouponChoices(
  coupons: CouponDto[],
  selectedId: number | null,
  now: string = toLocalTimestamp(),
): VoucherCouponChoice[] {
  const choices = coupons.filter(isFixedAmount).map((coupon) => {
    const problem = voucherCouponProblem(coupon, now);
    return {
      value: String(coupon.id),
      label: `${coupon.code} (${formatCurrency(coupon.discountValue)})${problem ? ` · ${PROBLEM_LABEL[problem]}` : ""}`,
    };
  });
  if (selectedId != null && !choices.some((choice) => choice.value === String(selectedId)))
    choices.push({ value: String(selectedId), label: "Cupom que não está mais nesta campanha" });
  return choices;
}

/** O que está errado com o cupom e onde se conserta, para o aviso da prévia. */
function describeProblem(coupon: CouponDto, problem: VoucherCouponProblem): string {
  switch (problem) {
    case "inactive":
      return `o ${coupon.code} está inativo. Ative-o em Cupons ou escolha outro.`;
    case "expired":
      return `o ${coupon.code} venceu em ${formatShortDate(coupon.validUntil!)}. Estenda a validade em Cupons ou escolha outro.`;
    case "exhausted":
      return `o ${coupon.code} chegou ao limite de ${coupon.usageLimit} ${coupon.usageLimit === 1 ? "uso" : "usos"}. Aumente o limite em Cupons ou escolha outro.`;
  }
}

/**
 * O que o caixa vai falar com o cupom escolhido, em uma linha — a prévia para o
 * dono conferir o prazo antes de salvar. Com o cupom fora de uso, a prévia
 * avisa em vez de mostrar um prazo que o caixa não vai dizer (07/12/2026,
 * pedido do dono): sem o aviso, o admin prometia "01/01 a 28/02/2027" e o
 * balcão dizia só "Na próxima compra". Nulo sem cupom escolhido ou fora da lista.
 */
export function previewVoucherCoupon(
  coupons: CouponDto[],
  selectedId: number | null,
  now: string = toLocalTimestamp(),
): VoucherCouponPreview | null {
  const coupon = coupons.find((item) => item.id === selectedId && isFixedAmount(item));
  if (!coupon) return null;

  const problem = voucherCouponProblem(coupon, now);
  if (problem)
    return {
      tone: "warning",
      text: `O caixa vai dizer só "Na próxima compra": ${describeProblem(coupon, problem)}`,
    };

  const { period, condition } = describeVoucherRedemption({
    from: coupon.validFrom,
    until: coupon.validUntil ?? null,
    minimum: coupon.minimumPurchaseAmount ?? null,
  });
  return { tone: "ok", text: [period, condition].filter(Boolean).join(" · ") };
}
