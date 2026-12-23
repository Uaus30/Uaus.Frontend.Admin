import type { ReactNode } from "react";
import { Minus, Plus, Undo2 } from "lucide-react";
import { cn } from "../lib/utils";
import { Button } from "./button";
import { ChoiceChips, type ChoiceChipOption } from "./choice-chips";
import { Label } from "./label";
import { Textarea } from "./textarea";

/**
 * Trocas e devoluções desenhadas igual no PDV e no admin (22/12/2026).
 *
 * Só desenham: valor, frase e regra vêm prontos do `@workspace/core`
 * (`describeReturnLines`, `describeSaleReturns`). Em dois lugares, um app
 * prometeria ao cliente um vale que o outro não mostra.
 */

/** Uma linha da venda, com quantas unidades voltaram. */
export interface SaleReturnLine {
  id: number;
  name: string;
  detail: string;
  /** Quantas ainda podem voltar; zero desliga a linha. */
  max: number;
  quantity: number;
  value: string;
}

export interface SaleReturnFormProps {
  lines: SaleReturnLine[];
  onQuantityChange: (id: number, quantity: number) => void;
  reasonOptions: ReadonlyArray<ChoiceChipOption<number>>;
  reason: number | null;
  onReasonChange: (reason: number) => void;
  destinationOptions: ReadonlyArray<ChoiceChipOption<number>>;
  destination: number | null;
  onDestinationChange: (destination: number) => void;
  notes: string;
  onNotesChange: (notes: string) => void;
  /** O motivo "Outro" pede a explicação. */
  notesRequired?: boolean;
  disabled?: boolean;
}

/**
 * O que o cliente trouxe, por quê e para onde vai a peça.
 *
 * Um motivo e um destino para a devolução inteira: é uma pessoa no balcão com um
 * problema. Peça com motivo diferente é outra devolução, com outro vale.
 */
export function SaleReturnForm({
  lines,
  onQuantityChange,
  reasonOptions,
  reason,
  onReasonChange,
  destinationOptions,
  destination,
  onDestinationChange,
  notes,
  onNotesChange,
  notesRequired = false,
  disabled = false,
}: SaleReturnFormProps) {
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-semibold">O que o cliente trouxe?</p>
        <ul className="space-y-1.5">
          {lines.map((line) => (
            <SaleReturnFormLine key={line.id} line={line} onChange={onQuantityChange} />
          ))}
        </ul>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold">Por quê?</p>
        <ChoiceChips
          label="Motivo da devolução"
          options={reasonOptions}
          value={reason}
          allowDeselect={false}
          onChange={(value) => value !== null && onReasonChange(value)}
        />
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold">Para onde vai a peça?</p>
        <ChoiceChips
          label="Destino da peça"
          options={destinationOptions}
          value={destination}
          allowDeselect={false}
          onChange={(value) => value !== null && onDestinationChange(value)}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="sale-return-notes">Observação{notesRequired ? "" : " (opcional)"}</Label>
        <Textarea
          id="sale-return-notes"
          value={notes}
          maxLength={500}
          rows={2}
          placeholder="Ex.: não liga, veio sem o cabo"
          onChange={(event) => onNotesChange(event.target.value)}
        />
      </div>
    </fieldset>
  );
}

function SaleReturnFormLine({
  line,
  onChange,
}: {
  line: SaleReturnLine;
  onChange: (id: number, quantity: number) => void;
}) {
  const blocked = line.max === 0;
  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-lg border border-border px-3 py-2",
        line.quantity > 0 &&
          "border-emerald-500 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-500/10",
        blocked && "opacity-60",
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-medium leading-snug">{line.name}</p>
        <p className="text-xs text-muted-foreground">
          {line.detail}
          {line.value && <span className="font-semibold text-foreground"> · vale {line.value}</span>}
        </p>
      </div>
      {!blocked && (
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9"
            aria-label={`Tirar uma unidade de ${line.name}`}
            disabled={line.quantity === 0}
            onClick={() => onChange(line.id, line.quantity - 1)}
          >
            <Minus className="h-4 w-4" />
          </Button>
          <span className="w-7 text-center font-mono text-base font-bold" aria-live="polite">
            {line.quantity}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9"
            aria-label={`Devolver mais uma unidade de ${line.name}`}
            disabled={line.quantity >= line.max}
            onClick={() => onChange(line.id, line.quantity + 1)}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      )}
    </li>
  );
}

/** O vale-troca em destaque: é o que o operador lê ou anota para o cliente. */
export function StoreCreditTicket({
  code,
  amount,
  hint,
  children,
}: {
  code: string;
  amount: string;
  hint?: string;
  /** Os botões do vale (imprimir, usar agora). */
  children?: ReactNode;
}) {
  return (
    <div className="space-y-3 rounded-xl border-2 border-dashed border-emerald-500/60 bg-emerald-500/10 p-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
        Vale-troca
      </p>
      <p className="select-all font-mono text-4xl font-bold tracking-[0.15em]">{code}</p>
      <p className="text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{amount}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {children && <div className="flex flex-wrap justify-center gap-2 pt-1">{children}</div>}
    </div>
  );
}

/** Uma devolução já escrita para a lista. */
export interface SaleReturnEntry {
  id: number;
  title: string;
  amount: string;
  items: string[];
  notes: string | null;
  creditCode: string | null;
  creditStatus: string | null;
  undone: boolean;
  canUndo: boolean;
}

/** As devoluções de uma venda, com o vale de cada uma. */
export function SaleReturnList({
  entries,
  onUndo,
  busy = false,
}: {
  entries: SaleReturnEntry[];
  /** Desfazer a devolução; sem ele o botão não aparece. */
  onUndo?: (id: number) => void;
  busy?: boolean;
}) {
  return (
    <ul className="space-y-2">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className={cn("rounded-lg border border-border p-3 text-sm", entry.undone && "opacity-60")}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs text-muted-foreground">{entry.title}</p>
            <p className={cn("shrink-0 font-semibold tabular-nums", entry.undone && "line-through")}>
              {entry.amount}
            </p>
          </div>
          {entry.items.map((item, index) => (
            <p key={index} className="break-words">
              {item}
            </p>
          ))}
          {entry.notes && <p className="break-words text-xs text-muted-foreground">{entry.notes}</p>}
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            {entry.creditCode ? (
              <p className="text-xs">
                Vale <span className="font-mono font-bold">{entry.creditCode}</span>
                {entry.creditStatus && ` · ${entry.creditStatus}`}
              </p>
            ) : (
              <span />
            )}
            {onUndo && entry.canUndo && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 gap-1 text-xs"
                disabled={busy}
                onClick={() => onUndo(entry.id)}
              >
                <Undo2 className="h-3.5 w-3.5" /> Desfazer
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
