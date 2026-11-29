/**
 * Conferência de caixa (29/11/2026; PLANO-UAUS-MAIS-E-CARTEIRA.md, seção 7.2): o
 * dono conta gaveta, banco e maquininha, e a diferença para o previsto vira o
 * ajuste de caixa do mês, que entra no lucro disponível da carteira.
 *
 * Mutação daqui invalida as conferências, o previsto e a faixa
 * (`getGetPurchaseBudgetQueryKey`): o ajuste muda os saldos.
 */

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { apiDelete, apiGetOrThrow, apiPost, ApiError } from "../client";
import type {
  CashCountDto,
  CashCountExpectedDto,
  CashCountsMonthDto,
  QueryKey,
  SaveCashCountPayload,
} from "../models";

type QueryOptions<T> = {
  query?: Omit<UseQueryOptions<T, ApiError, T, QueryKey>, "queryKey" | "queryFn">;
};

/** Prefixo das conferências de um mês. */
export const getGetCashCountsQueryKey = (): QueryKey => ["CashCounts"];

/** Prefixo do previsto de agora. Fica fora de `["CashCounts"]` de propósito: muda a cada venda. */
export const getGetCashCountExpectedQueryKey = (): QueryKey => ["CashCountExpected"];

/** As conferências de um mês (`month` em `"yyyy-MM"`; sem ele, o corrente), da mais recente para a mais antiga. */
export function useGetCashCounts(params?: { month?: string }, options?: QueryOptions<CashCountsMonthDto>) {
  return useQuery<CashCountsMonthDto, ApiError, CashCountsMonthDto, QueryKey>({
    queryKey: [...getGetCashCountsQueryKey(), params ?? {}],
    queryFn: () => apiGetOrThrow<CashCountsMonthDto>("/CashCounts", { month: params?.month }),
    ...options?.query,
  });
}

/** O previsto de agora e os custos fixos do mês, para a tela da contagem. */
export function useGetCashCountExpected(options?: QueryOptions<CashCountExpectedDto>) {
  return useQuery<CashCountExpectedDto, ApiError, CashCountExpectedDto, QueryKey>({
    queryKey: getGetCashCountExpectedQueryKey(),
    queryFn: () => apiGetOrThrow<CashCountExpectedDto>("/CashCounts/expected"),
    ...options?.query,
  });
}

/**
 * O servidor refaz o previsto na hora de gravar.
 * @throws {ApiError} Mês anterior sem fechamento, mês fechado, valor negativo,
 * custo fixo de outro mês ou falta acima de R$ 1,00 sem motivo.
 */
export async function createCashCount(payload: SaveCashCountPayload): Promise<CashCountDto | null> {
  const response = await apiPost<CashCountDto>("/CashCounts", payload);
  return response.data;
}

/** Só a última conferência de um mês aberto. Exclusão lógica, com log de alerta. */
export async function deleteCashCount(id: number): Promise<void> {
  await apiDelete<null>(`/CashCounts/${id}`);
}
