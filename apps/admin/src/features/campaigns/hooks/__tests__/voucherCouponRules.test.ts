import { describe, expect, it } from "vitest";
import type { CouponDto } from "@workspace/api-client-react";
import { previewVoucherCoupon, voucherCouponChoices } from "../voucherCouponRules";

/** O cupom que resgata o vale, no bloco Vale de volta da campanha (07/12/2026). */
describe("cupom do vale", () => {
  const coupon = (overrides: Partial<CouponDto> = {}): CouponDto => ({
    id: 42,
    code: "VOLTA5",
    // A API manda o enum pelo nome.
    discountType: "Amount",
    discountValue: 5,
    minimumPurchaseAmount: 30,
    validFrom: "2027-01-01T00:00:00",
    validUntil: "2027-02-28T23:59:59",
    usageLimit: 0,
    redeemedCount: 0,
    isActive: true,
    campaignId: 7,
    managedByLoyalty: false,
    hasPendingLoyaltyRewards: false,
    createdAt: "2026-12-07T09:00:00",
    ...overrides,
  });

  it("oferece só os cupons de valor fixo: o de porcentagem não é o vale de papel", () => {
    const choices = voucherCouponChoices(
      [coupon(), coupon({ id: 43, code: "NATAL10", discountType: "Percentage", discountValue: 10 })],
      null,
    );

    expect(choices).toEqual([{ value: "42", label: "VOLTA5 (R$ 5,00)" }]);
  });

  it("marca o inativo, que o caixa vai ignorar", () => {
    expect(voucherCouponChoices([coupon({ isActive: false })], null)[0].label).toBe(
      "VOLTA5 (R$ 5,00) · inativo",
    );
  });

  it("o escolhido que saiu da campanha continua na lista, marcado", () => {
    expect(voucherCouponChoices([coupon()], 99)).toContainEqual({
      value: "99",
      label: "Cupom que não está mais nesta campanha",
    });
  });

  it("a prévia é a frase que o caixa vai falar", () => {
    expect(previewVoucherCoupon([coupon()], 42)).toBe(
      "Para usar de 01/01 a 28/02/2027 · Na próxima compra a partir de R$ 30,00",
    );
  });

  it("sem cupom escolhido, fora da lista ou de porcentagem, não há prévia", () => {
    expect(previewVoucherCoupon([coupon()], null)).toBeNull();
    expect(previewVoucherCoupon([coupon()], 99)).toBeNull();
    expect(previewVoucherCoupon([coupon({ discountType: "Percentage" })], 42)).toBeNull();
  });
});
