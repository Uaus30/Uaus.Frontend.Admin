import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDebounce } from "@workspace/ui";
import {
  useGetSales,
  useGetPaymentMethods,
  useGetCompanySettings,
  cancelSale,
  getGetProductSalesQueryKey,
  getGetSaleDetailsQueryKey,
  getGetSalesQueryKey,
  getGetStoreCreditsQueryKey,
  PAYMENT_STATUS,
  enumCode,
  type SaleDto,
} from "@workspace/api-client-react";
import { buildReceiptFromSale, printReceipt, resolveStoreInfo } from "@workspace/receipt";
import { useToast } from "@workspace/ui";
import { describeApiError } from "@workspace/core";
import { getEnumOptions } from "@/services/core";
import { orderCatalogByName } from "@/lib/select-options";

import { getSaleItems } from "@/services/sales.service";
import { usePageInRange, useScreenPage, useScreenState } from "@/hooks/use-screen-state";
import type { EnrichedSale, SaleToCancel } from "../types";
import { useAllCustomers } from "@/hooks/use-catalog";
import { cancelClosedPeriodNotice, closedPeriodToast } from "../lib/closed-periods";
import { useClosingFor } from "./useClosingFor";
import { useNewSaleDraft } from "./useNewSaleDraft";

/**
 * Itens por página do histórico de vendas.
 *
 * Constante em vez de literal porque o rodapé precisa do MESMO número para
 * derivar o total de páginas: enquanto ele era `15` no hook e `15` de reserva
 * na tabela, mudar um dos dois desalinhava a contagem sem quebrar nada visível.
 */
export const SALES_PAGE_SIZE = 15;

/**
 * useSales
 *
 * Hook customizado para gerenciar a listagem, detalhamento de vendas,
 * a reimpressão e o cancelamento. O rascunho da Nova venda mora no `useNewSaleDraft`
 * (06/10/2026), e a correção da venda no `useEditSaleHeader`.
 */
export function useSales() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [viewSaleId, setViewSaleId] = useState<number | null>(null);
  const [search, setSearch] = useScreenState("sales.search", "");
  const debouncedSearch = useDebounce(search, 300);
  const [startDate, setStartDate] = useScreenState("sales.startDate", "");
  const [endDate, setEndDate] = useScreenState("sales.endDate", "");
  const [paymentMethodFilter, setPaymentMethodFilter] = useScreenState<string>("sales.paymentMethod", "all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useScreenState<string>("sales.paymentStatus", "all");
  const [returnFilter, setReturnFilter] = useScreenState<string>("sales.return", "all");
  // A venda com a troca ou devolução aberta (22/12/2026).
  const [saleToReturn, setSaleToReturn] = useState<number | null>(null);

  const [page, setPage] = useScreenPage("sales.page", [debouncedSearch]);

  // Query: Busca vendas paginadas com filtros
  // O backend compara `CreatedAt <= endDate` com hora; enviar só "yyyy-MM-dd"
  // (meia-noite) excluiria o último dia inteiro do período. O fim do dia vai no
  // fuso LOCAL, sem toISOString (ver docs/fuso-horario.md do backend).
  const { data: salesPage, isLoading } = useGetSales({
    search: debouncedSearch.trim() || undefined,
    startDate: startDate || undefined,
    endDate: endDate ? `${endDate}T23:59:59` : undefined,
    paymentMethodId: paymentMethodFilter !== "all" ? Number(paymentMethodFilter) : undefined,
    paymentStatus: paymentStatusFilter !== "all" ? Number(paymentStatusFilter) : undefined,
    returnFilter: returnFilter !== "all" ? Number(returnFilter) : undefined,
    page,
    limit: SALES_PAGE_SIZE,
  });
  usePageInRange(page, setPage, salesPage?.totalPages);

  // Query: Carrega formas de pagamento cadastradas
  const { data: dbPaymentMethodsData } = useGetPaymentMethods({ page: 1, size: 100 });
  // Alfabética, como todo select do admin. O PDV é outra história: lá os
  // botões seguem a ORDEM DE CADASTRO (regra 12 do README do PDV), porque a
  // posição de cada forma é decorada pelo operador.
  const dbPaymentMethods = useMemo(
    () => orderCatalogByName(dbPaymentMethodsData?.data ?? []),
    [dbPaymentMethodsData?.data],
  );

  // Query: Identidade da loja para o cabeçalho do cupom reimpresso. Compartilha
  // a COMPANY_SETTINGS_QUERY_KEY com a tela de configurações — salvar lá já
  // invalida aqui. Enquanto (ou se) a leitura não chega, `resolveStoreInfo`
  // imprime os padrões embutidos.
  const { data: companySettings } = useGetCompanySettings();

  // Query: Carrega todos os clientes para o select do checkout
  const { data: customers = [] } = useAllCustomers();

  // Query: Carrega enums de status de pagamento
  const { data: paymentStatuses = [] } = useQuery({
    queryKey: ["payment-status-options"],
    queryFn: () => getEnumOptions("/Sales/enums/payment-status"),
  });

  // Mapeador de métodos de pagamento por ID
  const paymentMethodById = useMemo(
    () => Object.fromEntries(dbPaymentMethods.map((item) => [item.id, item.name])),
    [dbPaymentMethods],
  );

  // Lista de vendas enriquecida com cliente
  const saleDetails = useMemo<EnrichedSale[]>(() => {
    if (!salesPage) return [];
    const customersById = new Map(customers.map((item) => [item.id, item]));
    return salesPage.data.map((sale) => ({
      ...sale,
      customer: sale.customerId ? (customersById.get(sale.customerId) ?? null) : null,
      items: [],
    })) as EnrichedSale[];
  }, [customers, salesPage]);

  // A venda aberta para cancelar (com motivo) — venda registrada não se exclui.
  const [saleToCancel, setSaleToCancel] = useState<SaleToCancel | null>(null);
  const [cancellingSaleId, setCancellingSaleId] = useState<number | null>(null);
  // Venda de mês com fechamento: cancelar o deixa desatualizado — avisa antes e
  // depois (decisão do dono, 06/10/2026). A data da API é cortada da string.
  const closingFor = useClosingFor();
  const cancelClosing = saleToCancel ? closingFor(saleToCancel.createdAt.slice(0, 10)) : null;
  const [printingSaleId, setPrintingSaleId] = useState<number | null>(null);
  // A venda aberta para correção (a venda COMPLETA da API, com as formas).
  const [saleToEdit, setSaleToEdit] = useState<SaleDto | null>(null);

  const newSale = useNewSaleDraft(dbPaymentMethods, () => setCreateModalOpen(false));

  /** Abre a Nova venda sempre em branco, com o relógio de agora. */
  function openNewSale() {
    newSale.reset();
    setCreateModalOpen(true);
  }

  const saleToView = useMemo(() => {
    return saleDetails.find((sale) => sale.id === viewSaleId) ?? null;
  }, [saleDetails, viewSaleId]);

  /**
   * Reimprime o cupom de uma venda já registrada.
   *
   * A listagem não traz os itens, então eles são buscados na hora. Todo cupom
   * saído do painel é segunda via — a primeira sai do PDV no ato da venda.
   */
  async function handlePrintReceipt(saleId: number) {
    const sale = saleDetails.find((item) => item.id === saleId);
    if (!sale) return;

    setPrintingSaleId(saleId);
    try {
      const saleItems = await getSaleItems(saleId);
      await printReceipt(
        buildReceiptFromSale(sale, saleItems, {
          // O consumidor não precisa de contexto: o cupom o identifica só pelo
          // documento, e a venda já vem com ele resolvido pelo backend (do
          // cadastro quando há cliente, senão o informado no balcão).
          paymentMethodNameById: paymentMethodById,
          reprint: true,
          cancelled: enumCode(sale.paymentStatus, PAYMENT_STATUS) === PAYMENT_STATUS.Cancelled,
          // Identidade do cadastro da empresa; campo vazio cai no padrão
          // embutido — o mesmo caminho do cupom original do PDV.
          store: resolveStoreInfo(companySettings),
        }),
      );
    } catch (error) {
      toast({
        title: "Erro ao gerar o cupom",
        description: describeApiError(error, "Tente novamente."),
        error,
        variant: "destructive",
      });
    } finally {
      setPrintingSaleId(null);
    }
  }

  /**
   * Cancela a venda aberta em `saleToCancel`, com o motivo (obrigatório).
   *
   * Substitui a exclusão (06/10/2026): a venda fica no histórico, marcada como
   * cancelada; o servidor devolve o estoque e estorna cupom e carimbo numa
   * transação só. A exclusão antiga apagava os itens um a um e depois a venda —
   * recusada no fim (cupom, carimbo), sobrava uma venda vazia no faturamento.
   */
  async function handleCancelSale(reason: string, refundPaymentMethodId?: number) {
    if (!saleToCancel) return;
    const saleId = saleToCancel.id;

    setCancellingSaleId(saleId);
    try {
      await (refundPaymentMethodId === undefined
        ? cancelSale(saleId, reason)
        : cancelSale(saleId, reason, refundPaymentMethodId));
      // O detalhe é descartado, e não só invalidado: fechado, ele reabriria com a
      // venda ainda paga até a releitura chegar.
      queryClient.removeQueries({ queryKey: [...getGetSaleDetailsQueryKey(), saleId] });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetSalesQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetProductSalesQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetStoreCreditsQueryKey() }),
      ]);
      toast({
        title: "Venda cancelada.",
        description: cancelClosing
          ? `O estoque dos itens voltou. ${closedPeriodToast(cancelClosing)}`
          : "O estoque dos itens voltou.",
      });
      setSaleToCancel(null);
    } catch (error) {
      toast({
        title: "Não foi possível cancelar a venda",
        description: describeApiError(error, "Tente novamente."),
        error,
        variant: "destructive",
      });
    } finally {
      setCancellingSaleId(null);
    }
  }

  return {
    page,
    setPage,
    createModalOpen,
    setCreateModalOpen,
    viewSaleId,
    setViewSaleId,
    salesPage,
    isLoading,
    customers,
    search,
    setSearch,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    paymentMethodFilter,
    setPaymentMethodFilter,
    paymentStatusFilter,
    setPaymentStatusFilter,
    returnFilter,
    setReturnFilter,
    saleToReturn,
    setSaleToReturn,
    paymentMethods: dbPaymentMethods,
    paymentStatuses,
    paymentMethodById,
    saleDetails,
    newSale,
    openNewSale,
    saleToEdit,
    setSaleToEdit,
    saleToCancel,
    setSaleToCancel,
    cancelClosedPeriodNotice: cancelClosing ? cancelClosedPeriodNotice(cancelClosing) : null,
    cancellingSaleId,
    printingSaleId,
    saleToView,
    handleCancelSale,
    handlePrintReceipt,
  };
}
