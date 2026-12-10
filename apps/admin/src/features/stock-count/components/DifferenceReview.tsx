import { ArrowDown, ArrowUp, CheckCircle2 } from "lucide-react";
import { ChoiceChips, Input } from "@workspace/ui";
import { formatQuantity } from "@workspace/core";
import { REASON_LABELS, SHORTAGE_REASONS, SURPLUS_REASONS } from "../lib/count-draft";
import type { CountReason, CountedVariation, VariationDraft } from "../types";

interface DifferenceReviewProps {
  counted: CountedVariation[];
  drafts: Record<number, VariationDraft>;
  /** Produto com mais de uma variação: o nome da grade aparece em cada linha. */
  showNames: boolean;
  onReason: (productId: number, reason: CountReason | null) => void;
  onOtherText: (productId: number, value: string) => void;
}

/**
 * Depois do "Conferir", quando algo não bateu: o sistema ao lado do contado e
 * o porquê de cada diferença, em pastilhas. O texto da pastilha vai gravado no
 * documento — é ele que explica, meses depois, por que o estoque andou.
 *
 * Cores do vocabulário (`Uaus.Docs/dominio/convencoes-de-interface.md`): verde
 * confere, âmbar falta. A sobra usa a cor primária — "entrou mercadoria" não é o
 * mesmo "positivo" do verde.
 */
export function DifferenceReview({
  counted,
  drafts,
  showNames,
  onReason,
  onOtherText,
}: DifferenceReviewProps) {
  return (
    <ul className="flex flex-col gap-3">
      {counted.map(({ variation, counted: contado, difference }) => {
        const draft = drafts[variation.productId];
        const falta = difference < 0;
        const confere = difference === 0;
        const opcoes = (falta ? SHORTAGE_REASONS : SURPLUS_REASONS).map((value) => ({
          value,
          label: REASON_LABELS[value],
        }));

        return (
          <li
            key={variation.productId}
            className={`rounded-lg border px-3 py-2.5 ${
              confere
                ? "border-emerald-500/40 bg-emerald-500/5"
                : falta
                  ? "border-amber-500/50 bg-amber-500/10"
                  : "border-primary/40 bg-primary/5"
            }`}
          >
            {showNames && <p className="text-sm font-medium">{variation.name}</p>}
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span>
                Sistema <strong>{formatQuantity(variation.stock)}</strong>
              </span>
              <span>
                Contado <strong>{formatQuantity(contado)}</strong>
              </span>
              {confere ? (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" aria-hidden /> confere
                </span>
              ) : falta ? (
                <span className="inline-flex items-center gap-1 font-medium text-amber-800 dark:text-amber-300">
                  <ArrowDown className="h-4 w-4" aria-hidden /> falta {formatQuantity(-difference)} · vira
                  baixa
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-medium text-primary">
                  <ArrowUp className="h-4 w-4" aria-hidden /> sobra {formatQuantity(difference)} · vira
                  entrada
                </span>
              )}
            </p>

            {!confere && (
              <div className="mt-2 flex flex-col gap-2">
                <ChoiceChips<CountReason>
                  label={`Por que ${falta ? "faltou" : "sobrou"}${showNames ? ` em ${variation.name}` : ""}`}
                  options={opcoes}
                  value={draft?.reason ?? null}
                  onChange={(value) => onReason(variation.productId, value)}
                  className="gap-2 [&>button]:h-10 [&>button]:px-3 [&>button]:text-sm"
                />
                {draft?.reason === "other" && (
                  <Input
                    value={draft.otherText}
                    onChange={(event) => onOtherText(variation.productId, event.target.value)}
                    placeholder="Explique em poucas palavras"
                    maxLength={300}
                    className="h-11"
                    aria-label="O motivo, em texto"
                    autoFocus
                  />
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
