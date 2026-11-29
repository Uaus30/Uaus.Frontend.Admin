import { useState } from "react";
import { Link } from "wouter";
import { Edit2, HandCoins, Plus, Repeat2, Trash2 } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, ConfirmDialog, Skeleton } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import type { ExpenseDto, ReinvestmentDto } from "@workspace/api-client-react";
import { newCapitalContributionPath } from "@/features/capital-contributions/capital-contributions-route";
import type { WalletEntriesState } from "../hooks/useWalletEntries";
import type { CashCountState } from "../hooks/useCashCount";
import type { PurchaseBudgetDto } from "../types";
import { CashCountsSection } from "./CashCountsSection";

interface WalletEntriesCardProps {
  budget?: PurchaseBudgetDto;
  entries: WalletEntriesState;
  /** As conferências de caixa do mês (29/11/2026). */
  cashCount?: CashCountState;
}

/** "05/11" — o dia do lançamento, sem passar por `Date`. */
function dayMonth(value: string): string {
  return `${value.slice(8, 10)}/${value.slice(5, 7)}`;
}

/**
 * WalletEntriesCard
 *
 * O que mexe na carteira durante o mês e os botões para lançar (29/11/2026):
 * os custos do mês — fixos, os lançados e as taxas de cartão — e os
 * reinvestimentos. "Lançar aporte" leva à tela de Aportes com a modal aberta,
 * onde fica a conta de destino. Mês fechado esconde os botões: o servidor
 * recusaria.
 */
export function WalletEntriesCard({ budget, entries, cashCount }: WalletEntriesCardProps) {
  const [expenseToDelete, setExpenseToDelete] = useState<ExpenseDto | null>(null);
  const [reinvestmentToDelete, setReinvestmentToDelete] = useState<ReinvestmentDto | null>(null);

  const isClosed = budget?.isClosedMonth === true || entries.expenses?.isClosed === true;
  const expenses = entries.expenses?.items ?? [];
  const reinvestments = entries.reinvestments?.items ?? [];

  return (
    <Card className="rounded-2xl border-border/50">
      <CardHeader className="flex flex-col gap-3 space-y-0 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="text-base">Lançamentos do mês</CardTitle>
        {!isClosed && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={entries.openNewExpense} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Lançar custo
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={entries.openReinvestment}
              disabled={!budget || budget.availableProfit <= 0}
              title={
                budget && budget.availableProfit <= 0 ? "Sem lucro disponível para reinvestir" : undefined
              }
              className="gap-1.5"
            >
              <Repeat2 className="h-4 w-4" />
              Reinvestir lucro
            </Button>
            <Button size="sm" variant="outline" asChild className="gap-1.5">
              <Link href={newCapitalContributionPath()}>
                <HandCoins className="h-4 w-4" />
                Lançar aporte
              </Link>
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-5">
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Custos do mês
          </h3>
          {entries.isLoadingExpenses ? (
            <Skeleton className="h-16" />
          ) : (
            <ul className="divide-y divide-border/60 text-sm">
              <li className="flex items-center justify-between gap-3 py-1.5">
                <Link href="/financeiro/custos-fixos" className="text-muted-foreground hover:underline">
                  Custos fixos (o mês inteiro)
                </Link>
                <span className="tabular-nums">{formatCurrency(budget?.fixedCosts ?? 0)}</span>
              </li>
              {(budget?.cardFees ?? 0) > 0 && (
                <li className="flex items-center justify-between gap-3 py-1.5">
                  <span className="text-muted-foreground">Taxas de cartão (automático, pelo PDV)</span>
                  <span className="tabular-nums">{formatCurrency(budget?.cardFees ?? 0)}</span>
                </li>
              )}
              {expenses.map((expense) => (
                <li key={expense.id} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="min-w-0 truncate">
                    <span className="tabular-nums text-muted-foreground">
                      {dayMonth(expense.expenseDate)}
                    </span>{" "}
                    {expense.description}{" "}
                    <span className="text-xs text-muted-foreground">· {expense.categoryName}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <span className="tabular-nums">{formatCurrency(expense.amount)}</span>
                    {!isClosed && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => entries.openEditExpense(expense)}
                          aria-label={`Editar o custo ${expense.description}`}
                        >
                          <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:bg-destructive/10"
                          onClick={() => setExpenseToDelete(expense)}
                          aria-label={`Excluir o custo ${expense.description}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </span>
                </li>
              ))}
              {expenses.length === 0 && (
                <li className="py-1.5 text-muted-foreground">
                  Nenhum insumo ou gasto eventual lançado neste mês.
                </li>
              )}
            </ul>
          )}
        </section>

        {reinvestments.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-400">
              Reinvestimentos
            </h3>
            <ul className="divide-y divide-border/60 text-sm">
              {reinvestments.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="min-w-0 truncate">
                    <span className="tabular-nums text-muted-foreground">
                      {dayMonth(item.reinvestmentDate)}
                    </span>{" "}
                    {item.notes || "Do lucro para o Capital de Giro"}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <span className="tabular-nums">{formatCurrency(item.amount)}</span>
                    {!isClosed && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:bg-destructive/10"
                        onClick={() => setReinvestmentToDelete(item)}
                        aria-label="Excluir o reinvestimento"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {cashCount && <CashCountsSection state={cashCount} />}
      </CardContent>

      <ConfirmDialog
        open={expenseToDelete !== null}
        onOpenChange={(aberto) => !aberto && setExpenseToDelete(null)}
        title="Excluir o custo?"
        description="O custo sai da carteira do mês, e o lucro disponível volta a subir."
        itemName={
          expenseToDelete
            ? `${expenseToDelete.description} — ${formatCurrency(expenseToDelete.amount)}`
            : undefined
        }
        confirmLabel="Excluir custo"
        destructive
        onConfirm={async () => {
          if (expenseToDelete) await entries.deleteExpense(expenseToDelete);
        }}
      />
      <ConfirmDialog
        open={reinvestmentToDelete !== null}
        onOpenChange={(aberto) => !aberto && setReinvestmentToDelete(null)}
        title="Excluir o reinvestimento?"
        description="O valor volta do Capital de Giro para o lucro disponível."
        itemName={reinvestmentToDelete ? formatCurrency(reinvestmentToDelete.amount) : undefined}
        confirmLabel="Excluir reinvestimento"
        destructive
        onConfirm={async () => {
          if (reinvestmentToDelete) await entries.deleteReinvestment(reinvestmentToDelete);
        }}
      />
    </Card>
  );
}
