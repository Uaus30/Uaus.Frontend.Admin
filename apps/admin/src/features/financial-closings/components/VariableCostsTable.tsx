import { Link } from "wouter";
import { Button, Input, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@workspace/ui";
import { Loader2, Plus, Receipt } from "lucide-react";
import { formatCurrency } from "@workspace/core";
import { parseCostDraft, type CostDraft } from "../closing-balance";
import type { FinancialClosingVariableCostDto } from "../types";

/** A Carteira, onde os custos do mês são lançados, corrigidos e excluídos. */
const WALLET_PATH = "/financeiro/painel";

/** O lançamento do custo esquecido. O rascunho mora no hook: com ele digitado, fechar trava. */
export interface CostEntry {
  draft: CostDraft;
  onDraftChange: (draft: CostDraft) => void;
  onAdd: () => void;
}

interface VariableCostsTableProps {
  items: FinancialClosingVariableCostDto[];
  total: number;
  /** Ausente = só leitura, que é como o detalhe de um fechamento confirmado a exibe. */
  entry?: CostEntry;
  /** Trava a edição enquanto o servidor lança o custo ou refaz a prévia. */
  isRecalculating?: boolean;
}

/**
 * VariableCostsTable
 *
 * Os custos lançados no mês: insumos e gastos eventuais. Desde 26/12/2026 vêm
 * prontos da Carteira — digitá-los de novo aqui era o que confundia, e esquecer
 * um deles aumentava o lucro distribuído.
 *
 * Quem lembrar de um custo na hora de fechar lança por aqui mesmo: ele vira um
 * custo da Carteira, e a lista exibida é o eco do servidor, nunca o estado local.
 * Corrigir ou excluir é na Carteira, onde está o lançamento inteiro.
 */
export function VariableCostsTable({
  items,
  total,
  entry,
  isRecalculating = false,
}: VariableCostsTableProps) {
  const canAdd = entry != null && !isRecalculating && parseCostDraft(entry.draft) !== null;

  function handleAdd() {
    if (canAdd) entry?.onAdd();
  }

  // Documento confirmado sem nenhum gasto eventual não precisa de tabela vazia.
  if (!entry && items.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Receipt className="h-4 w-4 text-primary" />
        Custos lançados no mês
        {isRecalculating && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
      </p>

      <div className="overflow-hidden rounded-md border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead>Descrição</TableHead>
              <TableHead className="text-right">Valor</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={2} className="text-sm text-muted-foreground">
                  Nenhum insumo ou gasto eventual lançado neste mês.
                </TableCell>
              </TableRow>
            ) : (
              items.map((item, index) => (
                <TableRow key={`${item.description}-${index}`}>
                  <TableCell className="font-medium">{item.description}</TableCell>
                  <TableCell className="text-right font-semibold">{formatCurrency(item.amount)}</TableCell>
                </TableRow>
              ))
            )}

            {items.length > 0 && (
              <TableRow className="bg-muted/20">
                <TableCell className="text-sm font-semibold">Total</TableCell>
                <TableCell className="text-right font-bold">{formatCurrency(total)}</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {entry && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            Faltou algum? Lance aqui e ele entra na Carteira deste mês. Para corrigir ou excluir, use a{" "}
            <Link href={WALLET_PATH} className="font-medium text-primary hover:underline">
              Carteira
            </Link>
            .
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              aria-label="Descrição do custo que faltou"
              placeholder="Ex.: conserto do freezer"
              value={entry.draft.description}
              maxLength={150}
              disabled={isRecalculating}
              onChange={(event) => entry.onDraftChange({ ...entry.draft, description: event.target.value })}
              onKeyDown={(event) => event.key === "Enter" && handleAdd()}
            />
            <Input
              aria-label="Valor do custo que faltou"
              inputMode="decimal"
              placeholder="0,00"
              className="sm:w-40"
              value={entry.draft.amount}
              disabled={isRecalculating}
              onChange={(event) => entry.onDraftChange({ ...entry.draft, amount: event.target.value })}
              onKeyDown={(event) => event.key === "Enter" && handleAdd()}
            />
            <Button
              type="button"
              variant="outline"
              className="gap-1.5 sm:w-40"
              disabled={!canAdd}
              onClick={handleAdd}
            >
              <Plus className="h-4 w-4" />
              Lançar custo
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
