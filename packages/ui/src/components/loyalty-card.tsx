import { useEffect, useRef } from "react";
import { Gift, Star } from "lucide-react";
import { cn } from "../lib/utils";

/**
 * O cartão fidelidade desenhado igual no PDV e no admin (07/12/2026).
 *
 * Moram aqui, e não num app, porque o extrato do PDV e o do admin têm de ser o
 * mesmo cartão: desenhados em dois lugares, um ganharia a estrela e o outro
 * ficaria com o "certo". Só desenham: quem decide casa, prêmio e texto é o
 * `@workspace/core` (`cardSlots`, `fullCardSlots`, `describeStatementEntry`), e
 * o app entrega pronto.
 */

/** Uma casa do cartão. */
export interface LoyaltyStampSlot {
  /** 1º, 2º... — o número da casa no cartão de papel. */
  number: number;
  filled: boolean;
  /** Casa de prêmio (a do meio e a última). */
  prize: boolean;
  /** O prêmio desta casa já foi trocado: o selo verde do presente. */
  redeemed?: boolean;
  /** Ganha nesta venda: a estrela com brilho do encerramento. */
  earnedNow?: boolean;
}

/** O "pulo" de cada estrela ao abrir o extrato, uma depois da outra. */
const POP: Keyframe[] = [
  { transform: "scale(0.3)", opacity: 0 },
  { transform: "scale(1.18)", opacity: 1, offset: 0.7 },
  { transform: "scale(1)", opacity: 1 },
];

function slotLabel(slot: LoyaltyStampSlot): string {
  const state = slot.earnedNow ? ": ganho agora" : slot.filled ? ": carimbado" : slot.prize ? ": prêmio" : "";
  return `${slot.number}º carimbo${state}${slot.redeemed ? ", prêmio trocado" : ""}`;
}

/**
 * As casas do cartão (pedido do dono, 01/10/2026; estrelas desde 07/12/2026):
 * carimbada é a estrela dourada; a ganha AGORA tem brilho e pulsa; vazia mostra
 * o número, e a do prêmio, o presente. Até 5 por fileira, como o cartão de papel.
 *
 * `animateIn` faz as estrelas aparecerem uma a uma ao montar (menos de 1 s com
 * dez casas): é o extrato que pede, não o balcão com fila. Quem pediu ao sistema
 * para reduzir animação não vê o pulo.
 */
export function LoyaltyStampSlots({
  slots,
  label,
  animateIn = false,
}: {
  slots: LoyaltyStampSlot[];
  /** Rótulo do trecho ("Cartão completo", "Cartão novo"), quando há mais de um. */
  label?: string;
  animateIn?: boolean;
}) {
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!animateIn || !listRef.current) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      return;
    listRef.current.querySelectorAll<HTMLElement>("[data-stamp-star]").forEach((star, index) => {
      // O jsdom dos testes e navegador antigo não têm a Web Animations API.
      if (typeof star.animate !== "function") return;
      star.animate(POP, { duration: 420, delay: index * 80, easing: "ease-out", fill: "backwards" });
    });
  }, [animateIn]);

  return (
    <div className="space-y-1.5">
      {label && (
        <p className="text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
      )}
      <ul ref={listRef} className="mx-auto flex max-w-[18rem] flex-wrap justify-center gap-2">
        {slots.map((slot) => (
          <li
            key={slot.number}
            aria-label={slotLabel(slot)}
            className={cn(
              "relative flex h-12 w-12 items-center justify-center rounded-full border-2 text-sm font-bold",
              slot.earnedNow
                ? "border-amber-400 bg-amber-400/20 shadow-[0_0_16px_4px_rgba(251,191,36,0.55)]"
                : slot.filled
                  ? "border-amber-400/70 bg-amber-400/10"
                  : "border-dashed border-border text-muted-foreground",
            )}
          >
            {slot.filled || slot.earnedNow ? (
              <Star
                aria-hidden
                data-stamp-star=""
                className={cn(
                  "fill-amber-400 text-amber-400",
                  slot.earnedNow
                    ? "h-7 w-7 drop-shadow-[0_0_6px_rgba(251,191,36,0.9)] motion-safe:animate-pulse"
                    : "h-6 w-6",
                )}
              />
            ) : slot.prize ? (
              <Gift aria-hidden className="h-5 w-5" />
            ) : (
              slot.number
            )}
            {slot.redeemed && (
              <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
                <Gift aria-hidden className="h-3 w-3" />
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Um prêmio do cartão, como selo. */
export interface LoyaltyRewardBadge {
  key: string | number;
  /** A frase do extrato ("Prêmio do 5º carimbo (R$ 5,00): trocado em 07/12/2026"). */
  text: string;
  tone: "redeemed" | "available" | "expired";
}

const REWARD_TONE: Record<LoyaltyRewardBadge["tone"], string> = {
  redeemed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  available: "bg-amber-400/15 text-amber-800 dark:text-amber-300",
  expired: "border border-border text-muted-foreground",
};

/** Os prêmios do cartão: verde se trocado, âmbar se disponível, apagado se venceu. */
export function LoyaltyRewardBadges({ rewards }: { rewards: LoyaltyRewardBadge[] }) {
  if (rewards.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {rewards.map((reward) => (
        <li
          key={reward.key}
          className={cn("flex items-center gap-1.5 rounded-full px-3 py-1 text-xs", REWARD_TONE[reward.tone])}
        >
          <Gift aria-hidden className="h-3.5 w-3.5 shrink-0" />
          {reward.text}
        </li>
      ))}
    </ul>
  );
}

/** Uma linha do histórico, já em texto (`describeStatementEntry` + a data). */
export interface LoyaltyHistoryEntry {
  badge: string;
  tone: "stamp" | "bonus" | "adjust" | "remove";
  title: string;
  detail: string | null;
  date: string;
}

const ENTRY_TONE: Record<LoyaltyHistoryEntry["tone"], string> = {
  stamp: "bg-amber-400/15 text-amber-800 dark:text-amber-300",
  bonus: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  adjust: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  remove: "bg-destructive/10 text-destructive",
};

/**
 * O histórico do cartão, do mais antigo ao mais novo — a ordem do papel
 * impresso. O selo na frente diz o que a linha fez no saldo; embaixo, o motivo,
 * a venda e quem ajustou.
 */
export function LoyaltyHistory({ entries }: { entries: LoyaltyHistoryEntry[] }) {
  return (
    <ol className="space-y-2">
      {entries.map((entry, index) => (
        <li key={index} className="grid grid-cols-[2.75rem_1fr_auto] items-start gap-x-3">
          <span
            className={cn(
              "rounded-md py-0.5 text-center text-xs font-bold tabular-nums",
              ENTRY_TONE[entry.tone],
            )}
          >
            {entry.badge}
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-medium">{entry.title}</span>
            {entry.detail && <span className="block text-xs text-muted-foreground">{entry.detail}</span>}
          </span>
          <span className="text-xs tabular-nums text-muted-foreground">{entry.date}</span>
        </li>
      ))}
    </ol>
  );
}
