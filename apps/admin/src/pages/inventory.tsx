import { FileSpreadsheet } from "lucide-react";
import { Button, Spinner, usePageTitle } from "@workspace/ui";
import { useInventoryDashboard } from "@/features/inventory/hooks/useInventoryDashboard";
import { InventoryKpis } from "@/features/inventory/components/InventoryKpis";
import { InvestedVsSoldChart } from "@/features/inventory/components/InvestedVsSoldChart";
import { StockHistoryChart } from "@/features/inventory/components/StockHistoryChart";
import { DepartmentStock, StockAge } from "@/features/inventory/components/StockBreakdowns";
import { StalledStock, StockCountHealth } from "@/features/inventory/components/StockHealthCards";

/**
 * Estoque › Inventário: a saúde do estoque (10/12/2026). A listagem geral saiu
 * (a planilha ficou), e a conferência por rodadas virou a conferência contínua,
 * em Estoque › Conferência. Regras em `features/inventory/README.md`.
 */
export default function Inventory() {
  usePageTitle("Inventário");
  const painel = useInventoryDashboard();
  const dados = painel.dashboard;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Inventário</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            A saúde do estoque: quanto há, quanto entrou e saiu, o que está velho ou parado e quanto já foi
            contado.
          </p>
        </div>
        <Button
          onClick={painel.exportSpreadsheet}
          disabled={painel.exporting}
          variant="outline"
          className="shrink-0 gap-2 self-start"
        >
          {painel.exporting ? <Spinner className="h-4 w-4" /> : <FileSpreadsheet className="h-4 w-4" />}
          Exportar planilha
        </Button>
      </div>

      {painel.loadFailed ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          Não foi possível carregar o painel.{" "}
          <button type="button" className="font-medium underline" onClick={painel.reload}>
            Tentar de novo
          </button>
        </div>
      ) : (
        <>
          <InventoryKpis dashboard={dados} budget={painel.budget} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <InvestedVsSoldChart
              months={dados?.months}
              selected={painel.months}
              onSelect={painel.setMonths}
            />
            <StockHistoryChart points={dados?.stockHistory} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <DepartmentStock departments={dados?.departments} />
            <StockAge bands={dados?.ageBands} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <StalledStock stalled={dados?.stalled} />
            <StockCountHealth summary={painel.stockCount} />
          </div>
        </>
      )}
    </div>
  );
}
