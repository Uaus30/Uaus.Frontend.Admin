/**
 * Relatórios › Perfil dos clientes (06/12/2026): clientes novos por dia, o perfil
 * anotado no caixa ao lado do cadastrado, o preenchimento por operador e os
 * vales de volta.
 *
 * Contrato em `CustomerProfileReportController` do backend (`/CustomerProfileReport`).
 */

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { apiGetOrThrow, ApiError } from "../client";
import type { CustomerProfileReportDto, QueryKey } from "../models";

/** Prefixo do relatório; quem consulta acrescenta o período. */
export const getCustomerProfileReportQueryKey = (): QueryKey => ["CustomerProfileReport"];

/** O período em datas da loja (yyyy-MM-dd), inclusivas. Até um ano. */
export interface CustomerProfileReportPeriod {
  from: string;
  to: string;
}

type QueryOptions<T> = Omit<UseQueryOptions<T, ApiError, T, QueryKey>, "queryKey" | "queryFn">;

export function useGetCustomerProfileReport(
  period: CustomerProfileReportPeriod,
  options?: { query?: QueryOptions<CustomerProfileReportDto> },
) {
  return useQuery<CustomerProfileReportDto, ApiError, CustomerProfileReportDto, QueryKey>({
    queryKey: [...getCustomerProfileReportQueryKey(), period.from, period.to],
    queryFn: () =>
      apiGetOrThrow<CustomerProfileReportDto>("/CustomerProfileReport", { from: period.from, to: period.to }),
    ...options?.query,
  });
}
