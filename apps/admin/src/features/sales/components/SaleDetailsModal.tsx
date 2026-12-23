import React from "react";
import { Ban, Loader2, Pencil, Printer, Receipt, RotateCcw } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui";
import { Badge } from "@workspace/ui";
import { Button } from "@workspace/ui";
import { computeSaleDiscountTotal, formatCurrency, formatDate, round2, toDateKey } from "@workspace/core";
import {
  PAYMENT_STATUS,
  enumCode,
  saleCancellationBlock,
  useGetSaleDetails,
  type SaleDto,
} from "@workspace/api-client-react";
import { SaleExchanges } from "./SaleExchanges";
import { SaleItemsTable, type SaleDetailsItem } from "./SaleItemsTable";

/** Uma forma de pagamento da venda, das duas origens. */
type SaleDetailsPayment = {
  id: number;
  paymentMethodId: number;
  paymentMethodName?: string | null;
  amount: number | null;
};

/**
 * A venda no recorte que o modal desenha — o `SaleDto` da API e a
 * `EnrichedSale` da listagem cabem nele. Estrutural pelo mesmo motivo dos
 * itens: quem abre o modal a partir de outra tela (a aba Vendas do produto) não
 * tem a venda enriquecida em mãos, só o id.
 */
export type SaleDetailsSale = {
  id: number;
  createdAt: string;
  total: number;
  discount: number;
  /** Quanto foi pago com vale-troca; já está dentro de `discount`. */
  storeCreditDiscount?: number;
  notes?: string | null;
  customerName?: string | null;
  customerDocument?: string | null;
  customer?: { name?: string | null } | null;
  userName?: string | null;
  paymentMethodId?: number | null;
  paymentMethodName?: string | null;
  payments?: SaleDetailsPayment[];
  items?: SaleDetailsItem[];
};

type SaleDetailsModalProps = {
  /** Visibility status of the modal */
  open: boolean;
  /** Callback triggered when visibility status changes */
  onOpenChange: (open: boolean) => void;
  /**
   * A venda a exibir, quando quem abre já a tem (a listagem de Vendas): o
   * cabeçalho aparece na hora, e o detalhe da API completa itens e pagamentos.
   */
  saleToView?: SaleDetailsSale | null;
  /**
   * Só o id, quando quem abre não tem a venda em mãos (a aba Vendas do
   * produto). O modal busca tudo na API e mostra o carregamento até chegar.
   * Ignorado quando `saleToView` veio.
   */
  saleId?: number | null;
  /** Map of payment methods names */
  paymentMethodById?: Record<number, string>;
  /**
   * Reimpressão do cupom. Opcional: fora da tela de Vendas ninguém tem a
   * cadeia do cupom montada, e o botão simplesmente não aparece.
   */
  onPrintReceipt?: (id: number) => void;
  /** Active sale ID having its receipt printed, or null */
  printingSaleId?: number | null;
  /**
   * Abre a correção da venda (data, cliente, observação e pagamento, 06/10/2026).
   * Opcional: só a tela de Vendas corrige. Recebe a venda COMPLETA da API — as
   * formas de pagamento precisam voltar com parcelas e taxa.
   */
  onEdit?: (sale: SaleDto) => void;
  /**
   * Abre o cancelamento (com motivo) — venda registrada não se exclui, no máximo
   * se cancela (06/10/2026). Opcional como a correção.
   */
  onCancelSale?: (sale: SaleDto) => void;
  /** Abre a troca ou devolução de itens. Opcional como as outras ações. */
  onReturnSale?: (saleId: number) => void;
};

/** Sem forma cadastrada em mãos, o nome vem da própria venda. */
const SEM_FORMAS: Record<number, string> = {};

/**
 * SaleDetailsModal
 *
 * Dialog component showing purchase details and transaction aggregates.
 */
export function SaleDetailsModal({
  open,
  onOpenChange,
  saleToView = null,
  saleId = null,
  paymentMethodById = SEM_FORMAS,
  onPrintReceipt,
  printingSaleId = null,
  onEdit,
  onCancelSale,
  onReturnSale,
}: SaleDetailsModalProps) {
  const id = saleToView?.id ?? saleId ?? null;
  const { data: saleDetails, isLoading: loadingDetails } = useGetSaleDetails(open && id ? id : undefined);

  // O detalhe da API é a fonte mais completa; a venda da listagem segura o
  // cabeçalho enquanto ele não chega.
  const sale: SaleDetailsSale | null = saleDetails ?? saleToView;
  const items: SaleDetailsItem[] = saleDetails?.items ?? saleToView?.items ?? [];
  const payments: SaleDetailsPayment[] = saleDetails?.payments ?? saleToView?.payments ?? [];

  /** Subtotal LÍQUIDO: a soma dos itens ao preço praticado. É a base do lucro. */
  const itemsSubtotal = items.reduce((sum, item) => sum + (item.subtotal ?? 0), 0);

  /**
   * Subtotal BRUTO, a preço de tabela. É o que o rodapé mostra: com o desconto
   * de item somado na linha "Desconto", a conta só fecha de cima para baixo se
   * o subtotal for o de antes de qualquer abatimento (22,00 − 2,00 = 20,00).
   */
  const grossSubtotal = round2(
    items.reduce((sum, item) => sum + (item.unitPrice + Math.max(0, item.discount ?? 0)) * item.quantity, 0),
  );

  /**
   * Quanto da venda foi serviço cobrado na linha, e não produto.
   *
   * Sai em linha própria no rodapé porque ele já está dentro do subtotal bruto
   * acima — a linha não soma nem subtrai nada, ela DISCRIMINA. Sem ela, o
   * acréscimo se confunde com preço de produto exatamente como se confundiria se
   * nunca tivesse ganhado coluna.
   */
  const surchargeTotal = round2(
    items.reduce((sum, item) => sum + Math.max(0, item.surcharge ?? 0) * item.quantity, 0),
  );
  const totalCost = items.reduce((sum, item) => sum + (item.totalCost ?? 0), 0);
  const hasCost = items.some((item) => item.totalCost != null);

  /**
   * Tudo o que foi abatido: desconto de item, da venda e cupom. `discount` do
   * cabeçalho sozinho não inclui o desconto de item — ele já saiu do preço
   * gravado — e o modal dizia "sem desconto" para a venda remarcada só no item.
   * É a mesma conta do histórico e do cupom do PDV.
   */
  const creditTotal = sale?.storeCreditDiscount ?? 0;
  // O vale-troca é pagamento, e não desconto: sai em linha própria.
  const discountTotal = round2(
    computeSaleDiscountTotal({ discount: sale?.discount ?? 0, items }) - creditTotal,
  );
  const cancelled = saleDetails
    ? enumCode(saleDetails.paymentStatus, PAYMENT_STATUS) === PAYMENT_STATUS.Cancelled
    : false;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col border-border/50 bg-card sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-display">
            <Receipt className="h-5 w-5 text-primary" /> Detalhes da Venda #{id?.toString().padStart(4, "0")}
          </DialogTitle>
        </DialogHeader>
        {/* Só com o id em mãos o cabeçalho ainda não existe: a espera é da venda inteira. */}
        {!sale && loadingDetails && (
          <div className="flex items-center justify-center py-12" data-testid="sale-details-loading">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}
        {sale && (
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto py-4 pr-2">
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground">Data</p>
                <p className="mt-1 font-medium">{formatDate(sale.createdAt)}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground">Consumidor</p>
                <p className="mt-1 font-medium">
                  {sale.customerName || sale.customer?.name || "Consumidor Final"}
                </p>
                {sale.customerDocument && (
                  <p className="font-mono text-xs text-muted-foreground">{sale.customerDocument}</p>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground">Operador</p>
                <p className="mt-1 font-medium">
                  {sale.userName || <span className="text-muted-foreground">Não informado</span>}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground">Pagamento</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {payments.length > 0 ? (
                    payments.map((payment) => (
                      <Badge key={payment.id} variant="secondary">
                        {payment.paymentMethodName || paymentMethodById[payment.paymentMethodId] || "—"}
                        {payments.length > 1 && payment.amount != null && (
                          <span className="ml-1 opacity-70">{formatCurrency(payment.amount)}</span>
                        )}
                      </Badge>
                    ))
                  ) : (
                    <Badge variant="secondary">
                      {sale.paymentMethodName ||
                        (sale.paymentMethodId ? paymentMethodById[sale.paymentMethodId] : null) ||
                        "Não informado"}
                    </Badge>
                  )}
                </div>
              </div>
              {sale.notes && (
                <div className="col-span-2 mt-2 rounded-r border-l-2 border-primary/50 bg-primary/5 py-1 pl-3">
                  <p className="text-xs text-muted-foreground">Observação</p>
                  <p className="italic">{sale.notes}</p>
                </div>
              )}
            </div>

            <SaleItemsTable items={items} loading={loadingDetails} />

            <div className="flex flex-col gap-2 rounded-xl border border-border/50 bg-background/50 p-4 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal Itens</span>
                {/* Sem os itens em mãos (detalhe ainda carregando), o único
                    desconto conhecido é o do cabeçalho — e a conta fecha do
                    mesmo jeito: total + cabeçalho − cabeçalho. */}
                <span>{formatCurrency(items.length > 0 ? grossSubtotal : sale.total + sale.discount)}</span>
              </div>
              {/* DISCRIMINA, não soma: o acréscimo já está dentro do subtotal
                  logo acima. Por isso "dos quais" e não um "+" — um sinal ali
                  faria a coluna deixar de fechar de cima para baixo. */}
              {surchargeTotal > 0 && (
                <div className="flex justify-between text-amber-500">
                  <span>dos quais acréscimo em itens</span>
                  <span>{formatCurrency(surchargeTotal)}</span>
                </div>
              )}
              {discountTotal > 0 && (
                <div className="flex justify-between text-destructive">
                  <span>Desconto</span>
                  <span>-{formatCurrency(discountTotal)}</span>
                </div>
              )}
              {creditTotal > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Vale-troca</span>
                  <span>-{formatCurrency(creditTotal)}</span>
                </div>
              )}
              {hasCost && items.length > 0 && (
                <>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Custo dos itens</span>
                    <span>{formatCurrency(totalCost)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Lucro</span>
                    <span>{formatCurrency(itemsSubtotal - totalCost)}</span>
                  </div>
                </>
              )}
              <div className="mt-1 flex justify-between border-t border-border/50 pt-2 text-lg font-bold text-primary">
                <span>Total</span>
                <span>{formatCurrency(sale.total)}</span>
              </div>
            </div>

            {saleDetails && <SaleExchanges sale={saleDetails} />}
          </div>
        )}
        <DialogFooter className="gap-2 sm:justify-between">
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap">
            {onReturnSale && saleDetails && !cancelled && (
              <Button variant="outline" onClick={() => onReturnSale(saleDetails.id)}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Trocar ou devolver
              </Button>
            )}
            {onCancelSale &&
              saleDetails &&
              saleCancellationBlock(saleDetails, toDateKey(new Date())) === null && (
                <Button
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  onClick={() => onCancelSale(saleDetails)}
                >
                  <Ban className="mr-2 h-4 w-4" />
                  Cancelar venda
                </Button>
              )}
            {onEdit && saleDetails && !cancelled && (
              <Button variant="outline" onClick={() => onEdit(saleDetails)}>
                <Pencil className="mr-2 h-4 w-4" />
                Corrigir venda
              </Button>
            )}
            {onPrintReceipt ? (
              <Button
                variant="outline"
                disabled={!sale || printingSaleId === sale.id}
                onClick={() => sale && onPrintReceipt(sale.id)}
              >
                {sale && printingSaleId === sale.id ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Printer className="mr-2 h-4 w-4" />
                )}
                Imprimir cupom
              </Button>
            ) : (
              <span />
            )}
          </div>
          <Button onClick={() => onOpenChange(false)}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
