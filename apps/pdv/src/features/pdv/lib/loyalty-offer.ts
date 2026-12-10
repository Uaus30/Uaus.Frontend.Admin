import { COUPON_DISCOUNT_TYPE, enumCode, type PdvRemindersDto } from "@workspace/api-client-react";
import { formatLoyaltyPrize } from "@workspace/core";
import type { LoyaltyStampSlot } from "@workspace/ui";

/**
 * Até quantas casas a pergunta desenha. O cartão de fábrica tem o prêmio no 5º;
 * um programa sem prêmio do meio e com 30 carimbos daria seis fileiras de
 * estrelas, e a pergunta é para ser respondida de relance, com a fila andando.
 * Acima disso fica só a frase.
 */
const MAX_DRAWN_SLOTS = 10;

/** O cartão que a pergunta do FINALIZAR mostra ao cliente. */
export interface LoyaltyOfferCard {
  /** As casas até o primeiro prêmio; a 1ª brilha (é esta compra). Vazio quando não cabe. */
  slots: LoyaltyStampSlot[];
  /** "Com 5 carimbos, ganha R$ 5,00 de desconto". */
  prizeText: string;
}

/**
 * O cartão novo como a pergunta "Quer participar do cartão fidelidade?" o
 * desenha (pedido do dono, 10/12/2026): da 1ª casa — esta compra, que já ganha
 * o carimbo — até a do primeiro prêmio, com o presente, e a frase do prêmio.
 *
 * O prêmio é o da configuração de agora, que vem com os lembretes
 * (`GET /Pdv/reminders`): escrito à mão na tela, mudaria no admin e o caixa
 * continuaria prometendo o antigo.
 *
 * @returns Nulo sem o cartão nos lembretes — a cópia guardada antes de
 *   10/12/2026, ou a API anterior. A pergunta aparece do mesmo jeito, sem ele.
 */
export function describeLoyaltyOffer(reminders: PdvRemindersDto | null): LoyaltyOfferCard | null {
  const { stampsPerCard, firstRewardAt, firstRewardType, firstRewardValue } = reminders ?? {};
  if (!stampsPerCard || !firstRewardAt || firstRewardValue === undefined) return null;
  if (firstRewardAt < 1 || firstRewardAt > stampsPerCard || !(firstRewardValue > 0)) return null;
  // A API manda o nome do enum ("Amount", "Percentage"), como em todo o sistema.
  const type = enumCode(firstRewardType, COUPON_DISCOUNT_TYPE);
  if (type !== COUPON_DISCOUNT_TYPE.Percentage && type !== COUPON_DISCOUNT_TYPE.Amount) return null;

  const prize = formatLoyaltyPrize(type === COUPON_DISCOUNT_TYPE.Percentage, firstRewardValue);
  const stamps = firstRewardAt === 1 ? "1 carimbo" : `${firstRewardAt} carimbos`;

  const slots: LoyaltyStampSlot[] = [];
  if (firstRewardAt <= MAX_DRAWN_SLOTS) {
    for (let number = 1; number <= firstRewardAt; number++) {
      slots.push({ number, filled: false, prize: number === firstRewardAt, earnedNow: number === 1 });
    }
  }

  return { slots, prizeText: `Com ${stamps}, ganha ${prize} de desconto` };
}
