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
import { buildStatementView, describeLoyaltyReward, type StatementView } from "@workspace/core";
import type { StatementStampLine } from "@workspace/receipt";

/** "Prêmio do 5º carimbo (R$ 5,00): trocado em 21/12/2026" — o prêmio como o extrato o conta. */
export function describeReward(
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
 * (`buildStatementView`), a mesma do admin; aqui só se traduzem os enums.
 */
export function toStatementView(data: LoyaltyStatementDto): StatementView {
  const card = data.card;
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
    lockedStamps: data.lockedStamps ?? 0,
    stamps: data.stamps.map((stamp) => ({
      ...toStampLine(stamp),
      saleId: stamp.saleId,
      userName: stamp.userName,
    })),
    rewards: data.rewards.map((reward) => ({
      key: reward.id,
      text: describeReward(reward, card?.middleStamp, card?.stampsRequired),
      redeemed: enumCode(reward.status, LOYALTY_REWARD_STATUS) === LOYALTY_REWARD_STATUS.Redeemed,
      expired: reward.expired,
    })),
  });
}
