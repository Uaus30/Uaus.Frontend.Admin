import { useState } from "react";
import { Calculator, ChevronDown } from "lucide-react";
import {
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Input,
  Label,
  Textarea,
  cn,
} from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import { BALANCE_NOTES_MAX_LENGTH, type CashCheck } from "../closing-balance";

interface OptionalCashCheckProps {
  countedText: string;
  onCountedChange: (text: string) => void;
  balanceNotes: string;
  onBalanceNotesChange: (text: string) => void;
  check: CashCheck;
}

/**
 * OptionalCashCheck
 *
 * A conferência de caixa do fechamento, recolhida: não é pendência nem esperada
 * (pedido do dono, 26/12/2026). Quem abre digita um número só — o dinheiro que
 * ficou na loja depois de separar a parte dos sócios — e, se ele diferir do
 * calculado em mais de R$ 1,00, explica. Recolher de novo descarta a contagem:
 * valor escondido não pode entrar no documento.
 */
export function OptionalCashCheck({
  countedText,
  onCountedChange,
  balanceNotes,
  onBalanceNotesChange,
  check,
}: OptionalCashCheckProps) {
  const [open, setOpen] = useState(false);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) return;
    onCountedChange("");
    onBalanceNotesChange("");
  }

  return (
    <Collapsible open={open} onOpenChange={handleOpenChange} className="rounded-lg border">
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="h-auto w-full justify-between gap-2 whitespace-normal px-3 py-2.5 text-left"
        >
          <span className="flex items-center gap-2 text-sm font-medium">
            <Calculator className="h-4 w-4 shrink-0 text-muted-foreground" />
            Conferir o caixa <span className="font-normal text-muted-foreground">(opcional)</span>
          </span>
          <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", open && "rotate-180")} />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 border-t p-3">
        <div className="space-y-1.5">
          <Label htmlFor="closing-counted">Dinheiro que ficou na loja (R$)</Label>
          <Input
            id="closing-counted"
            inputMode="decimal"
            placeholder="Em branco: vale o calculado"
            value={countedText}
            onChange={(event) => onCountedChange(event.target.value)}
            className="sm:w-64"
          />
          <p className="text-xs text-muted-foreground">
            Some gaveta, banco e cartão a receber, já sem a parte dos sócios.
          </p>
        </div>

        {check.difference !== null && (
          <p
            data-testid="cash-difference"
            className={cn(
              "flex justify-between gap-3 text-sm",
              check.difference === 0 ? "text-muted-foreground" : "text-amber-600 dark:text-amber-400",
            )}
          >
            <span>Diferença para o calculado</span>
            <span className="font-semibold tabular-nums">{formatCurrency(check.difference)}</span>
          </p>
        )}

        {check.notesRequired && (
          <div className="space-y-1.5">
            <Label htmlFor="closing-balance-notes">Explique a diferença *</Label>
            <Textarea
              id="closing-balance-notes"
              value={balanceNotes}
              onChange={(event) => onBalanceNotesChange(event.target.value)}
              placeholder="Despesa que não foi lançada, venda no cartão que ainda não caiu..."
              maxLength={BALANCE_NOTES_MAX_LENGTH}
              rows={2}
            />
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
