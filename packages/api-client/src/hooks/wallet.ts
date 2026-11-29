/**
 * Lançamentos da carteira (29/11/2026): os custos variáveis do mês e os
 * reinvestimentos (do lucro para o Capital de Giro). A carteira em si — os
 * saldos — vem de `GET /PurchaseBudget` (`useGetPurchaseBudget`), a mesma conta
 * da faixa de compras.
 *
 * Contrato em PLANO-UAUS-MAIS-E-CARTEIRA.md (seção 3.11.1). Mutação daqui
 * invalida o prefixo dela e a faixa (`getGetPurchaseBudgetQueryKey`): custo e
 * reinvestimento mudam os saldos.
 */

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { apiDelete, apiGetOrThrow, apiPost, apiPut, ApiError } from "../client";
import type {
  ExpenseDto,
  ExpensesMonthDto,
  QueryKey,
  ReinvestmentDto,
  ReinvestmentsMonthDto,
  SaveExpensePayload,
  SaveReinvestmentPayload,
} from "../models";

type MonthQueryOptions<T> = {
  query?: Omit<UseQueryOptions<T, ApiError, T, QueryKey>, "queryKey" | "queryFn">;
};

/** Prefixo dos custos variáveis do mês. */
export const getGetExpensesQueryKey = (): QueryKey => ["Expenses"];

/** Prefixo dos reinvestimentos do mês. */
export const getGetReinvestmentsQueryKey = (): QueryKey => ["Reinvestments"];

/** Os custos variáveis de um mês (`month` em `"yyyy-MM"`; sem ele, o corrente). */
export function useGetExpenses(params?: { month?: string }, options?: MonthQueryOptions<ExpensesMonthDto>) {
  return useQuery<ExpensesMonthDto, ApiError, ExpensesMonthDto, QueryKey>({
    queryKey: [...getGetExpensesQueryKey(), params ?? {}],
    queryFn: () => apiGetOrThrow<ExpensesMonthDto>("/Expenses", { month: params?.month }),
    ...options?.query,
  });
}

/** @throws {ApiError} Data no futuro, mês fechado, valor ≤ 0 ou descrição vazia. */
export async function createExpense(payload: SaveExpensePayload): Promise<ExpenseDto | null> {
  const response = await apiPost<ExpenseDto>("/Expenses", payload);
  return response.data;
}

export async function updateExpense(id: number, payload: SaveExpensePayload): Promise<ExpenseDto | null> {
  const response = await apiPut<ExpenseDto>(`/Expenses/${id}`, payload);
  return response.data;
}

/** Exclusão lógica, com log de alerta. Mês fechado recusa. */
export async function deleteExpense(id: number): Promise<void> {
  await apiDelete<null>(`/Expenses/${id}`);
}

/** Os reinvestimentos de um mês. */
export function useGetReinvestments(
  params?: { month?: string },
  options?: MonthQueryOptions<ReinvestmentsMonthDto>,
) {
  return useQuery<ReinvestmentsMonthDto, ApiError, ReinvestmentsMonthDto, QueryKey>({
    queryKey: [...getGetReinvestmentsQueryKey(), params ?? {}],
    queryFn: () => apiGetOrThrow<ReinvestmentsMonthDto>("/Reinvestments", { month: params?.month }),
    ...options?.query,
  });
}

/** @throws {ApiError} Acima do lucro disponível do mês, data no futuro ou mês fechado. */
export async function createReinvestment(payload: SaveReinvestmentPayload): Promise<ReinvestmentDto | null> {
  const response = await apiPost<ReinvestmentDto>("/Reinvestments", payload);
  return response.data;
}

export async function updateReinvestment(
  id: number,
  payload: SaveReinvestmentPayload,
): Promise<ReinvestmentDto | null> {
  const response = await apiPut<ReinvestmentDto>(`/Reinvestments/${id}`, payload);
  return response.data;
}

export async function deleteReinvestment(id: number): Promise<void> {
  await apiDelete<null>(`/Reinvestments/${id}`);
}
