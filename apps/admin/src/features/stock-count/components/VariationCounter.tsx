import { CheckCircle2, Minus, Plus } from "lucide-react";
import { Input } from "@workspace/ui";
import { formatApiDayMonth } from "@workspace/core";
import type { StockCountVariationDto, VariationDraft } from "../types";

interface VariationCounterProps {
  variation: StockCountVariationDto;
  draft: VariationDraft | undefined;
  /** Produto com mais de uma variação: o nome da grade aparece. */
  showName: boolean;
  onChange: (value: string) => void;
  onStep: (delta: number) => void;
  disabled?: boolean;
}

/**
 * O campo de UMA variação, feito para o polegar: botões de 48px dos dois lados
 * e o teclado numérico do celular no meio.
 *
 * **Às cegas**: o saldo do sistema não aparece aqui. A pessoa conta a prateleira,
 * e o cartão só compara no "Conferir" (ver `useStockCountCard`).
 */
export function VariationCounter({
  variation,
  draft,
  showName,
  onChange,
  onStep,
  disabled,
}: VariationCounterProps) {
  const semSaldo = variation.stock <= 0;
  const id = `count-${variation.productId}`;

  return (
    <div className="flex flex-col gap-1.5">
      {(showName || variation.barcode) && (
        <label htmlFor={id} className="flex flex-wrap items-baseline gap-x-2 text-sm">
          {showName && <span className="font-medium">{variation.name}</span>}
          {variation.barcode && <span className="text-xs text-muted-foreground">{variation.barcode}</span>}
          {variation.upToDate && variation.lastCountedAt && !semSaldo && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" aria-hidden /> contada em{" "}
              {formatApiDayMonth(variation.lastCountedAt)}
            </span>
          )}
          {semSaldo && <span className="text-xs text-muted-foreground">sem saldo — conte só se achar</span>}
        </label>
      )}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onStep(-1)}
          disabled={disabled}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-input bg-background text-foreground active:bg-muted disabled:opacity-50"
          aria-label={`Menos um em ${variation.name}`}
        >
          <Minus className="h-5 w-5" />
        </button>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          value={draft?.counted ?? ""}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Contei"
          disabled={disabled}
          aria-label={showName ? undefined : `Quantidade contada de ${variation.name}`}
          className="h-12 flex-1 text-center text-xl font-semibold"
        />
        <button
          type="button"
          onClick={() => onStep(1)}
          disabled={disabled}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-input bg-background text-foreground active:bg-muted disabled:opacity-50"
          aria-label={`Mais um em ${variation.name}`}
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
