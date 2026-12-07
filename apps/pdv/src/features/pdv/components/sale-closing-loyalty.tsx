import { useState } from "react";
import { Check, Stamp } from "lucide-react";
import type { LoyaltySaleOutcomeDto } from "@workspace/api-client-react";
import { formatShortDate, ordinal, stampsToNextReward } from "@workspace/core";
import { Button, LoyaltyStampSlots, cn } from "@workspace/ui";
import { describeLoyaltyPrize } from "../hooks/use-loyalty";
import { describeLoyaltyResult } from "../lib/loyalty-result";
import { paperCardQuestion } from "../lib/sale-closing";

/**
 * A frase da compra que completa o cartão: o último carimbo dele e o extra do
 * novo. Sem extra configurado (o admin aceita zero), é um carimbo só.
 */
const completedLine = (earned: number, closedAt: number) => {
  const extra = earned - 1;
  const last = `o ${ordinal(closedAt)}, que completou o cartão`;
  if (extra <= 0) return `Esta compra ganhou 1 carimbo: ${last}.`;
  return `Esta compra ganhou ${earned} carimbos: ${last}, e ${extra === 1 ? "o 1º do cartão novo (extra)" : `${extra} no cartão novo (extra)`}.`;
};

/**
 * O cartão digital na tela de encerramento (01/10/2026, levado para cá em
 * 06/12/2026): as casas do trecho atual em estrelas (07/12/2026, as mesmas do
 * extrato), com a ganha agora brilhando, o que falta para o próximo prêmio, o
 * prêmio liberado e a pergunta sobre o cartão de papel.
 *
 * A pergunta não grava nada: é lembrete. O "Carimbei" só fica verde, para o
 * operador ver que fez — o papel é espelho do digital, e o digital já está certo.
 */
export function SaleClosingLoyalty({ outcome }: { outcome: LoyaltySaleOutcomeDto }) {
  const [paperDone, setPaperDone] = useState(false);
  const card = outcome.card;
  const { rows, earnedCount } = describeLoyaltyResult(outcome);
  const toNext = card ? stampsToNextReward(card.stamps, card.nextRewardAt) : 0;
  const question = paperCardQuestion(outcome);

  return (
    <section aria-label="Cartão fidelidade" className="space-y-3 rounded-xl border border-border p-3">
      <p className="flex items-center justify-center gap-2 text-sm font-semibold">
        <Stamp className="h-4 w-4 text-primary" aria-hidden /> Cartão fidelidade
        {card && (
          <span className="font-normal text-muted-foreground">
            · válido até {formatShortDate(card.expiresAt)}
          </span>
        )}
      </p>

      {rows.map((row) => (
        <LoyaltyStampSlots
          key={row.label ?? "cartao"}
          slots={row.slots.map((slot) => ({ ...slot, earnedNow: row.earnedNow.has(slot.number) }))}
          label={row.label}
        />
      ))}

      <div className="space-y-2 text-sm">
        {outcome.stamped ? (
          <p>
            {outcome.cardCompleted
              ? completedLine(earnedCount, outcome.stampNumber ?? card?.stampsRequired ?? 0)
              : "Esta compra ganhou 1 carimbo."}
            {card &&
              toNext > 0 &&
              ` ${card.stamps} de ${card.stampsRequired} · faltam ${toNext} para o próximo prêmio de ${describeLoyaltyPrize(card.nextRewardType, card.nextRewardValue)}.`}
          </p>
        ) : (
          <p className="text-muted-foreground">Esta compra não ganhou carimbo: {outcome.reason}</p>
        )}

        {outcome.unlockedRewards.map((reward) => (
          <p
            key={reward.id}
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-semibold"
          >
            Prêmio de {describeLoyaltyPrize(reward.discountType, reward.discountValue)} liberado: entra
            sozinho na próxima compra, até {formatShortDate(reward.redeemUntil)}.
          </p>
        ))}

        {question && (
          <div
            className={cn(
              "flex items-center justify-between gap-3 rounded-lg border px-3 py-2 font-semibold",
              paperDone ? "border-emerald-500/50 bg-emerald-500/10" : "border-amber-500/50 bg-amber-400/15",
            )}
          >
            <span>{question}</span>
            <Button
              type="button"
              size="sm"
              variant={paperDone ? "default" : "outline"}
              aria-pressed={paperDone}
              className={cn(
                "shrink-0 gap-1.5",
                paperDone && "bg-emerald-600 text-white hover:bg-emerald-700",
              )}
              onClick={() => setPaperDone((done) => !done)}
            >
              <Check className="h-4 w-4" aria-hidden />{" "}
              {paperDone ? "Feito" : outcome.cardCompleted ? "Entreguei" : "Carimbei"}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
