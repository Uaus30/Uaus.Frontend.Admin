import { AlertTriangle, CheckCircle2, ExternalLink, ImageIcon, RotateCcw, SkipForward } from "lucide-react";
import { Button, Skeleton, Spinner } from "@workspace/ui";
import { daysSinceApiDate, formatApiDayMonth, formatDaysAgo } from "@workspace/core";
import { buildPublicImageUrl, type StockCountQueueBand } from "@workspace/api-client-react";
import { productDetailPathname } from "@/features/products/product-detail-route";
import { adminNewTabProps } from "@/lib/installed-app";
import type { useStockCountCard } from "../hooks/useStockCountCard";
import { DifferenceReview } from "./DifferenceReview";
import { VariationCounter } from "./VariationCounter";

type CardState = ReturnType<typeof useStockCountCard>;

interface StockCountCardProps {
  card: CardState;
  /** Por que o produto está na fila ("Estoque fantasma"). Ausente no escolhido fora da fila. */
  reason?: string;
  band?: StockCountQueueBand;
  /** Escolhido na busca, na câmera ou por link: "Pular" vira "Voltar à fila". */
  isPinned: boolean;
  onSkip: () => void;
}

/** O selo do motivo: âmbar na anomalia, neutro no resto. */
function ReasonBadge({ reason, band }: { reason?: string; band?: StockCountQueueBand }) {
  if (!reason) return null;
  const anomalia = band === "Anomaly";
  return (
    <span
      className={`inline-flex w-fit max-w-full items-start gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold leading-snug ${
        anomalia ? "bg-amber-500/15 text-amber-800 dark:text-amber-300" : "bg-muted text-muted-foreground"
      }`}
    >
      {anomalia && <AlertTriangle className="mt-px h-3 w-3 shrink-0" aria-hidden />}
      {reason}
    </span>
  );
}

/**
 * O cartão de UM produto: foto grande, nome, o motivo, um campo por variação e
 * o botão do passo. É a tela inteira no celular — a conferência é feita andando
 * pela loja, com o aparelho numa mão e o produto na outra.
 */
export function StockCountCard({ card, reason, band, isPinned, onSkip }: StockCountCardProps) {
  const { group } = card;

  if (card.loadFailed) {
    return (
      <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
        Não foi possível carregar o produto.{" "}
        <button type="button" className="font-medium underline" onClick={card.reload}>
          Tentar de novo
        </button>
      </div>
    );
  }
  if (!group) return <Skeleton className="h-[420px] w-full rounded-xl" />;

  const variacoes = card.step === "count" ? group.variations : [];
  const varias = group.variations.length > 1;

  return (
    <article
      className="overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm"
      data-testid="stock-count-card"
    >
      <div className="flex gap-3 p-4">
        {group.imageUrl ? (
          <img
            src={buildPublicImageUrl(group.imageUrl)}
            alt=""
            className="h-24 w-24 shrink-0 rounded-lg border border-border/50 bg-white object-contain sm:h-28 sm:w-28"
          />
        ) : (
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg border border-border/50 bg-muted/40 sm:h-28 sm:w-28">
            <ImageIcon className="h-8 w-8 text-muted-foreground/40" />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <ReasonBadge reason={reason} band={band} />
          <h2 className="break-words text-base font-semibold leading-snug sm:text-lg">{group.name}</h2>
          <p className="text-xs text-muted-foreground">
            {[group.departmentName, group.categoryName].filter(Boolean).join(" › ")}
          </p>
          {group.upToDate && group.lastCountedAt ? (
            <p className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
              Em dia: contado em {formatApiDayMonth(group.lastCountedAt)} (
              {formatDaysAgo(daysSinceApiDate(group.lastCountedAt))})
            </p>
          ) : (
            <a
              href={productDetailPathname(group.productGroupId)}
              {...adminNewTabProps()}
              className="inline-flex w-max items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              Abrir o cadastro <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-4 border-t border-border/60 p-4">
        {card.step === "count" ? (
          <>
            <p className="text-sm text-muted-foreground">
              {varias ? "Conte cada variação na prateleira." : "Quantas unidades tem na prateleira?"}
            </p>
            {variacoes.map((variation) => (
              <VariationCounter
                key={variation.productId}
                variation={variation}
                draft={card.drafts[variation.productId]}
                showName={varias}
                onChange={(value) => card.setCounted(variation.productId, value)}
                onStep={(delta) => card.stepCounted(variation.productId, delta)}
                disabled={card.isSaving}
              />
            ))}
          </>
        ) : (
          <>
            <p className="text-sm font-medium">Não bateu. Reconte ou diga o porquê de cada diferença.</p>
            <DifferenceReview
              counted={card.counted}
              drafts={card.drafts}
              showNames={varias}
              onReason={card.setReason}
              onOtherText={card.setOtherText}
            />
          </>
        )}
      </div>

      <div className="flex gap-2 border-t border-border/60 bg-muted/30 p-3">
        {card.step === "count" ? (
          <Button
            type="button"
            variant="outline"
            className="h-12 flex-1 gap-2"
            onClick={onSkip}
            disabled={card.isSaving}
          >
            <SkipForward className="h-4 w-4" /> {isPinned ? "Voltar à fila" : "Pular"}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="h-12 flex-1 gap-2"
            onClick={card.recount}
            disabled={card.isSaving}
          >
            <RotateCcw className="h-4 w-4" /> Recontar
          </Button>
        )}
        <Button
          type="button"
          className="h-12 flex-[2] gap-2 text-base"
          onClick={card.step === "count" ? card.check : card.register}
          disabled={card.isSaving || (card.step === "count" ? !card.canCheck : !card.canRegister)}
        >
          {card.isSaving ? <Spinner className="h-4 w-4" /> : <CheckCircle2 className="h-5 w-5" />}
          {card.step === "count" ? "Conferir" : "Registrar"}
        </Button>
      </div>
    </article>
  );
}
