import { AlertTriangle, HandCoins } from "lucide-react";
import { Label, Textarea } from "@workspace/ui";
import { nextMonthName } from "../closing-statement";
import type { CashCheck } from "../closing-balance";
import { ClosingHighlights } from "./ClosingHighlights";
import { ClosingResultBlock } from "./ClosingResultBlock";
import { FixedCostItemsTable } from "./FixedCostItemsTable";
import { OptionalCashCheck } from "./OptionalCashCheck";
import { StoreBalanceBlock } from "./StoreBalanceBlock";
import { VariableCostsTable, type CostEntry } from "./VariableCostsTable";
import type { FinancialClosingPreviewDto } from "../types";

interface ReviewStepProps {
  preview: FinancialClosingPreviewDto;
  isRecalculating: boolean;
  /** Lança na Carteira um custo que faltou no mês e refaz a prévia. */
  costEntry: CostEntry;
  countedText: string;
  onCountedChange: (text: string) => void;
  balanceNotes: string;
  onBalanceNotesChange: (text: string) => void;
  cashCheck: CashCheck;
  notes: string;
  onNotesChange: (text: string) => void;
}

/**
 * Passo 2 do novo fechamento: conferir e fechar (26/12/2026).
 *
 * Primeiro as três respostas (lucro, parte de cada sócio, o que fica na loja);
 * abaixo, a conta de cada uma. Não há campo obrigatório: os custos vêm da
 * Carteira, a distribuição é sempre do lucro inteiro e o saldo é calculado. O que
 * dá para digitar é para quem quiser — custo esquecido, contagem e observação.
 */
export function ReviewStep(props: ReviewStepProps) {
  const { preview } = props;

  return (
    <div className="space-y-4">
      {preview.warnings.length > 0 && (
        <div className="space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
          {preview.warnings.map((warning) => (
            <p key={warning} className="flex items-start gap-2 text-sm text-amber-600 dark:text-amber-400">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{warning}</span>
            </p>
          ))}
        </div>
      )}

      <ClosingHighlights closing={preview} />

      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <HandCoins className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>
          Algum sócio vai reinvestir? Feche normalmente e lance o valor em Aportes: ele entra no Capital de
          Giro de {nextMonthName(preview.periodEnd)}.
        </span>
      </p>

      <ClosingResultBlock closing={preview} writeOffsByReason={preview.writeOffsByReason} />

      <VariableCostsTable
        items={preview.variableCosts}
        total={preview.variableCostsTotal}
        entry={props.costEntry}
        isRecalculating={props.isRecalculating}
      />

      <FixedCostItemsTable items={preview.fixedCosts.items} />

      <StoreBalanceBlock closing={preview} />

      {preview.openingBalance == null && preview.isImplantation && (
        <p className="text-sm text-muted-foreground">
          Este é o primeiro fechamento com saldo, e o sistema não sabe quanto dinheiro já havia na loja. Se
          havia, abra “Conferir o caixa” e informe quanto ficou: vale o contado.
        </p>
      )}

      <OptionalCashCheck
        countedText={props.countedText}
        onCountedChange={props.onCountedChange}
        balanceNotes={props.balanceNotes}
        onBalanceNotesChange={props.onBalanceNotesChange}
        check={props.cashCheck}
      />

      <div className="space-y-1.5">
        <Label htmlFor="closing-notes">Observações (opcional)</Label>
        <Textarea
          id="closing-notes"
          value={props.notes}
          onChange={(event) => props.onNotesChange(event.target.value)}
          placeholder="Algo que os sócios queiram lembrar deste mês"
          maxLength={500}
          rows={2}
        />
      </div>
    </div>
  );
}
