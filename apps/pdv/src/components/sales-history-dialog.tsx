import { useEffect, useState } from "react";
import { FileBarChart, History, Loader2 } from "lucide-react";
import { Button, cn, Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/ui";
import type { SaleDto } from "@workspace/api-client-react";
import { SaleHistoryRow, type SaleHistoryHandlers } from "@/features/pdv/components/sale-history-row";
import { SaleSearchPanel } from "@/features/pdv/components/sale-search-panel";
import { StoreCreditPanel } from "@/features/pdv/components/store-credit-panel";

const TABS = [
  { id: "today", label: "Hoje" },
  { id: "search", label: "Buscar venda" },
  { id: "credits", label: "Vales-troca" },
] as const;

type HistoryTab = (typeof TABS)[number]["id"];

export interface SalesHistoryDialogProps extends SaleHistoryHandlers {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  queuedSalesCount: number;
  loadingSales: boolean;
  sales: SaleDto[];
  /** A loja usa controle de caixa: o relatório impresso é o do turno. */
  usesCashRegister: boolean;
  printingReport: boolean;
  /** Recarrega as vendas do dia; chamado toda vez que o histórico abre. */
  onRefresh: () => void;
  onPrintSalesReport: () => void;
}

/**
 * O histórico de vendas do balcão, com a busca de qualquer dia e os vales-troca
 * (22/12/2026). As três abas moram na mesma tela porque a troca passa por elas:
 * achar a venda, devolver o item e, depois, conferir o vale.
 */

export function SalesHistoryDialog({
  open,
  onOpenChange,
  queuedSalesCount,
  loadingSales,
  sales,
  usesCashRegister,
  printingReport,
  onRefresh,
  onPrintSalesReport,
  ...handlers
}: SalesHistoryDialogProps) {
  const [tab, setTab] = useState<HistoryTab>("today");
  // Cada abertura começa no dia de hoje, que é o uso de todo dia.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setTab("today");
  }

  /**
   * Abrir o histórico recarrega a lista.
   *
   * O diálogo fica montado o tempo todo, então a consulta só era refeita depois
   * de uma venda DESTE caixa: as vendas que o colega registrou no outro balcão
   * não apareciam enquanto a página não fosse recarregada.
   */
  useEffect(() => {
    if (open) onRefresh();
    // `onRefresh` fora das dependências de propósito: a identidade dele muda
    // junto com a sessão, e isso recarregaria a lista fora da abertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[800px] max-h-[85vh] p-0 overflow-hidden bg-card border-border shadow-2xl flex flex-col">
        <div className="bg-primary/10 p-4 sm:p-6 border-b border-border/50 shrink-0">
          <DialogTitle className="text-2xl font-display font-bold flex items-center gap-2">
            <History className="w-6 h-6 text-primary" /> Histórico de Vendas
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            {/* As vendas são da LOJA, e não do turno de quem está logado: o cliente
                que volta precisa ser atendido por quem estiver no balcão. */}
            Trocar vale para qualquer venda. Editar e cancelar, só para as registradas por você.
          </DialogDescription>
          {queuedSalesCount > 0 && (
            <p className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-700 dark:text-amber-400">
              {queuedSalesCount} venda(s) registrada(s) offline ainda não aparecem aqui — elas estão na fila
              local. Consulte o indicador de conexão no topo da tela.
            </p>
          )}
          <div role="tablist" aria-label="Histórico" className="mt-3 flex gap-1.5">
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn(
                  "h-9 flex-1 cursor-pointer rounded-lg border text-xs font-bold transition-colors sm:flex-none sm:px-5 sm:text-sm",
                  tab === id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background/60 hover:bg-muted",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Rolagem NATIVA, e não o `ScrollArea` do Radix.

            O viewport do Radix é dimensionado por `height: 100%`, que não
            resolve contra este pai: a altura dele sai do `flex-1` dentro de um
            diálogo de altura `max-h`, que é indefinida para porcentagem. Com
            mais vendas do que cabem na tela o viewport crescia até a altura do
            conteúdo (2177px medidos com 20 vendas, dentro de uma caixa de
            445px com `overflow: hidden`): o que passava do fim era CORTADO,
            sem barra e sem rolagem, e o operador via só as primeiras vendas
            achando que o dia tinha sido aquilo. */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {tab === "search" ? (
            <SaleSearchPanel {...handlers} />
          ) : tab === "credits" ? (
            <StoreCreditPanel onUseNow={() => onOpenChange(false)} />
          ) : loadingSales ? (
            <div className="py-12 text-center">
              <Loader2 className="mx-auto w-6 h-6 animate-spin text-primary" />
            </div>
          ) : sales.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground italic">
              Nenhuma venda registrada hoje.
            </div>
          ) : (
            <div className="space-y-3">
              {sales.map((sale) => (
                <SaleHistoryRow key={sale.id} sale={sale} {...handlers} />
              ))}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-border/50 bg-muted/10 flex justify-between gap-2 shrink-0">
          <Button
            variant="outline"
            className="gap-2 cursor-pointer"
            onClick={onPrintSalesReport}
            // Sem sessão o relatório é o do DIA — o botão não pode ficar morto
            // numa loja que não usa controle de caixa e nunca terá turno.
            disabled={printingReport}
          >
            {printingReport ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileBarChart className="w-4 h-4" />
            )}
            {usesCashRegister ? "Imprimir Relatório do Turno" : "Imprimir Relatório do Dia"}
          </Button>
          <Button onClick={() => onOpenChange(false)} className="cursor-pointer">
            Fechar Histórico
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
