import { describe, expect, it } from "vitest";
import type { PdvRemindersDto } from "@workspace/api-client-react";
import { planCartReminder, voucherFor, type CartReminderInput } from "../cart-reminders";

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
    expect(voucherFor(natal, 30, NOW)).toEqual({ campaignId: 7, campaignName: "NATAL2026", value: 5 });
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
      voucher: { campaignId: 7, campaignName: "NATAL2026", value: 5 },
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
