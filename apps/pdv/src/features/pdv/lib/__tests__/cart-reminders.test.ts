import { describe, expect, it } from "vitest";
import type { PdvRemindersDto } from "@workspace/api-client-react";
import {
  describeVoucherUse,
  planCartReminder,
  voucherFor,
  voucherReminderText,
  type CartReminderInput,
  type SaleVoucher,
} from "../cart-reminders";

const NOW = "2026-12-10T15:00:00";

const natal: PdvRemindersDto = {
  loyaltyActive: true,
  stampMinimum: 10,
  voucher: {
    campaignId: 7,
    campaignName: "NATAL2026",
    value: 5,
    minimumPurchase: 30,
    endsAt: "2026-12-31T23:59:59",
  },
};

const input = (overrides: Partial<CartReminderInput> = {}): CartReminderInput => ({
  reminders: natal,
  hasItems: true,
  editing: false,
  customerIdentified: false,
  stampBase: 45.9,
  total: 45.9,
  now: NOW,
  ...overrides,
});

describe("voucherFor", () => {
  it("compra a partir do mínimo ganha o vale da campanha", () => {
    expect(voucherFor(natal, 30, NOW)).toEqual({
      campaignId: 7,
      campaignName: "NATAL2026",
      value: 5,
      redeemFrom: null,
      redeemUntil: null,
      redeemMinimum: null,
    });
  });

  it("um centavo abaixo do mínimo não lembra — é lembrete, o operador entrega se quiser", () => {
    expect(voucherFor(natal, 29.99, NOW)).toBeNull();
  });

  it("sem mínimo (zero), qualquer compra ganha; compra zerada, não", () => {
    const anyPurchase = { ...natal, voucher: { ...natal.voucher!, minimumPurchase: 0 } };
    expect(voucherFor(anyPurchase, 0.5, NOW)).not.toBeNull();
    expect(voucherFor(anyPurchase, 0, NOW)).toBeNull();
  });

  it("campanha encerrada, lida do aparelho sem internet, não lembra mais", () => {
    expect(voucherFor(natal, 50, "2027-01-02T09:00:00")).toBeNull();
    // Até o último segundo do dia 31 ainda vale.
    expect(voucherFor(natal, 50, "2026-12-31T23:59:59")).not.toBeNull();
  });

  it("campanha sem fim vale sempre; a API omite o `endsAt` nulo", () => {
    const withoutEnd = { campaignId: 7, campaignName: "Sempre", value: 5, minimumPurchase: 30 };
    expect(voucherFor({ ...natal, voucher: withoutEnd }, 50, "2030-01-01T00:00:00")).not.toBeNull();
  });

  it("sem campanha com vale, ou sem lembretes ainda, nada", () => {
    expect(voucherFor({ loyaltyActive: true, stampMinimum: 10 }, 50, NOW)).toBeNull();
    expect(voucherFor(null, 50, NOW)).toBeNull();
  });
});

describe("planCartReminder", () => {
  it("compra acima dos dois mínimos, sem cliente: o cartão com o vale", () => {
    expect(planCartReminder(input())).toEqual({
      offerCard: true,
      voucher: expect.objectContaining({ campaignId: 7, campaignName: "NATAL2026", value: 5 }),
      stage: "card+voucher",
    });
  });

  it("acima do carimbo e abaixo do vale: só o cartão", () => {
    expect(planCartReminder(input({ stampBase: 15, total: 15 }))?.stage).toBe("card");
  });

  it("abaixo do mínimo do carimbo: nada", () => {
    expect(planCartReminder(input({ stampBase: 9.99, total: 9.99 }))).toBeNull();
  });

  it("cliente identificado: o cartão sai, o vale fica — ele não pede cadastro", () => {
    expect(planCartReminder(input({ customerIdentified: true }))).toEqual({
      offerCard: false,
      voucher: expect.objectContaining({ value: 5 }),
      stage: "voucher",
    });
  });

  it("o carimbo conta a compra antes do prêmio; o vale, o que o cliente pagou", () => {
    // R$ 32 de compra, R$ 5 do prêmio do cartão: carimba, mas o pago (R$ 27) não chega ao vale.
    expect(planCartReminder(input({ stampBase: 32, total: 27 }))?.stage).toBe("card");
  });

  it("programa desligado: só o vale", () => {
    expect(planCartReminder(input({ reminders: { ...natal, loyaltyActive: false } }))?.stage).toBe("voucher");
  });

  it("carrinho vazio, reedição ou lembretes ainda não lidos: nada", () => {
    expect(planCartReminder(input({ hasItems: false }))).toBeNull();
    expect(planCartReminder(input({ editing: true }))).toBeNull();
    expect(planCartReminder(input({ reminders: null }))).toBeNull();
  });
});

describe("o vale traz o prazo e o mínimo do cupom que o resgata (07/12/2026)", () => {
  const withCoupon: PdvRemindersDto = {
    ...natal,
    voucher: {
      ...natal.voucher!,
      redeemFrom: "2027-01-01T00:00:00",
      redeemUntil: "2027-02-28T23:59:59",
      redeemMinimumPurchase: 30,
    },
  };

  it("voucherFor repassa o prazo e o mínimo de uso", () => {
    expect(voucherFor(withCoupon, 30, NOW)).toMatchObject({
      redeemFrom: "2027-01-01T00:00:00",
      redeemUntil: "2027-02-28T23:59:59",
      redeemMinimum: 30,
    });
  });
});

describe("describeVoucherUse", () => {
  // As variações da frase (ano repetido, sem fim, sem mínimo, fuso) são testadas
  // no core (`voucher.test.ts`); aqui, só que o vale da venda chega lá inteiro.
  const voucher = (overrides: Partial<SaleVoucher> = {}): SaleVoucher => ({
    campaignId: 7,
    campaignName: "NATAL2026",
    value: 5,
    redeemFrom: "2027-01-01T00:00:00",
    redeemUntil: "2027-02-28T23:59:59",
    redeemMinimum: 30,
    ...overrides,
  });

  it("o Natal de 2026: de janeiro a fevereiro, em compras a partir de R$ 30", () => {
    expect(describeVoucherUse(voucher())).toEqual({
      period: "Para usar de 01/01 a 28/02/2027",
      condition: "Na próxima compra a partir de R$\u00a030,00",
    });
  });

  it("sem cupom ligado à campanha: não promete prazo nem valor", () => {
    expect(describeVoucherUse(voucher({ redeemFrom: null, redeemUntil: null, redeemMinimum: null }))).toEqual(
      { period: null, condition: "Na próxima compra" },
    );
  });
});

describe("voucherReminderText (a frase do balcão, 09/12/2026)", () => {
  const voucher = (redeemFrom: string | null): SaleVoucher => ({
    campaignId: 7,
    campaignName: "NATAL2026",
    value: 5,
    redeemFrom,
    redeemUntil: null,
    redeemMinimum: null,
  });

  it("o vale do Natal, que começa a valer em janeiro: o desconto é para 2027", () => {
    expect(voucherReminderText(voucher("2027-01-01T00:00:00"), NOW)).toBe(
      "Esta compra dá R$ 5,00 de desconto para 2027",
    );
  });

  it("cupom que começa no mesmo ano: não diz o ano", () => {
    expect(voucherReminderText(voucher("2027-03-01T00:00:00"), "2027-02-10T10:00:00")).toBe(
      "Esta compra dá R$ 5,00 de desconto para a próxima compra",
    );
  });

  it("sem cupom ligado à campanha: para a próxima compra", () => {
    expect(voucherReminderText(voucher(null), NOW)).toBe(
      "Esta compra dá R$ 5,00 de desconto para a próxima compra",
    );
  });
});
