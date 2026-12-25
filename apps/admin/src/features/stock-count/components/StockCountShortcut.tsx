import { ClipboardCheck } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@workspace/ui";
import { useGetStockCountSummary } from "@workspace/api-client-react";
import { STOCK_COUNT_PATH } from "../stock-count-route";

/**
 * "Conferir estoque · N" no topo da listagem de produtos (pedido do dono,
 * 10/12/2026): o acesso fácil à conferência, ao lado de Anomalias.
 *
 * Busca o próprio resumo, como o alerta de estoque baixo ao lado
 * (`LowStockAlert`): é um atalho de tela, e a listagem não tem por que saber da
 * conferência. O número é o de produtos esperando contagem; sem resposta, o
 * botão aparece sem número em vez de sumir.
 */
export function StockCountShortcut() {
  const { data } = useGetStockCountSummary();
  const pendentes = data?.pendingGroups;

  return (
    <Button
      asChild
      variant="outline"
      className="min-h-10 gap-1.5 px-2 text-[13px] sm:min-h-9 sm:gap-2 sm:px-4 sm:text-sm"
    >
      <Link href={STOCK_COUNT_PATH} data-testid="stock-count-shortcut">
        <ClipboardCheck className="h-4 w-4" />
        Conferir estoque
        {pendentes !== undefined && pendentes > 0 && (
          <span className="rounded-full bg-amber-500/15 px-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
            {pendentes}
          </span>
        )}
      </Link>
    </Button>
  );
}
