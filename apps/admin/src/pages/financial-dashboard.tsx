import { RefreshCw, Wallet } from "lucide-react";
import { Button, cn } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import { MonthSwitcher } from "@/components/month-switcher";
import { useFinancialDashboard } from "@/features/financial-dashboard/hooks/useFinancialDashboard";
import { useWalletEntries } from "@/features/financial-dashboard/hooks/useWalletEntries";
import { WalletCards } from "@/features/financial-dashboard/components/WalletCards";
import { SalesSplitDonut } from "@/features/financial-dashboard/components/SalesSplitDonut";
import { WalletEntriesCard } from "@/features/financial-dashboard/components/WalletEntriesCard";
import { WalletEntryModals } from "@/features/financial-dashboard/components/WalletEntryModals";
import { BudgetBandCard } from "@/features/financial-dashboard/components/BudgetBandCard";
import { MonthNumbersCard } from "@/features/financial-dashboard/components/MonthNumbersCard";
import { StockAtCostCard } from "@/features/financial-dashboard/components/StockAtCostCard";
import { ContributionsCard } from "@/features/financial-dashboard/components/ContributionsCard";
import { ClosingsHistoryCard } from "@/features/financial-dashboard/components/ClosingsHistoryCard";

/**
 * Carteira (`/financeiro/painel`) — abre o grupo Financeiro. Era o Painel
 * Financeiro até 29/11/2026.
 *
 * O dinheiro da loja dividido pelas partes que o compõem: Capital de Giro, Custos
 * do mês e Lucro disponível, a rosca do que se vendeu, os lançamentos do mês e,
 * abaixo, a faixa de compras, o mês em números, o estoque a custo, os aportes e o
 * histórico dos fechamentos. Página fina: tudo vem dos hooks da feature.
 */
export default function FinancialDashboardPage() {
  const dashboard = useFinancialDashboard();
  const entries = useWalletEntries(dashboard.month);
  const budget = dashboard.budget;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Wallet className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-display font-bold tracking-tight text-foreground">Carteira</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            O dinheiro da loja por finalidade: o que é para recomprar, o que paga os custos e o que é lucro.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <MonthSwitcher
            month={dashboard.month}
            onChange={dashboard.setMonth}
            maxMonth={dashboard.currentMonth}
          />
          <Button
            variant="outline"
            size="icon"
            onClick={dashboard.refetchAll}
            title="Atualizar dados"
            aria-label="Atualizar dados"
            className="h-11 w-11 shrink-0"
          >
            <RefreshCw className={cn("h-4 w-4", dashboard.isFetching && "animate-spin")} />
          </Button>
        </div>
      </div>

      <WalletCards budget={budget} isLoading={dashboard.isLoadingBudget} />

      {budget && (
        <p className="text-sm text-muted-foreground" data-testid="calculated-balance">
          Saldo calculado até agora:{" "}
          <span className="font-semibold tabular-nums text-foreground">
            {formatCurrency(budget.calculatedBalance)}
          </span>{" "}
          — é o que o fechamento vai calcular se nada mais acontecer no mês.
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <SalesSplitDonut budget={budget} isLoading={dashboard.isLoadingBudget} />
        <WalletEntriesCard budget={budget} entries={entries} />
      </div>

      <BudgetBandCard budget={budget} isLoading={dashboard.isLoadingBudget} error={dashboard.budgetError} />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <MonthNumbersCard
          budget={budget}
          summary={dashboard.summary}
          isLoadingSummary={dashboard.isLoadingSummary}
        />
        <div className="space-y-6">
          <StockAtCostCard budget={budget} isLoading={dashboard.isLoadingBudget} />
          <ContributionsCard
            contributions={dashboard.contributions}
            isLoading={dashboard.isLoadingContributions}
            partnerTotals={dashboard.partnerTotals}
          />
        </div>
      </div>

      <ClosingsHistoryCard closings={dashboard.closings} isLoading={dashboard.isLoadingHistory} />

      <WalletEntryModals entries={entries} availableProfit={budget?.availableProfit ?? 0} />
    </div>
  );
}
