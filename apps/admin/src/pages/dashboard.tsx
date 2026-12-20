import React from "react";
import { AlertCircle } from "lucide-react";
import { useDashboard } from "@/features/dashboard/hooks/useDashboard";
import { useLiveToday } from "@/features/dashboard/hooks/useLiveToday";
import { useMonthHeatmap } from "@/features/dashboard/hooks/useMonthHeatmap";
import { useMonthlyComparison } from "@/features/dashboard/hooks/useMonthlyComparison";
import { useSalesPatterns } from "@/features/dashboard/hooks/useSalesPatterns";
import { useSalesIntelligence } from "@/features/dashboard/hooks/useSalesIntelligence";
import { PeriodSelector } from "@/features/dashboard/components/PeriodSelector";
import { DashboardKpis } from "@/features/dashboard/components/DashboardKpis";
import { LiveTodayCard } from "@/features/dashboard/components/LiveTodayCard";
import { MonthComparisonCard } from "@/features/dashboard/components/MonthComparisonCard";
import { MonthHeatmap } from "@/features/dashboard/components/MonthHeatmap";
import { RevenueBreakdownCard } from "@/features/dashboard/components/RevenueBreakdownCard";
import { DepartmentBreakdownCard } from "@/features/dashboard/components/DepartmentBreakdownCard";
import { ChampionsTable } from "@/features/dashboard/components/ChampionsTable";
import { useChampions } from "@/features/dashboard/hooks/useChampions";
import { RecentProductsTable } from "@/features/dashboard/components/RecentProductsTable";
import { useRecentProducts } from "@/features/dashboard/hooks/useRecentProducts";
import { PatternsPanel } from "@/features/dashboard/components/PatternsPanel";
import { IntelligencePanel } from "@/features/dashboard/components/IntelligencePanel";
import { LowStockAlert } from "@/features/low-stock/components/LowStockAlert";
import { OpenPurchasesAlert } from "@/features/purchases/components/OpenPurchasesAlert";
import { PurchaseBandCard } from "@/features/dashboard/components/PurchaseBandCard";
import { usePurchaseBandCard } from "@/features/dashboard/hooks/usePurchaseBandCard";

/**
 * Dashboard
 *
 * Painel de indicadores da loja, montado em três camadas de carregamento:
 *
 * 1. **Imediata** — faturamento do dia e os totais do período. É o que a tela
 *    precisa mostrar para ser útil no primeiro segundo.
 * 2. **Em paralelo** — o mês corrente (matriz e curva) e os produtos campeões,
 *    que não dependem do período escolhido e por isso não bloqueiam nem são
 *    bloqueados pelos filtros.
 * 3. **Sob demanda** — padrões históricos e inteligência comercial, as consultas
 *    caras. Ficam fechadas até o usuário pedir; abri-las junto com a tela faria
 *    todo acesso pagar por um dado que muda uma vez por dia.
 */
export default function Dashboard() {
  const dashboard = useDashboard();
  const live = useLiveToday();
  const monthly = useMonthlyComparison();
  const heatmap = useMonthHeatmap(monthly.monthly);
  const champions = useChampions();
  const recentProducts = useRecentProducts();
  const patterns = useSalesPatterns();
  const intelligence = useSalesIntelligence();
  const purchaseBand = usePurchaseBandCard();

  return (
    <div className="flex flex-col gap-6">
      <PeriodSelector
        periodMode={dashboard.periodMode}
        preset={dashboard.preset}
        periodLabel={dashboard.period.label}
        customStart={dashboard.customStart}
        setCustomStart={dashboard.setCustomStart}
        customEnd={dashboard.customEnd}
        setCustomEnd={dashboard.setCustomEnd}
        handleApplyCustom={dashboard.handleApplyCustom}
        handleSelectPreset={dashboard.handleSelectPreset}
        handleClearCustom={dashboard.handleClearCustom}
        isFetching={dashboard.isFetching}
        onRefresh={dashboard.refreshAll}
      />

      {/* Vermelho só com pendência: some sozinho quando não há o que repor. */}
      <LowStockAlert />

      {/* E o outro lado da reposição: o que já foi pedido e ainda não chegou.
            Âmbar, e abaixo do vermelho, porque é trabalho em curso — não
            urgência. Some sozinho quando não há compra em aberto. */}
      <OpenPurchasesAlert />

      {/* A faixa de compras do mês (23/11/2026): se o mês aguenta mais compras.
            O toque abre o Painel Financeiro. */}
      <PurchaseBandCard budget={purchaseBand.budget} isLoading={purchaseBand.isLoading} />

      {dashboard.isError && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            Não foi possível carregar os indicadores do período. Verifique a conexão com o servidor e tente
            novamente.
          </span>
        </div>
      )}

      <LiveTodayCard
        today={live.today}
        isLoading={live.isLoading}
        isFetching={live.isFetching}
        updatedAt={live.updatedAt}
        onRefresh={live.refetch}
      />

      <DashboardKpis
        overview={dashboard.overview}
        comparison={dashboard.comparison}
        projectedRevenue={
          dashboard.periodMode === "preset" && dashboard.preset === "month"
            ? monthly.monthly?.projectedRevenue
            : undefined
        }
        isLoading={dashboard.isLoading}
      />

      {/* O mês corrente em dois ângulos, sempre o mês de calendário, qualquer que
          seja o período do seletor: a matriz mostra cada dia e cada semana; a
          curva, se o mês está à frente do anterior. Substituem o gráfico diário
          do período e o card de semana x semana, que repetiam o mesmo dado. */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.15fr_1fr]">
        <MonthHeatmap {...heatmap} isLoading={monthly.isLoading || heatmap.isLoading} />
        <MonthComparisonCard monthly={monthly.monthly} isLoading={monthly.isLoading} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DepartmentBreakdownCard
          departments={dashboard.overview?.byDepartment ?? []}
          categories={dashboard.overview?.byCategory ?? []}
          periodLabel={dashboard.period.label}
          comparisonLabel={dashboard.comparison.label}
          isLoading={dashboard.isLoading}
        />
        <RevenueBreakdownCard
          title="Formas de pagamento"
          description={dashboard.period.label}
          items={dashboard.overview?.byPaymentMethod ?? []}
          isLoading={dashboard.isLoading}
          emptyMessage="Nenhum pagamento registrado no período selecionado."
        />
      </div>

      {/* Janela própria de 30 dias, fora do seletor: no começo do mês o período
          "Este mês" tem poucos dias para um ranking. O card diz a janela. */}
      <ChampionsTable {...champions} />

      {/* Mesma janela dos campeões: o que saiu por último, e não o que rende mais. */}
      <RecentProductsTable {...recentProducts} />

      <PatternsPanel {...patterns} />

      <IntelligencePanel {...intelligence} />
    </div>
  );
}
