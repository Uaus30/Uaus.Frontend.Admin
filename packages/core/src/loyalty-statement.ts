/**
 * O extrato do cartão fidelidade montado para a tela (07/12/2026).
 *
 * O PDV e o admin desenham o mesmo extrato (`LoyaltyStampSlots`,
 * `LoyaltyRewardBadges` e `LoyaltyHistory`, do `@workspace/ui`). A conta de
 * casa, prêmio e linha fica aqui, uma vez só: cada app só traduz o DTO (os
 * enums do servidor) para esta entrada. Montada em dois apps, a regra de "qual
 * casa tem o prêmio trocado" já teria duas versões.
 */

import { formatShortDate, toLocalTimestamp } from "./format";
import {
  describeStatementEntry,
  formatLoyaltyPrize,
  fullCardSlots,
  stampsToNextReward,
  type StatementEntryLine,
  type StatementEntryTone,
} from "./loyalty";

export interface StatementViewInput {
  /**
   * O cartão do extrato: o aberto ou, sem ele, o último que o cliente teve (a API
   * manda o completo, o vencido e o cancelado para a história não sumir). Nulo
   * para quem nunca teve cartão.
   */
  card: {
    stamps: number;
    required: number;
    middle?: number | null;
    nextRewardAt: number;
    nextRewardPercentage: boolean;
    nextRewardValue: number;
    /** O status gravado. Aberto com a validade passada também é vencido. */
    state: "open" | "completed" | "expired" | "cancelled";
    /** Validade, `"yyyy-MM-ddTHH:mm:ss"` sem fuso (hora da loja). */
    expiresAt: string;
  } | null;
  /**
   * O carimbo do prêmio já trocado no cartão aberto (`lockedStamps` da API); zero
   * quando não há. É ele, e não a lista de prêmios, que diz qual casa ganha o
   * selo verde: a lista pode trazer o prêmio de um cartão anterior.
   */
  lockedStamps: number;
  stamps: (StatementEntryLine & { occurredAt: string })[];
  rewards: { key: number; text: string; redeemed: boolean; expired: boolean }[];
  /** Agora, no mesmo formato da validade. Só o teste passa; a tela usa o relógio. */
  now?: string;
}

export interface StatementView {
  slots: { number: number; filled: boolean; prize: boolean; redeemed: boolean }[];
  /** "Faltam 5 para o prêmio de R$ 10,00"; nulo sem cartão aberto e válido. */
  progress: string | null;
  /** Por que o cartão não corre mais ("Venceu em 30/11/2026"); nulo no aberto e válido. */
  cardNote: string | null;
  rewards: { key: number; text: string; tone: "redeemed" | "available" | "expired" }[];
  entries: { badge: string; tone: StatementEntryTone; title: string; detail: string | null; date: string }[];
}

/**
 * Por que o cartão do extrato não corre mais, ou nulo se ele está aberto e
 * válido. Sem isto, o extrato do cartão vencido diria "Faltam 2 para o prêmio"
 * — e o carimbo seguinte cai num cartão novo, sem o prêmio prometido (achado da
 * revisão de 07/12/2026: o aberto vencido só fecha no próximo carimbo).
 */
function closedCardNote(card: NonNullable<StatementViewInput["card"]>, now: string): string | null {
  if (card.state === "completed") return "Cartão completo";
  if (card.state === "cancelled") return "Cartão cancelado";
  // A comparação é de texto: "yyyy-MM-ddTHH:mm:ss" ordena como data, sem fuso no meio.
  if (card.state === "expired" || card.expiresAt < now) return `Venceu em ${formatShortDate(card.expiresAt)}`;
  return null;
}

export function buildStatementView(input: StatementViewInput): StatementView {
  const { card } = input;
  const cardNote = card ? closedCardNote(card, input.now ?? toLocalTimestamp()) : null;
  const slots = card
    ? fullCardSlots(card.stamps, card.required, card.middle).map((slot) => ({
        ...slot,
        redeemed: slot.prize && input.lockedStamps > 0 && slot.number === input.lockedStamps,
      }))
    : [];
  const missing = card ? stampsToNextReward(card.stamps, card.nextRewardAt) : 0;

  return {
    slots,
    cardNote,
    progress:
      card && cardNote === null && missing > 0
        ? `Faltam ${missing} para o prêmio de ${formatLoyaltyPrize(card.nextRewardPercentage, card.nextRewardValue)}`
        : null,
    rewards: input.rewards.map((reward) => ({
      key: reward.key,
      text: reward.text,
      tone: reward.redeemed ? "redeemed" : reward.expired ? "expired" : "available",
    })),
    entries: input.stamps.map((line) => ({
      ...describeStatementEntry(line),
      date: formatShortDate(line.occurredAt),
    })),
  };
}
