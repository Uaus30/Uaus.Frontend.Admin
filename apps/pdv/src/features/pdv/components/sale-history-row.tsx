import { useState } from "react";
import { Loader2, MoreVertical, Pencil, Printer, RotateCcw } from "lucide-react";
import { describeSaleBuyerAnswers, type SaleDto } from "@workspace/api-client-react";
import { computeSaleDiscountTotal, formatBrasiliaDateTime, formatCurrency } from "@workspace/core";
import { Button } from "@workspace/ui";
import { Hint } from "@/components/hint";
import { describeSaleHistory, summarizeItems } from "../lib/sale-history";

/** As ações sobre uma venda já registrada. */
export interface SaleHistoryHandlers {
  busySaleId: number | null;
  /** Operador logado. Decide quais vendas ele pode editar e cancelar. */
  currentUserId: number | null;
  onPrintSaleReceipt: (sale: SaleDto) => void;
  onEditSale: (sale: SaleDto) => void;
  onCancelSale: (sale: SaleDto) => void;
  /** Trocar ou devolver itens. */
  onReturnSale: (sale: SaleDto) => void;
  /** Corrigir "primeira compra?" e "quem comprou?" (23/12/2026). */
  onEditBuyerAnswers: (sale: SaleDto) => void;
}

const MENU_ITEM =
  "flex w-full items-center rounded-md px-2.5 py-2 text-left text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40";

type SaleHistoryRowProps = SaleHistoryHandlers & {
  sale: SaleDto;
  /** Na busca as vendas são de vários dias: a data sai junto da hora. */
  showDate?: boolean;
};

/** Uma venda do histórico do PDV: o que foi, quanto deu e o que dá para fazer. */
export function SaleHistoryRow({
  sale,
  showDate = false,
  busySaleId,
  currentUserId,
  onPrintSaleReceipt,
  onEditSale,
  onCancelSale,
  onReturnSale,
  onEditBuyerAnswers,
}: SaleHistoryRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { cancelled, returnLabel, editBlock, cancelBlock } = describeSaleHistory(sale, { currentUserId });
  const busy = busySaleId === sale.id;
  const nothingToDo = editBlock !== null && cancelBlock !== null;

  /**
   * Tudo o que foi abatido nesta venda: desconto de item, da venda e cupom. Item e
   * cabeçalho somados de propósito — `sale.discount` sozinho não inclui o desconto
   * de item (ele já saiu do preço gravado). O vale-troca sai da conta: ele é
   * pagamento, e tem linha própria.
   */
  const credit = sale.storeCreditDiscount ?? 0;
  const discountTotal = Math.max(0, computeSaleDiscountTotal(sale) - credit);
  const methodNames = (sale.payments ?? [])
    .map((payment) => payment.paymentMethodName)
    .filter(Boolean)
    .join(" + ");
  const items = summarizeItems(sale);

  const choose = (action: (sale: SaleDto) => void) => () => {
    setMenuOpen(false);
    action(sale);
  };

  return (
    <div
      className={`space-y-2 p-3 sm:p-4 rounded-xl border transition-all ${
        cancelled
          ? "bg-destructive/5 border-destructive/20 opacity-70"
          : "bg-background/50 border-border/40 hover:border-primary/20"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 text-left">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-sm">#{sale.id}</span>
            <span className="text-[10px] text-muted-foreground font-mono">
              {showDate
                ? formatBrasiliaDateTime(sale.createdAt)
                : new Date(sale.createdAt).toLocaleTimeString("pt-BR")}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            {cancelled ? (
              <span className="text-[10px] bg-destructive/15 text-destructive px-2 py-0.5 rounded-full font-bold uppercase">
                Cancelada
              </span>
            ) : returnLabel ? (
              <span className="text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded-full font-bold uppercase">
                {returnLabel}
              </span>
            ) : (
              <span className="text-[10px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full font-bold uppercase">
                Finalizada
              </span>
            )}
            <span className="text-[10px] bg-muted border border-border/30 text-muted-foreground px-2 py-0.5 rounded-full font-bold uppercase font-mono">
              {[methodNames, credit > 0 ? "Vale-troca" : ""].filter(Boolean).join(" + ") || "—"}
            </span>
          </div>
        </div>

        {/* `gap-3` no celular em pé: com os 48px do balcão a linha passava 42px da
            tela de 390, e o menu ficava fora dela (07/10/2026). */}
        <div className="flex shrink-0 items-center gap-3 sm:gap-12">
          <div className="text-right sm:min-w-[100px]">
            <p className="text-xs text-muted-foreground uppercase font-bold">Valor Total</p>
            <p
              className={`font-mono text-lg font-bold ${
                cancelled ? "line-through text-muted-foreground" : "text-primary"
              }`}
            >
              {formatCurrency(sale.total)}
            </p>
            {discountTotal > 0 && (
              <p className="text-[10px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                Desconto - {formatCurrency(discountTotal)}
              </p>
            )}
          </div>

          <div className="relative flex items-center gap-1">
            <Hint label="Reimprimir cupom">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-primary cursor-pointer"
                onClick={() => onPrintSaleReceipt(sale)}
                disabled={busy}
                aria-label="Reimprimir cupom"
              >
                <Printer className="w-4 h-4" />
              </Button>
            </Hint>

            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground cursor-pointer"
              onClick={() => setMenuOpen((open) => !open)}
              disabled={cancelled || busy || nothingToDo}
              aria-label={`Editar ou cancelar a venda #${sale.id}`}
              // `title` nativo, e não o `Hint`: esta dica só existe quando o botão
              // está DESABILITADO, e botão desabilitado não dispara evento de
              // ponteiro — o tooltip do Radix nunca abriria no caso que ele explica.
              title={nothingToDo ? (cancelBlock ?? undefined) : undefined}
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <MoreVertical className="w-4 h-4" />}
            </Button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-full z-50 mt-1 w-32 rounded-lg border border-border bg-popover p-1 shadow-lg">
                  <button
                    type="button"
                    onClick={choose(onEditSale)}
                    disabled={editBlock !== null}
                    title={editBlock ?? undefined}
                    className={`${MENU_ITEM} text-foreground hover:bg-muted`}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={choose(onCancelSale)}
                    disabled={cancelBlock !== null}
                    title={cancelBlock ?? undefined}
                    className={`${MENU_ITEM} text-destructive hover:bg-destructive/10`}
                  >
                    Cancelar
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {(items || !cancelled) && (
        <div className="flex items-center justify-between gap-3">
          <p className="line-clamp-2 min-w-0 text-xs text-muted-foreground">
            {items}
            {sale.customerName && ` · ${sale.customerName}`}
          </p>
          {!cancelled && (
            <Button
              variant="outline"
              size="sm"
              className="h-8 shrink-0 gap-1.5 text-xs font-bold cursor-pointer"
              onClick={() => onReturnSale(sale)}
              disabled={busy}
              aria-label={`Trocar ou devolver itens da venda #${sale.id}`}
            >
              <RotateCcw className="h-3.5 w-3.5 text-primary" /> Trocar
            </Button>
          )}
        </div>
      )}

      {/* Fora do menu ⋮ de propósito: ele fica travado na venda de outro operador e
          na que não se edita mais, e corrigir uma resposta vale para as duas. */}
      {!cancelled && (
        <button
          type="button"
          onClick={() => onEditBuyerAnswers(sale)}
          disabled={busy}
          aria-label={`Corrigir as respostas da venda #${sale.id}`}
          className="-mx-1.5 flex min-h-8 max-w-full cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-left text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Pencil aria-hidden className="h-3.5 w-3.5 shrink-0" />
          {describeSaleBuyerAnswers(sale) ?? "Sem respostas do cliente"}
        </button>
      )}
    </div>
  );
}
