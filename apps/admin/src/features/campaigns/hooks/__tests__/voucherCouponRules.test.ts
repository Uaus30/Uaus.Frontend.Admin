import { describe, expect, it } from "vitest";
import type { CouponDto } from "@workspace/api-client-react";
import { previewVoucherCoupon, voucherCouponChoices } from "../voucherCouponRules";

/** O cupom que resgata o vale, no bloco Vale de volta da campanha (07/12/2026). */
describe("cupom do vale", () => {
  /** Dezembro de 2026: o VOLTA5 ainda não começou, e o caixa já fala o prazo dele. */
  const NOW = "2026-12-07T10:00:00";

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
      NOW,
    );

    expect(choices).toEqual([{ value: "42", label: "VOLTA5 (R$ 5,00)" }]);
  });

  it("marca o inativo, o vencido e o esgotado, que o caixa vai ignorar", () => {
    const labels = voucherCouponChoices(
      [
        coupon({ isActive: false }),
        coupon({ id: 43, code: "VOLTA5B", validUntil: "2026-11-30T23:59:59" }),
        coupon({ id: 44, code: "VOLTA5C", usageLimit: 100, redeemedCount: 100 }),
      ],
      null,
      NOW,
    ).map((choice) => choice.label);

    expect(labels).toEqual([
      "VOLTA5 (R$ 5,00) · inativo",
      "VOLTA5B (R$ 5,00) · vencido",
      "VOLTA5C (R$ 5,00) · esgotado",
    ]);
  });

  it("o escolhido que saiu da campanha continua na lista, marcado", () => {
    expect(voucherCouponChoices([coupon()], 99, NOW)).toContainEqual({
      value: "99",
      label: "Cupom que não está mais nesta campanha",
    });
  });

  it("a prévia é a frase que o caixa vai falar", () => {
    expect(previewVoucherCoupon([coupon()], 42, NOW)).toEqual({
      tone: "ok",
      text: "Para usar de 01/01 a 28/02/2027 · Na próxima compra a partir de R$ 30,00",
    });
  });

  it("sem cupom escolhido, fora da lista ou de porcentagem, não há prévia", () => {
    expect(previewVoucherCoupon([coupon()], null, NOW)).toBeNull();
    expect(previewVoucherCoupon([coupon()], 99, NOW)).toBeNull();
    expect(previewVoucherCoupon([coupon({ discountType: "Percentage" })], 42, NOW)).toBeNull();
  });

  describe("cupom que o caixa vai ignorar: a prévia avisa em vez de prometer o prazo", () => {
    it("inativo", () => {
      expect(previewVoucherCoupon([coupon({ isActive: false })], 42, NOW)).toEqual({
        tone: "warning",
        text: 'O caixa vai dizer só "Na próxima compra": o VOLTA5 está inativo. Ative-o em Cupons ou escolha outro.',
      });
    });

    it("vencido, com a data", () => {
      expect(previewVoucherCoupon([coupon({ validUntil: "2026-11-30T23:59:59" })], 42, NOW)).toEqual({
        tone: "warning",
        text: 'O caixa vai dizer só "Na próxima compra": o VOLTA5 venceu em 30/11/2026. Estenda a validade em Cupons ou escolha outro.',
      });
    });

    it("esgotado", () => {
      expect(previewVoucherCoupon([coupon({ usageLimit: 100, redeemedCount: 100 })], 42, NOW)).toEqual({
        tone: "warning",
        text: 'O caixa vai dizer só "Na próxima compra": o VOLTA5 chegou ao limite de 100 usos. Aumente o limite em Cupons ou escolha outro.',
      });
      expect(previewVoucherCoupon([coupon({ usageLimit: 1, redeemedCount: 1 })], 42, NOW)?.text).toContain(
        "limite de 1 uso.",
      );
    });
  });

  describe("o que NÃO é problema (o servidor aceita igual)", () => {
    it("limite zero é ilimitado, por mais usado que seja", () => {
      expect(previewVoucherCoupon([coupon({ usageLimit: 0, redeemedCount: 500 })], 42, NOW)?.tone).toBe("ok");
    });

    it("com uso sobrando", () => {
      expect(previewVoucherCoupon([coupon({ usageLimit: 100, redeemedCount: 99 })], 42, NOW)?.tone).toBe(
        "ok",
      );
    });

    it("no último segundo da validade ainda vale", () => {
      const lastSecond = coupon({ validUntil: "2026-12-07T10:00:00" });
      expect(previewVoucherCoupon([lastSecond], 42, NOW)?.tone).toBe("ok");
    });

    it("sem fim de validade", () => {
      expect(previewVoucherCoupon([coupon({ validUntil: null })], 42, NOW)).toEqual({
        tone: "ok",
        text: "Para usar a partir de 01/01/2027 · Na próxima compra a partir de R$ 30,00",
      });
    });
  });
});
