import {
  COUPON_DISCOUNT_TYPE,
  LOYALTY_CARD_STATUS,
  LOYALTY_REWARD_STAGE,
  LOYALTY_REWARD_STATUS,
  LOYALTY_STAMP_KIND,
  enumCode,
  type EnumValue,
  type LoyaltyRewardDto,
  type LoyaltyStatementDto,
  type LoyaltyStatementStampDto,
} from "@workspace/api-client-react";
import type { LoyaltyStatementReceipt, StatementStampLine, StoreInfo } from "@workspace/receipt";
import { buildStatementView, describeLoyaltyReward, type StatementView } from "@workspace/core";

/** O prêmio como o extrato o conta — o mesmo texto do PDV (`describeLoyaltyReward`). */
export function rewardLine(
  reward: LoyaltyRewardDto,
  middleStamp?: number | null,
  stampsRequired?: number,
): string {
  const redeemed = enumCode(reward.status, LOYALTY_REWARD_STATUS) === LOYALTY_REWARD_STATUS.Redeemed;
  return describeLoyaltyReward(
    {
      final: enumCode(reward.stage, LOYALTY_REWARD_STAGE) === LOYALTY_REWARD_STAGE.Final,
      percentage: enumCode(reward.discountType, COUPON_DISCOUNT_TYPE) === COUPON_DISCOUNT_TYPE.Percentage,
      discountValue: reward.discountValue,
      redeemedAt: redeemed ? reward.redeemedAt : null,
      expired: reward.expired,
      redeemUntil: reward.redeemUntil,
    },
    middleStamp,
    stampsRequired,
  );
}

/** A linha do extrato como a tela e o papel a escrevem (`describeLoyaltyStamp`). */
export function toStampLine(stamp: LoyaltyStatementStampDto): StatementStampLine {
  const kind = enumCode(stamp.kind, LOYALTY_STAMP_KIND);
  return {
    position: stamp.position,
    points: stamp.points,
    occurredAt: stamp.occurredAt,
    bonus: kind === LOYALTY_STAMP_KIND.Bonus,
    adjustment: kind === LOYALTY_STAMP_KIND.Adjustment,
    reason: stamp.reason,
  };
}

/** O status do cartão, como o extrato o pinta. `None` (nunca gravado) conta como aberto. */
function cardState(status: EnumValue): "open" | "completed" | "expired" | "cancelled" {
  switch (enumCode(status, LOYALTY_CARD_STATUS)) {
    case LOYALTY_CARD_STATUS.Completed:
      return "completed";
    case LOYALTY_CARD_STATUS.Expired:
      return "expired";
    case LOYALTY_CARD_STATUS.Cancelled:
      return "cancelled";
    default:
      return "open";
  }
}

/**
 * O extrato da API pronto para a tela (07/12/2026): as casas com estrela, o que
 * falta, os prêmios em selo e o histórico. A conta mora no core
 * (`buildStatementView`), a mesma do PDV; aqui só se traduzem os enums.
 */
export function toStatementView(statement: LoyaltyStatementDto): StatementView {
  const card = statement.card;
  return buildStatementView({
    card: card
      ? {
          stamps: card.stamps,
          required: card.stampsRequired,
          middle: card.middleStamp,
          nextRewardAt: card.nextRewardAt,
          nextRewardPercentage:
            enumCode(card.nextRewardType, COUPON_DISCOUNT_TYPE) === COUPON_DISCOUNT_TYPE.Percentage,
          nextRewardValue: card.nextRewardValue,
          state: cardState(card.status),
          expiresAt: card.expiresAt,
        }
      : null,
    // A API anterior a 06/12/2026 não manda: sem trava conhecida, nenhuma casa ganha o selo.
    lockedStamps: statement.lockedStamps ?? 0,
    stamps: statement.stamps.map((stamp) => ({
      ...toStampLine(stamp),
      saleId: stamp.saleId,
      userName: stamp.userName,
    })),
    rewards: statement.rewards.map((reward) => ({
      key: reward.id,
      text: rewardLine(reward, card?.middleStamp, card?.stampsRequired),
      redeemed: enumCode(reward.status, LOYALTY_REWARD_STATUS) === LOYALTY_REWARD_STATUS.Redeemed,
      expired: reward.expired,
    })),
  });
}

/** O extrato no formato da impressora do caixa (`printLoyaltyStatement`). */
export function toStatementReceipt(
  statement: LoyaltyStatementDto,
  store: StoreInfo | undefined,
): LoyaltyStatementReceipt {
  const card = statement.card;
  return {
    customerName: statement.customerName,
    stamps: statement.stamps.map(toStampLine),
    stampsRequired: card?.stampsRequired ?? 0,
    expiresAt: card?.expiresAt,
    rewardLines: statement.rewards.map((reward) =>
      rewardLine(reward, card?.middleStamp, card?.stampsRequired),
    ),
    printedAt: new Date(),
    store,
  };
}

/**
 * O que o ajuste pode tirar, em frase, quando há carimbo preso a prêmio
 * trocado; `null` sem trava. A API anterior a 06/12/2026 não manda os campos:
 * sem eles, nada é prometido e o servidor decide.
 */
export function removalLimit(statement?: LoyaltyStatementDto): string | null {
  const locked = statement?.lockedStamps ?? 0;
  if (locked <= 0) return null;
  const removable = statement?.removableStamps ?? 0;
  return removable > 0
    ? `O prêmio do ${locked}º carimbo já foi trocado: dá para tirar até ${removable}.`
    : `O prêmio do ${locked}º carimbo já foi trocado: nenhum carimbo deste cartão pode ser tirado.`;
}
