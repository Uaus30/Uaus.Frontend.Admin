/**
 * Trocas, devoluções e vale-troca (22/12/2026).
 *
 * Contrato do backend em Uaus.Backend.Api/docs/trocas-e-devolucoes.md. Os DTOs
 * ficam em `models.ts`, onde o portão de contrato os confere.
 */

import { useInfiniteQuery, useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { apiGetOrThrow, apiPost, ApiError, mapPagedResult } from "../client";
import { enumCode, PAYMENT_STATUS, SALE_RETURN_SITUATION } from "../models";
import type {
  BackendPagedResult,
  QueryKey,
  SaleDto,
  SaleReturnDto,
  StoreCreditDto,
  StoreCreditSummaryDto,
  UiPagedResult,
} from "../models";

/** O selo da venda que teve devolução; a venda sem nenhuma não tem rótulo. */
export const SALE_RETURN_SITUATION_LABEL: Record<number, string> = {
  [SALE_RETURN_SITUATION.Partial]: "Devolução parcial",
  [SALE_RETURN_SITUATION.Full]: "Devolvida",
  [SALE_RETURN_SITUATION.Cancelled]: "Restante cancelado",
};

/** Por que a venda não pode mais ser cancelada; `null` quando ainda pode. */
export type SaleCancellationBlock = "settled" | "expired";

/**
 * A venda ainda pode ser cancelada? Mesma regra da API: não quando já foi cancelada
 * ou devolvida por inteiro, e só até 30 dias depois (decisão do dono, 22/12/2026).
 *
 * @param today `yyyy-MM-dd`, no horário da loja.
 */
export function saleCancellationBlock(
  sale: Pick<SaleDto, "paymentStatus" | "returnSituation" | "cancellableUntil">,
  today: string,
): SaleCancellationBlock | null {
  const situation = enumCode(sale.returnSituation, SALE_RETURN_SITUATION);
  if (
    enumCode(sale.paymentStatus, PAYMENT_STATUS) === PAYMENT_STATUS.Cancelled ||
    situation === SALE_RETURN_SITUATION.Full ||
    situation === SALE_RETURN_SITUATION.Cancelled
  )
    return "settled";
  return sale.cancellableUntil && sale.cancellableUntil.slice(0, 10) < today ? "expired" : null;
}

/** Um item devolvido, no formato que `POST /SaleReturns` espera. */
export interface CreateSaleReturnItemPayload {
  saleItemId: number;
  quantity: number;
  /** Enum `SaleReturnReason` (ver `SALE_RETURN_REASON` no core). */
  reason: number;
  /** Enum `SaleReturnDestination` (ver `SALE_RETURN_DESTINATION` no core). */
  destination: number;
}

export interface CreateSaleReturnPayload {
  saleId: number;
  /**
   * Chave de idempotência: repetir a mesma referência devolve a devolução já
   * gravada em vez de emitir um segundo vale.
   */
  clientReference: string;
  /** Obrigatória quando o motivo é "Outro". */
  notes?: string | null;
  items: CreateSaleReturnItemPayload[];
}

/** Registra a devolução. O vale vem em `storeCredit`. */
export async function createSaleReturn(payload: CreateSaleReturnPayload): Promise<SaleReturnDto> {
  const response = await apiPost<SaleReturnDto>("/SaleReturns", payload);
  if (!response.data?.id) throw new Error("Não foi possível confirmar a devolução. Confira a venda.");
  return response.data;
}

/** Desfaz uma devolução cujo vale ainda não foi usado. */
export async function undoSaleReturn(id: number, reason?: string | null): Promise<void> {
  await apiPost<SaleReturnDto>(`/SaleReturns/${id}/undo`, { reason: reason ?? null });
}

/** Prefixo das listas e do resumo de vales. */
export const getGetStoreCreditsQueryKey = (): QueryKey => ["store-credits"];

export interface StoreCreditsParams {
  /** Código do vale, número da venda, nome ou telefone do cliente. */
  search?: string;
  /** Enum `StoreCreditStatus` (`STORE_CREDIT_STATUS`). */
  status?: number;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export function useGetStoreCredits(
  params?: StoreCreditsParams,
  options?: {
    query?: Omit<
      UseQueryOptions<UiPagedResult<StoreCreditDto>, ApiError, UiPagedResult<StoreCreditDto>, QueryKey>,
      "queryKey" | "queryFn"
    >;
  },
) {
  return useQuery<UiPagedResult<StoreCreditDto>, ApiError, UiPagedResult<StoreCreditDto>, QueryKey>({
    queryKey: [...getGetStoreCreditsQueryKey(), "list", params ?? {}],
    queryFn: async () =>
      mapPagedResult(
        await apiGetOrThrow<BackendPagedResult<StoreCreditDto>>("/StoreCredits", {
          search: params?.search,
          status: params?.status,
          startDate: params?.startDate,
          endDate: params?.endDate,
          page: params?.page ?? 1,
          size: params?.limit ?? 20,
        }),
      ),
    ...options?.query,
  });
}

/** Quanto a loja deve em vales, e quanto saiu em dinheiro nos últimos 30 dias. */
export function useGetStoreCreditSummary() {
  return useQuery<StoreCreditSummaryDto, ApiError, StoreCreditSummaryDto, QueryKey>({
    queryKey: [...getGetStoreCreditsQueryKey(), "summary"],
    queryFn: () => apiGetOrThrow<StoreCreditSummaryDto>("/StoreCredits/summary"),
  });
}

/**
 * Consulta um vale para usar na venda.
 *
 * @throws {ApiError} Vale inexistente, usado, devolvido ou cancelado: a mensagem
 *   já vem pronta para o operador ler ao cliente ("já foi usado em 12/12…").
 */
export function lookupStoreCredit(code: string): Promise<StoreCreditDto> {
  return apiGetOrThrow<StoreCreditDto>(`/StoreCredits/lookup/${encodeURIComponent(code)}`);
}

/** Devolve o valor do vale em dinheiro, com a justificativa. */
export async function refundStoreCredit(
  code: string,
  payload: { paymentMethodId: number; notes: string },
): Promise<void> {
  await apiPost<StoreCreditDto>(`/StoreCredits/${encodeURIComponent(code)}/refund`, payload);
}

export interface SearchPdvSalesParams {
  /** Número da venda, código de barras, produto, cliente, telefone ou documento. */
  search?: string;
  startDate?: string;
  endDate?: string;
  /** `SALE_RETURN_FILTER`. */
  returnFilter?: number;
}

/** Prefixo da busca de vendas do balcão. */
export const getSearchPdvSalesQueryKey = (): QueryKey => ["pdv-sales-search"];

const PDV_SEARCH_PAGE_SIZE = 20;

/** Vendas de qualquer data, com os itens, uma página de cada vez ("mostrar mais"). */
export function useSearchPdvSales(params: SearchPdvSalesParams, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: [...getSearchPdvSalesQueryKey(), params],
    enabled,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) =>
      mapPagedResult(
        await apiGetOrThrow<BackendPagedResult<SaleDto>>("/Pdv/sales/search", {
          search: params.search,
          startDate: params.startDate,
          endDate: params.endDate,
          returnFilter: params.returnFilter,
          page: pageParam,
          size: PDV_SEARCH_PAGE_SIZE,
        }),
      ),
    getNextPageParam: (last, pages) => (pages.length < last.totalPages ? pages.length + 1 : undefined),
  });
}
