import type { ReactNode } from "react";
import { AlertTriangle, ArrowRight, CalendarClock, Package, PiggyBank, Tag, TrendingUp } from "lucide-react";
import { Link } from "wouter";
import { Card, Skeleton } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import { FINANCIAL_DASHBOARD_PATH } from "@/features/financial-dashboard/financial-dashboard-route";
import { formatPercent1 } from "../lib/dashboard-format";
import type { InventoryDashboardDto, PurchaseBudgetDto } from "../types";

interface KpiProps {
  icon: ReactNode;
  title: string;
  value: string;
  children?: ReactNode;
  testId: string;
}

function Kpi({ icon, title, value, children, testId }: KpiProps) {
  return (
    <Card className="flex flex-col gap-1 border-border/60 p-4" data-testid={testId}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {icon}
        {title}
      </p>
      <p className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">{value}</p>
      {children && <div className="text-xs text-muted-foreground">{children}</div>}
    </Card>
  );
}

interface InventoryKpisProps {
  dashboard: InventoryDashboardDto | undefined;
  /** A Carteira do mês: Capital de Giro e dias de estoque. Ausente, os dois mostram traço. */
  budget: PurchaseBudgetDto | undefined;
}

/**
 * Os números da saúde do estoque, no topo do painel. Custo e venda continuam
 * aqui (pedido do dono, 10/12/2026): são os dois que ele acompanha.
 *
 * Capital de Giro e dias de estoque vêm da Carteira, com o link para lá: é o
 * mesmo número, e quem quiser a conta abre a tela dona dela.
 */
export function InventoryKpis({ dashboard, budget }: InventoryKpisProps) {
  if (!dashboard) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-[104px] rounded-xl" />
        ))}
      </div>
    );
  }

  const capital = budget?.workingCapital;
  const passouDaCota = capital !== undefined && capital < 0;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      <Kpi
        testId="kpi-stock-cost"
        icon={<Package className="h-3.5 w-3.5" />}
        title="Estoque a custo"
        value={formatCurrency(dashboard.stockCost)}
      >
        {dashboard.stockUnits.toLocaleString("pt-BR")} un. em {dashboard.groups.toLocaleString("pt-BR")}{" "}
        produtos
        {dashboard.offCatalogStockCost > 0 && (
          <p className="mt-0.5">{formatCurrency(dashboard.offCatalogStockCost)} em rascunho ou inativo</p>
        )}
      </Kpi>
      <Kpi
        testId="kpi-sale-value"
        icon={<Tag className="h-3.5 w-3.5" />}
        title="Valor de venda"
        value={formatCurrency(dashboard.stockSaleValue)}
      >
        o estoque a preço cheio
      </Kpi>
      <Kpi
        testId="kpi-profit"
        icon={<TrendingUp className="h-3.5 w-3.5" />}
        title="Lucro potencial"
        value={formatCurrency(dashboard.potentialProfit)}
      >
        margem de {formatPercent1(dashboard.potentialMarginPercent)} sobre a venda
      </Kpi>
      <Kpi
        testId="kpi-stock-days"
        icon={<CalendarClock className="h-3.5 w-3.5" />}
        title="Dias de estoque"
        value={budget?.stockDays != null ? `${budget.stockDays.toLocaleString("pt-BR")} dias` : "—"}
      >
        no ritmo de venda dos últimos 90 dias
      </Kpi>
      <Kpi
        testId="kpi-working-capital"
        icon={<PiggyBank className="h-3.5 w-3.5" />}
        title="Capital de Giro"
        value={capital !== undefined ? formatCurrency(capital) : "—"}
      >
        {passouDaCota && (
          <p className="mb-0.5 flex items-center gap-1 font-medium text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-3 w-3" aria-hidden /> compras passaram da cota
          </p>
        )}
        <Link
          href={FINANCIAL_DASHBOARD_PATH}
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          o mesmo da Carteira <ArrowRight className="h-3 w-3" />
        </Link>
      </Kpi>
    </div>
  );
}
