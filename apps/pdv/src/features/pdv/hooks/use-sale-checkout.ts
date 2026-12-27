import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { type CompanySettingsDto, type PaymentMethodDto } from "@workspace/api-client-react";
import { describeApiError, round2, splitStoreCredits, toLocalTimestamp } from "@workspace/core";
import { useToast } from "@workspace/ui";
import { useOfflineStore } from "@/stores/use-offline-store";
import { usePdvStore } from "@/stores/use-pdv-store";
import type { CheckoutState } from "@/hooks/use-checkout";
import type { CashRegisterMode } from "@/lib/cash-register-mode";
import { LocalStockError, newClientReference, registerSale, updateSale } from "@/services/sales.service";
import { CREDIT_AWAITING_MESSAGE, isCreditOutcomeUnknown } from "@/services/store-credit-sale";
import { buildSalePayload } from "../lib/build-sale-payload";
import { buildSaleReceipt } from "../lib/build-sale-receipt";
import { voucherFor } from "../lib/cart-reminders";
import { asksFirstPurchase, hasIdentifiedCustomer } from "@/stores/pdv-cart";
import { CUSTOMER_LOYALTY_QUERY_KEY } from "./use-loyalty";
import { usePdvRemindersStore } from "./use-pdv-reminders";
import { useSaleClosing } from "./use-sale-closing";
import { leftoverProblem, useExchangeRefresh, useLeftoverChoice } from "./use-store-credit";
import type { SavedSale } from "../types";

/** O que a tela precisa entregar para o checkout conseguir gravar a venda. */
export interface UseSaleCheckoutParams {
  /** Formas escolhidas, valor recebido e troco — o estado do diálogo. */
  checkout: CheckoutState;
  /** Formas de pagamento em uso (API ou base local), com parcelas e taxas. */
  paymentMethods: PaymentMethodDto[];
  /** Nome de cada forma por ID, para o cupom. */
  paymentMethodNameById: Record<number, string>;
  /** Total da venda, já com os descontos de item e o desconto global. */
  total: number;
  /** Sessão de caixa aberta, ou `null`. */
  sessionId: number | null;
  /** O que as configurações da loja mudam no controle de caixa. */
  mode: CashRegisterMode;
  online: boolean;
  /** A base local existe neste navegador (sem ela não há venda offline). */
  hasLocalDatabase: boolean;
  operatorName: string;
  companySettings: CompanySettingsDto;
  /** Recarrega histórico e resumo — só faz sentido quando a venda chegou ao servidor. */
  onSaleRecorded: () => Promise<void> | void;
  /** Venda encerrada: limpar a busca do balcão. */
  onSaleFinished: () => void;
}

/**
 * Confirmação do pagamento: valida, grava a venda, monta o cupom e abre a tela
 * de encerramento.
 *
 * ## O caminho da venda
 *
 * Com conexão, a venda vai inteira para a API numa requisição atômica. Sem
 * conexão, entra na fila local e o cupom sai com número provisório. Os dois
 * caminhos debitam o estoque local, então a venda seguinte já enxerga o saldo
 * certo. Uma reedição regrava a mesma venda e **exige** conexão — não há como
 * atualizar na fila uma venda que só existe no servidor.
 *
 * ## Ponto de extensão: CRUD de Cupom
 *
 * O cupom é montado por `lib/build-sale-receipt.ts`, uma função pura que recebe
 * a venda gravada e o carrinho. É ali que o CRUD de Cupom entra: o `ReceiptData`
 * devolvido é exatamente o que precisa ser persistido/consultado, e nada depois
 * dele depende de como foi obtido — trocar a montagem local por uma chamada ao
 * serviço de cupom não mexe no fluxo de gravação nem na impressão.
 */
export function useSaleCheckout({
  checkout,
  paymentMethods,
  paymentMethodNameById,
  total,
  sessionId,
  mode,
  online,
  hasLocalDatabase,
  operatorName,
  companySettings,
  onSaleRecorded,
  onSaleFinished,
}: UseSaleCheckoutParams) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [savingSale, setSavingSale] = useState(false);

  const status = usePdvStore((state) => state.status);
  // As linhas da venda vêm de `getSaleLines`, não de `items`: é ele que aloca a
  // promoção e separa o excedente do limite ("6 no preço promocional, 4 no
  // normal"). Gravar `items` cru mandaria ao servidor o preço de tabela de uma
  // venda que o carrinho já tinha mostrado com desconto — a mesma classe de
  // divergência que o cupom causou quando ficou de fora do payload.
  //
  // É a FUNÇÃO que é lida daqui, e não o resultado dela: `getSaleLines()` devolve
  // um array novo a cada chamada, e usá-lo como seletor faria o zustand ver
  // estado novo a cada render e girar em laço.
  const getSaleLines = usePdvStore((state) => state.getSaleLines);
  const globalDiscount = usePdvStore((state) => state.globalDiscount);
  // O cupom precisa vir do store até aqui. Enquanto o payload era montado sem
  // ele, o carrinho exibia o total COM o abatimento (`getTotal` o deriva) e o
  // checkout cobrava esse valor, mas a venda subia com o desconto só do global —
  // total de R$ 15,00 contra R$ 13,50 de pagamentos, e o servidor recusava por
  // soma divergente com o cliente no balcão.
  const coupon = usePdvStore((state) => state.coupon);
  const storeCredits = usePdvStore((state) => state.storeCredits);
  const refreshExchanges = useExchangeRefresh();
  const consumer = usePdvStore((state) => state.consumer);
  const editingSaleId = usePdvStore((state) => state.editingSaleId);
  const finishSale = usePdvStore((state) => state.finishSale);
  const ensureSaleClientReference = usePdvStore((state) => state.ensureSaleClientReference);

  // O pagamento só é inicializado UMA vez por checkout. Sem o guard, qualquer
  // refetch de /PaymentMethods em segundo plano (foco na janela, reconexão
  // invalidando o cache) trocava a identidade do array `paymentMethods`, o
  // efeito rodava de novo e a seleção do operador (cartão, parcelas, divisão,
  // valor recebido) era silenciosamente trocada pela primeira forma da lista.
  const checkoutInitializedRef = useRef(false);

  // Setters de useState têm identidade estável, então declará-los nas deps
  // satisfaz o exhaustive-deps sem reintroduzir o disparo extra que o objeto
  // `checkout` inteiro causaria (ele é recriado a cada render).
  const { setPayments, setSplitPayment, setAmountReceived } = checkout;

  useEffect(() => {
    if (status !== "CHECKOUT") {
      // Saiu do checkout: o próximo abre zerado de novo.
      checkoutInitializedRef.current = false;
      useLeftoverChoice.getState().reset();
      return;
    }

    if (checkoutInitializedRef.current || paymentMethods.length === 0) return;
    checkoutInitializedRef.current = true;

    setPayments([{ paymentMethodId: paymentMethods[0].id, amount: round2(total), installmentNumber: 1 }]);
    setSplitPayment(false);
    setAmountReceived("");
  }, [status, paymentMethods, total, setPayments, setSplitPayment, setAmountReceived]);

  /**
   * Grava a venda com as formas de pagamento escolhidas.
   *
   * As três recusas do começo são checagens de tela: o servidor recusaria as
   * mesmas coisas, mas depois de o operador ter clicado em confirmar com o
   * cliente esperando. A montagem do payload (e o porquê de cada campo) está em
   * `lib/build-sale-payload.ts`.
   */
  const confirmPayment = useCallback(async () => {
    const { payments } = checkout;

    if (mode.saleRequiresSession && !sessionId) {
      toast({
        title: "Caixa fechado",
        description: "Abra o caixa para registrar vendas.",
        variant: "destructive",
      });
      return;
    }
    if (editingSaleId && !online) {
      toast({ title: "Sem conexão para editar", variant: "destructive" });
      return;
    }
    if (!online && !hasLocalDatabase) {
      toast({ title: "Base local indisponível", variant: "destructive" });
      return;
    }
    // O botão já espera a resposta; esta é a rede para o atalho que confirmar
    // sem passar por ele.
    const asked = asksFirstPurchase(consumer, Boolean(editingSaleId));
    const firstPurchase = asked ? (consumer.firstPurchase ?? null) : null;
    if (asked && firstPurchase === null) {
      toast({
        title: "É a primeira compra do cliente?",
        description: "Pergunte ao cliente e marque a resposta antes de confirmar.",
        variant: "destructive",
      });
      return;
    }

    // O vale-troca e o destino da sobra dele. O diálogo já trava o botão; esta é a
    // rede para o atalho que confirmar sem passar por ele.
    const split = splitStoreCredits(usePdvStore.getState().getTotalBeforeCredits(), storeCredits);
    // Vale que cobre tudo aplicado depois de o operador digitar o recebido: não há troco.
    const covered = split.used.length > 0 && split.due === 0;
    const receivedAmount = covered ? 0 : checkout.receivedAmount;
    const change = covered ? 0 : checkout.change;
    const choice = useLeftoverChoice.getState();
    const missing = leftoverProblem(split, choice);
    if (missing) {
      toast({ title: missing, variant: "destructive" });
      return;
    }
    const leftoverRefund =
      split.leftover > 0 && choice.inMoney && choice.paymentMethodId !== null
        ? { paymentMethodId: choice.paymentMethodId, notes: choice.notes }
        : null;

    // Uma leitura só, reusada no payload e no cupom impresso: chamar duas vezes
    // abriria a janela para a promoção virar entre a gravação e a impressão, e o
    // papel do cliente sairia com um preço que a venda não tem.
    const saleLines = getSaleLines();

    const payload = buildSalePayload({
      sessionId,
      consumer,
      globalDiscount,
      items: saleLines,
      payments,
      paymentMethods,
      paymentMethodNameById,
      coupon,
      storeCredits,
      leftoverRefund,
      // Lido do store na hora, e não por seletor: é o instante do PRIMEIRO item,
      // e é contra ele — não contra o pagamento, que acontece minutos depois —
      // que o servidor confere se a promoção ainda valia.
      promotionReferenceAt: usePdvStore.getState().promotionInstant,
      firstPurchase,
    });

    setSavingSale(true);
    try {
      // Os dois caminhos são normalizados no mesmo formato para que o cupom e o
      // aviso não precisem se ramificar: a reedição devolve o `SaleDto` da API, o
      // registro devolve o resultado do PDV (que pode ter ficado na fila).
      const saved: SavedSale = editingSaleId
        ? await updateSale(editingSaleId, payload).then((sale) => ({
            receiptNumber: sale.id as number | string,
            createdAt: sale.createdAt,
            total: sale.total,
            notes: sale.notes,
            customerDocument: sale.customerDocument ?? null,
            offline: false,
            loyalty: sale.loyalty ?? null,
            clientReference: null,
          }))
        : await registerSale(payload, {
            offline: !online,
            // A chave é do CHECKOUT, não da tentativa: gerada no primeiro
            // clique e reutilizada nas retentativas, para que um reenvio após
            // um 502/504 (com a venda já gravada no servidor) seja reconhecido
            // como duplicado em vez de virar uma segunda venda. `finishSale`
            // e o descarte da venda é que a liberam.
            clientReference: ensureSaleClientReference(newClientReference),
          }).then((sale) => ({
            receiptNumber: sale.receiptNumber,
            createdAt: sale.occurredAt,
            total: sale.total,
            notes: sale.notes,
            customerDocument: null as string | null,
            offline: sale.offline,
            loyalty: sale.loyalty,
            clientReference: sale.clientReference,
            leftoverCredit: sale.leftoverCredit,
          }));

      // Uma venda que ficou na fila não mudou nada no servidor; recarregar o
      // histórico ali só geraria requisição condenada a falhar.
      if (!saved.offline) {
        await onSaleRecorded();
        await queryClient.invalidateQueries({ queryKey: ["pdv-products"] });
        if (split.used.length > 0) await refreshExchanges();
      } else {
        // É o contador que mostra "Fila offline" no topo. A venda também cai na
        // fila com a conexão de pé, por uma falha de segundos, e sem isto ela
        // ficava sem aviso nenhum na tela.
        void useOfflineStore.getState().refreshCounts();
      }

      // ─── Ponto de extensão: CRUD de Cupom ───────────────────────────────
      // A venda já existe daqui para baixo. O cupom é um artefato dela, e é
      // este objeto que o futuro CRUD vai gravar e reler.
      const receipt = buildSaleReceipt({
        saved,
        items: saleLines,
        payments,
        paymentMethodNameById,
        globalDiscount,
        coupon,
        storeCredits,
        operatorName,
        consumerDocument: consumer.document,
        receivedAmount,
        change,
        isReedition: Boolean(editingSaleId),
        companySettings,
      });

      // A tela de encerramento (06/12/2026) substitui o aviso que sumia, a
      // impressão automática e o cartão digital avulso: tudo o que a venda
      // rendeu aparece nela, e o comprovante sai pelos botões dela. Lida antes
      // do `finishSale`, que zera o cliente do carrinho.
      const identified = hasIdentifiedCustomer(consumer);
      useSaleClosing.getState().show({
        receipt,
        receiptNumber: saved.receiptNumber,
        total: saved.total,
        change,
        offline: saved.offline,
        clientReference: saved.clientReference ?? null,
        reedition: Boolean(editingSaleId),
        customer: identified
          ? {
              id: consumer.customerId,
              name: consumer.newCustomer?.name ?? consumer.name,
              phone: consumer.phone || consumer.newCustomer?.phone || null,
            }
          : null,
        loyalty: identified ? (saved.loyalty ?? null) : null,
        leftoverCredit: saved.leftoverCredit ?? null,
        refundedAmount: leftoverRefund ? split.leftover : 0,
        // O vale conta o total gravado, o que o cliente pagou; com ou sem
        // cliente, porque o vale não pede cadastro. Reedição não entrega vale.
        voucher: editingSaleId
          ? null
          : voucherFor(usePdvRemindersStore.getState().reminders, saved.total, toLocalTimestamp()),
      });
      // O cartão em cache sai, para a próxima identificação ler os carimbos de agora.
      queryClient.removeQueries({ queryKey: [CUSTOMER_LOYALTY_QUERY_KEY] });

      finishSale();
      setPayments([]);
      setAmountReceived("");
      onSaleFinished();
    } catch (error) {
      // A venda offline foi recusada pela conferência da base local. A mesma regra
      // vale no servidor, então deixar passar só adiaria o "não" para a
      // sincronização — com o cliente já fora da loja.
      if (error instanceof LocalStockError) {
        toast({
          title: "Estoque insuficiente na base local",
          description: error.shortages
            .map((item) => `${item.productName}: pedido ${item.requested}, disponível ${item.available}`)
            .join(" · "),
          variant: "destructive",
          duration: 8000,
        });
        return;
      }

      const { creditAwaiting, setCreditAwaiting } = usePdvStore.getState();
      const unknown = Boolean(payload.storeCredit) && isCreditOutcomeUnknown(error, creditAwaiting);
      setCreditAwaiting(unknown);

      toast({
        title: unknown ? "Sem resposta do servidor" : "Não foi possível registrar a venda",
        description: unknown ? CREDIT_AWAITING_MESSAGE : describeApiError(error),
        error,
        variant: "destructive",
        duration: 6000,
      });
    } finally {
      setSavingSale(false);
    }
  }, [
    checkout,
    companySettings,
    consumer,
    coupon,
    editingSaleId,
    ensureSaleClientReference,
    finishSale,
    getSaleLines,
    globalDiscount,
    hasLocalDatabase,
    mode,
    onSaleFinished,
    onSaleRecorded,
    online,
    operatorName,
    paymentMethodNameById,
    paymentMethods,
    queryClient,
    refreshExchanges,
    sessionId,
    setAmountReceived,
    setPayments,
    storeCredits,
    toast,
  ]);

  return {
    /** A gravação está em andamento — o diálogo de checkout trava o botão. */
    savingSale,
    confirmPayment,
  };
}
