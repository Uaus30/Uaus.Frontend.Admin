import { describe, expect, it } from "vitest";
import { COUPON_DISCOUNT_TYPE, type PdvRemindersDto } from "@workspace/api-client-react";
import { describeLoyaltyOffer } from "../loyalty-offer";

/** O `formatCurrency` separa "R$" do valor com espaço não separável. */
const plain = (text: string) => text.replace(/\u00a0/g, " ");

const program: PdvRemindersDto = {
  loyaltyActive: true,
  stampMinimum: 10,
  stampsPerCard: 10,
  firstRewardAt: 5,
  // Como a API manda: o nome do enum.
  firstRewardType: "Amount",
  firstRewardValue: 5,
};

describe("describeLoyaltyOffer", () => {
  it("o cartão de fábrica: cinco casas, a 1ª brilhando (esta compra) e o presente no 5º", () => {
    const card = describeLoyaltyOffer(program)!;

    expect(plain(card.prizeText)).toBe("Com 5 carimbos, ganha R$ 5,00 de desconto");
    expect(card.slots.map((slot) => slot.number)).toEqual([1, 2, 3, 4, 5]);
    expect(card.slots.filter((slot) => slot.earnedNow).map((slot) => slot.number)).toEqual([1]);
    expect(card.slots.filter((slot) => slot.prize).map((slot) => slot.number)).toEqual([5]);
    expect(card.slots.some((slot) => slot.filled)).toBe(false);
  });

  it("prêmio em porcentagem, e o primeiro prêmio no fim do cartão (sem o do meio)", () => {
    const card = describeLoyaltyOffer({
      ...program,
      stampsPerCard: 8,
      firstRewardAt: 8,
      firstRewardType: "Percentage",
      firstRewardValue: 10,
    })!;

    expect(plain(card.prizeText)).toBe("Com 8 carimbos, ganha 10% de desconto");
    expect(card.slots).toHaveLength(8);
  });

  it("prêmio já no 1º carimbo: singular, e a casa única é a desta compra", () => {
    const card = describeLoyaltyOffer({ ...program, firstRewardAt: 1 })!;

    expect(plain(card.prizeText)).toBe("Com 1 carimbo, ganha R$ 5,00 de desconto");
    expect(card.slots).toEqual([{ number: 1, filled: false, prize: true, earnedNow: true }]);
  });

  it("o tipo também vale como número", () => {
    const card = describeLoyaltyOffer({
      ...program,
      firstRewardType: COUPON_DISCOUNT_TYPE.Percentage,
      firstRewardValue: 10,
    })!;

    expect(plain(card.prizeText)).toBe("Com 5 carimbos, ganha 10% de desconto");
  });

  it("cartão longo demais para desenhar: fica só a frase", () => {
    const card = describeLoyaltyOffer({ ...program, stampsPerCard: 30, firstRewardAt: 30 })!;

    expect(card.slots).toEqual([]);
    expect(plain(card.prizeText)).toBe("Com 30 carimbos, ganha R$ 5,00 de desconto");
  });

  it("sem o cartão nos lembretes (cópia antiga do aparelho, API anterior) ou com dado sem sentido: nulo", () => {
    expect(describeLoyaltyOffer(null)).toBeNull();
    expect(describeLoyaltyOffer({ loyaltyActive: true, stampMinimum: 10 })).toBeNull();
    expect(describeLoyaltyOffer({ ...program, firstRewardAt: 11 })).toBeNull();
    expect(describeLoyaltyOffer({ ...program, firstRewardAt: 0 })).toBeNull();
    expect(describeLoyaltyOffer({ ...program, firstRewardValue: 0 })).toBeNull();
    expect(describeLoyaltyOffer({ ...program, firstRewardType: "None" })).toBeNull();
    expect(describeLoyaltyOffer({ ...program, firstRewardType: undefined })).toBeNull();
  });
});
