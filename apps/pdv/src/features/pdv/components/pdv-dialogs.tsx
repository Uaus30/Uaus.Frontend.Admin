import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type {
  CashRegisterSessionDto,
  CashRegisterSessionSummaryDto,
  SaleDto,
} from "@workspace/api-client-react";
import { CheckoutDialog } from "@/components/checkout-dialog";
import { DiscountDialog } from "@/components/discount-dialog";
import { SalesHistoryDialog } from "@/components/sales-history-dialog";
import { HeldSalesDialog } from "@/components/held-sales-dialog";
import { StockWriteOffDialog } from "@/components/stock-write-off-dialog";
import { OpenCashRegisterDialog, CloseCashRegisterDialog } from "@/components/cash-register-dialogs";
import { PerformanceDialog } from "@/components/performance-dialog";
import { asksFirstPurchase, usePdvStore } from "@/stores/use-pdv-store";
import type { CheckoutState } from "@/hooks/use-checkout";
import type { CashRegisterMode } from "@/lib/cash-register-mode";
import { useCouponDialog } from "../hooks/use-coupon";
import type { PdvDialogs as PdvDialogControls } from "../hooks/use-pdv-dialogs";
import type { useSaleHistoryActions } from "../hooks/use-sale-history-actions";
import { BuyerAnswersDialog } from "./buyer-answers-dialog";
import { CancelSaleDialog } from "./cancel-sale-dialog";
import { ConfirmDiscardDialog } from "./confirm-discard-dialog";
import { CartWriteOffDialog } from "./cart-write-off-dialog";
import { CouponDialog } from "./coupon-dialog";
import { CustomerDialog } from "./customer-dialog";
import { LoyaltyOfferDialog } from "./loyalty-offer-dialog";
import { LoyaltyStatementDialog } from "./loyalty-statement-dialog";
import { useLoyaltySync } from "../hooks/use-loyalty";
import type { IdentifiedSalesCount } from "../lib/identified-sales";
import { PreferencesDialog } from "./preferences-dialog";
import { ReceiptShareDialog } from "./receipt-share-dialog";
import { SaleClosingDialog } from "./sale-closing-dialog";
import { SaleReturnDialog } from "./sale-return-dialog";
import { StoreCreditRefundDialog } from "./store-credit-refund-dialog";
import { useBuyerAnswersDialog } from "../hooks/use-buyer-answers";
import { useSaleReturnDialog } from "../hooks/use-store-credit";

type PdvDialogsProps = {
  /** Devolve o cursor à busca de produto quando a tela de encerramento fecha. */
  onClosingClosed?: () => void;
  /** O que foi bipado ou digitado com a tela de encerramento aberta vai para a busca. */
  onTypeAhead: (text: string, submit: boolean) => void;
  /** Vendas com cliente identificado no período, para o Desempenho. */
  identifiedSales?: IdentifiedSalesCount | null;
  /** "Neste turno" ou "Hoje", conforme a loja controla caixa. */
  identifiedPeriodLabel?: string;
  dialogs: PdvDialogControls;
  checkout: CheckoutState;
  /** Uma venda está sendo gravada — o botão de confirmar trava. */
  savingSale: boolean;
  onConfirmPayment: () => void;
  /** Ações sobre vendas já registradas, vindas de `useSaleHistoryActions`. */
  history: ReturnType<typeof useSaleHistoryActions>;
  /** Sessão de caixa e o que o fechamento precisa saber. */
  register: {
    mode: CashRegisterMode;
    session: CashRegisterSessionDto | null;
    sessionId: number | null;
    summary: CashRegisterSessionSummaryDto | null;
    loadingSession: boolean;
    /** Vendas do DIA da loja — o que o histórico do balcão lista. */
    todaySales: SaleDto[];
    loadingTodaySales: boolean;
    /** Recarrega as vendas; o histórico chama toda vez que abre. */
    refreshSales: () => Promise<void> | void;
    /** Vendas guardadas localmente, avisadas no histórico. */
    queuedSalesCount: number;
    onOpenRegister: (openingBalance: number, notes: string) => Promise<boolean>;
    onCloseRegister: (countedAmount: number, notes?: string) => Promise<unknown>;
    onLeaveWithoutSession: () => void;
    isCloseOpen: boolean;
    setCloseOpen: (open: boolean) => void;
    /** Operador logado — o histórico só deixa cada um alterar as próprias vendas. */
    currentUserId: number | null;
  };
  /** Relatório do turno, acionado de dentro do histórico. */
  report: { printingReport: boolean; printReport: () => Promise<void> };
  /** Venda retomada da fila de espera. */
  onHeldSaleResumed: Parameters<typeof HeldSalesDialog>[0]["onResumed"];
  /** O store pausou uma venda para abrir espaço na fila. */
  onHeldToMakeRoom: () => void;
  /** Celular: o checkout ganha a barra de confirmar presa ao pé. */
  compact?: boolean;
};

/**
 * Todos os modais do PDV, num lugar só.
 *
 * Eles ficam fora do fluxo da tela — nenhum ocupa espaço até ser aberto —, mas
 * espalhados pelo corpo da página escondiam o layout de verdade (cabeçalho,
 * busca, carrinho) no meio de duzentas linhas de diálogo.
 *
 * O que dá para ler do store é lido aqui, e não recebido por prop: assim uma
 * mudança de carrinho re-renderiza este bloco, e não a tela inteira.
 */
export function PdvDialogs({
  onClosingClosed,
  onTypeAhead,
  identifiedSales = null,
  identifiedPeriodLabel = "Hoje",
  dialogs,
  checkout,
  savingSale,
  onConfirmPayment,
  history,
  register,
  report,
  onHeldSaleResumed,
  onHeldToMakeRoom,
  compact = false,
}: PdvDialogsProps) {
  const queryClient = useQueryClient();

  const status = usePdvStore((state) => state.status);
  const items = usePdvStore((state) => state.items);
  const globalDiscount = usePdvStore((state) => state.globalDiscount);
  const consumer = usePdvStore((state) => state.consumer);
  const setConsumer = usePdvStore((state) => state.setConsumer);
  const setFirstPurchase = usePdvStore((state) => state.setFirstPurchase);
  const editingSale = usePdvStore((state) => state.editingSaleId !== null);
  const backToSelling = usePdvStore((state) => state.backToSelling);
  const applyGlobalDiscount = usePdvStore((state) => state.applyGlobalDiscount);
  const applyItemDiscount = usePdvStore((state) => state.applyItemDiscount);
  const subtotal = usePdvStore((state) => state.getSubtotal());
  const total = usePdvStore((state) => state.getTotal());

  // O diálogo do cupom é aberto pelo resumo da venda (componente irmão) e pelo
  // atalho de teclado; o estado vem de um store para não atravessar a página.
  // O prêmio do cartão fidelidade acompanha o cliente da venda (entra sozinho,
  // sai com a troca de cliente). Aqui porque este componente vive a tela toda.
  useLoyaltySync();

  const couponDialogOpen = useCouponDialog((state) => state.open);
  const setCouponDialogOpen = useCouponDialog((state) => state.setOpen);

  // A baixa pelo carrinho (06/12/2026) é um desvio do pagamento: troca a tela
  // dele e some junto com ele. O ajuste no render, e não num efeito, evita um
  // quadro com a tela da baixa aberta sobre um carrinho que já saiu do checkout.
  const [writeOffMode, setWriteOffMode] = useState(false);
  const inCheckout = status === "CHECKOUT";
  if (writeOffMode && !inCheckout) setWriteOffMode(false);

  return (
    <>
      <CheckoutDialog
        open={inCheckout && !writeOffMode}
        onOpenChange={(open) => !open && backToSelling()}
        consumer={consumer}
        setConsumer={setConsumer}
        total={total}
        checkout={checkout}
        savingSale={savingSale}
        onConfirmPayment={onConfirmPayment}
        asksFirstPurchase={asksFirstPurchase(consumer, editingSale)}
        onFirstPurchaseChange={setFirstPurchase}
        // Reedição não vira baixa: a venda já existe, e cancelá-la é outro caminho.
        onRegisterWriteOff={editingSale ? undefined : () => setWriteOffMode(true)}
        compact={compact}
      />

      {/* Aberta de dois jeitos: pelo pagamento (`writeOffMode`, volta ao
          pagamento) e pelo botão BAIXA das Ações da venda (volta à venda, que
          nunca saiu do lugar — por isso fechar não chama `backToSelling`). */}
      <CartWriteOffDialog
        open={(inCheckout && writeOffMode) || dialogs.cartWriteOff.open}
        backLabel={dialogs.cartWriteOff.open ? "Voltar à venda" : "Voltar ao pagamento"}
        onBack={() => {
          setWriteOffMode(false);
          if (dialogs.cartWriteOff.open) {
            dialogs.cartWriteOff.setOpen(false);
            onClosingClosed?.();
          }
        }}
        onClose={() => {
          setWriteOffMode(false);
          if (dialogs.cartWriteOff.open) {
            dialogs.cartWriteOff.setOpen(false);
            onClosingClosed?.();
          } else {
            backToSelling();
          }
        }}
        onDone={() => {
          dialogs.cartWriteOff.setOpen(false);
          onClosingClosed?.();
        }}
      />

      {/* O comprovante no celular, pelo WhatsApp: aberto por `useReceiptPrinter`
          onde o balcão imprimiria. */}
      <ReceiptShareDialog onTypeAhead={onTypeAhead} onClosed={onClosingClosed} />

      <DiscountDialog
        open={dialogs.discount.open}
        onOpenChange={dialogs.discount.setOpen}
        // Sempre o desconto da venda: o desconto por item é aplicado digitando o
        // preço direto na linha do carrinho, e o modo "item" deste diálogo não
        // tem hoje quem o acione.
        target={{ type: "global" }}
        globalDiscount={globalDiscount}
        items={items}
        subtotal={subtotal}
        applyGlobalDiscount={applyGlobalDiscount}
        applyItemDiscount={applyItemDiscount}
      />

      <CouponDialog open={couponDialogOpen} onOpenChange={setCouponDialogOpen} />

      {/* Cliente da venda (F2, botão do carrinho e checkout). Lê os stores sozinho. */}
      <CustomerDialog />
      {/* "Quer participar do cartão fidelidade?", no FINALIZAR (10/12/2026). */}
      <LoyaltyOfferDialog />

      {/* Depois de toda venda: troco, agradecimento, cartão fidelidade e
          comprovante pelos botões (06/12/2026). */}
      <SaleClosingDialog onClosed={onClosingClosed} onTypeAhead={onTypeAhead} />
      <LoyaltyStatementDialog />

      <SalesHistoryDialog
        open={dialogs.salesHistory.open}
        onOpenChange={dialogs.salesHistory.setOpen}
        queuedSalesCount={register.queuedSalesCount}
        loadingSales={register.loadingTodaySales}
        sales={register.todaySales}
        usesCashRegister={register.mode.usesCashRegister}
        currentUserId={register.currentUserId}
        busySaleId={history.busySaleId}
        printingReport={report.printingReport}
        onRefresh={register.refreshSales}
        onPrintSaleReceipt={history.printSaleReceipt}
        onEditSale={history.editSale}
        onCancelSale={history.cancelSale}
        onReturnSale={(sale) => useSaleReturnDialog.getState().show(sale.id)}
        onEditBuyerAnswers={(sale) => useBuyerAnswersDialog.getState().show(sale)}
        onPrintSalesReport={report.printReport}
      />

      <PreferencesDialog open={dialogs.preferences.open} onOpenChange={dialogs.preferences.setOpen} />

      <ConfirmDiscardDialog
        open={history.isConfirmDiscardOpen}
        onOpenChange={history.setIsConfirmDiscardOpen}
        onConfirm={history.confirmDiscardAndEdit}
      />

      <CancelSaleDialog
        sale={history.pendingSaleToCancel}
        paymentMethods={checkout.paymentMethods}
        onDismiss={history.dismissCancelSale}
        onConfirm={(refundPaymentMethodId) => void history.confirmCancelSale(refundPaymentMethodId)}
      />

      {/* Corrigir "primeira compra?" e "quem comprou?" pelo histórico (23/12/2026). */}
      <BuyerAnswersDialog />

      {/* Trocas e devoluções (22/12/2026): a devolução sai do histórico, e o vale
          sem produto no carrinho volta em dinheiro. */}
      <SaleReturnDialog
        onChanged={register.refreshSales}
        onUseNow={() => dialogs.salesHistory.setOpen(false)}
      />
      <StoreCreditRefundDialog paymentMethods={checkout.paymentMethods} onRefunded={register.refreshSales} />

      {/* BAIXA DE ESTOQUE pelo menu, com busca própria. A do carrinho é a
          `CartWriteOffDialog`, aberta pelo pagamento. */}
      <StockWriteOffDialog
        open={dialogs.stockWriteOff.open}
        onOpenChange={dialogs.stockWriteOff.setOpen}
        onRegistered={async () => {
          await queryClient.invalidateQueries({ queryKey: ["pdv-products"] });
        }}
      />

      <OpenCashRegisterDialog
        requiresOpenSession={register.mode.requiresOpenSession}
        sessionId={register.sessionId}
        loadingSession={register.loadingSession}
        onOpenRegister={register.onOpenRegister}
        onLogout={register.onLeaveWithoutSession}
      />

      <CloseCashRegisterDialog
        open={register.isCloseOpen}
        onOpenChange={register.setCloseOpen}
        summary={register.summary}
        session={register.session}
        onCloseRegister={register.onCloseRegister}
      />

      <PerformanceDialog
        open={dialogs.performance.open}
        onOpenChange={dialogs.performance.setOpen}
        identifiedSales={identifiedSales}
        identifiedPeriodLabel={identifiedPeriodLabel}
      />

      <HeldSalesDialog
        open={dialogs.heldSales.open}
        onOpenChange={dialogs.heldSales.setOpen}
        onResumed={onHeldSaleResumed}
        onHeldToMakeRoom={onHeldToMakeRoom}
      />
    </>
  );
}
