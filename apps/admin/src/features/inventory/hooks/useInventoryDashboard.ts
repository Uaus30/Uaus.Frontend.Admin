import { useState } from "react";
import { useToast } from "@workspace/ui";
import { describeApiError } from "@workspace/core";
import {
  getAllInventoryItems,
  useGetInventoryDashboard,
  useGetPurchaseBudget,
  useGetStockCountSummary,
} from "@workspace/api-client-react";
import { useScreenState } from "@/hooks/use-screen-state";
import { buildInventoryCsv, inventoryCsvFileName } from "../lib/inventory-csv";
import type { DashboardMonths } from "../types";

/**
 * O painel do Inventário (10/12/2026): a saúde do estoque numa tela.
 *
 * Três fontes, cada uma dona do seu número:
 * - o painel (`/Inventory/dashboard`): estoque, investido × vendido, idade,
 *   departamentos e parados;
 * - a Carteira (`useGetPurchaseBudget` do mês atual): Capital de Giro e dias de
 *   estoque — lidos de lá para serem o MESMO número da Carteira, e não uma conta
 *   parecida que diverge no primeiro mês;
 * - a conferência (`useGetStockCountSummary`): quanto do estoque está contado.
 */
export function useInventoryDashboard() {
  const { toast } = useToast();
  const [months, setMonths] = useScreenState<DashboardMonths>("inventory.months", 6);
  const [exporting, setExporting] = useState(false);

  const dashboard = useGetInventoryDashboard(months);
  const budget = useGetPurchaseBudget();
  const stockCount = useGetStockCountSummary();

  /** A planilha com todas as variações com saldo — a listagem saiu da tela, a planilha ficou. */
  async function exportSpreadsheet() {
    if (exporting) return;
    setExporting(true);
    try {
      const items = await getAllInventoryItems();
      if (items.length === 0) {
        toast({
          title: "Nada para exportar",
          description: "Nenhum produto com estoque.",
          variant: "warning",
        });
        return;
      }
      const blob = new Blob([buildInventoryCsv(items)], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = inventoryCsvFileName();
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast({ title: "Planilha exportada", description: `${items.length} variações com estoque.` });
    } catch (error: unknown) {
      toast({
        title: "Não foi possível exportar",
        description: describeApiError(error, "Tente de novo em instantes."),
        error,
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  }

  return {
    months,
    setMonths,
    dashboard: dashboard.data,
    isLoading: dashboard.isLoading,
    loadFailed: dashboard.isError && !dashboard.isFetching,
    reload: () => void dashboard.refetch(),
    /** Ausente enquanto a Carteira carrega ou se falhar: os cartões dela mostram traço. */
    budget: budget.data,
    stockCount: stockCount.data,
    exporting,
    exportSpreadsheet,
  };
}
