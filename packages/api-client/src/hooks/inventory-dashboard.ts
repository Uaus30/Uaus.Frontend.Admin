/**
 * O painel do Inventário (`/Inventory/dashboard`, 10/12/2026): a saúde do
 * estoque, no lugar da listagem geral da tela.
 *
 * O Capital de Giro e os dias de estoque NÃO vêm daqui: a tela os lê do
 * `useGetPurchaseBudget` (o mesmo da Carteira), para serem o mesmo número.
 * Campo anulável é opcional: com `WhenWritingNull` o nulo não chega.
 */

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { apiGetOrThrow, ApiError } from "../client";
import type { BackendPagedResult, QueryKey } from "../models";
import type { InventoryItemDto, InventoryMetricsDto } from "./purchases";

/** Um mês do "investido × vendido". */
export interface InventoryDashboardMonthDto {
  /** "2026-12". */
  month: string;
  isCurrentMonth: boolean;
  /** Compras do mês, como a Carteira conta: a caminho e recebidas, mais as entradas diretas. */
  invested: number;
  costOfSales: number;
  revenue: number;
  /** O estoque a custo na última apuração do mês. Ausente antes de 13/09/2026. */
  stockCostAtEnd?: number;
}

/** Um dia da série do estoque (apuração das 19h). */
export interface InventoryDashboardStockPointDto {
  /** Data sem fuso, já em Brasília. */
  date: string;
  stockCost: number;
  stockUnits: number;
}

export interface InventoryDashboardDepartmentDto {
  departmentId: number;
  name: string;
  stockCost: number;
  stockSaleValue: number;
  stockUnits: number;
  groups: number;
  sharePercent: number;
  costOfSales90Days: number;
  /** Ausente sem venda nos últimos 90 dias. */
  stockDays?: number;
}

/** A chave da faixa de idade (`StockAgeBands` no backend). */
export type InventoryAgeBand = "upTo30" | "from31To90" | "from91To180" | "over180" | "opening" | "noLot";

export interface InventoryDashboardAgeBandDto {
  band: InventoryAgeBand;
  /** Pronto do servidor ("Da abertura (até 31/08/2026)"). */
  label: string;
  stockCost: number;
  stockUnits: number;
  sharePercent: number;
}

export interface InventoryDashboardStalledItemDto {
  productGroupId: number;
  name: string;
  imageUrl?: string;
  stock: number;
  stockCost: number;
  /** Ausente quando nunca vendeu. */
  lastSaleAt?: string;
  oldestEntryAt?: string;
}

/** Sem venda há 90 dias e na loja há mais de 90. */
export interface InventoryDashboardStalledDto {
  groups: number;
  stockCost: number;
  sharePercent: number;
  items: InventoryDashboardStalledItemDto[];
}

export interface InventoryDashboardDto {
  generatedAt: string;
  stockCost: number;
  stockSaleValue: number;
  potentialProfit: number;
  potentialMarginPercent: number;
  stockUnits: number;
  skus: number;
  groups: number;
  /** Rascunho ou inativo com saldo: na prateleira, mas fora do PDV e da Carteira. */
  offCatalogStockCost: number;
  offCatalogSkus: number;
  costOfSales90Days: number;
  months: InventoryDashboardMonthDto[];
  stockHistory: InventoryDashboardStockPointDto[];
  departments: InventoryDashboardDepartmentDto[];
  ageBands: InventoryDashboardAgeBandDto[];
  stalled: InventoryDashboardStalledDto;
}

/** Prefixo da chave do painel; quem consulta acrescenta os meses. */
export const getGetInventoryDashboardQueryKey = (): QueryKey => ["inventory-dashboard"];

export function useGetInventoryDashboard(
  months = 6,
  options?: {
    query?: Omit<
      UseQueryOptions<InventoryDashboardDto, ApiError, InventoryDashboardDto, QueryKey>,
      "queryKey" | "queryFn"
    >;
  },
) {
  return useQuery<InventoryDashboardDto, ApiError, InventoryDashboardDto, QueryKey>({
    queryKey: [...getGetInventoryDashboardQueryKey(), months],
    queryFn: () => apiGetOrThrow<InventoryDashboardDto>("/Inventory/dashboard", { months }),
    ...options?.query,
  });
}

/**
 * Todas as linhas do relatório de inventário, para a planilha do "Exportar".
 * A listagem saiu da tela (10/12/2026); a planilha ficou, com tudo o que tem saldo.
 */
export async function getAllInventoryItems(): Promise<InventoryItemDto[]> {
  const report = await apiGetOrThrow<{
    metrics: InventoryMetricsDto;
    items: BackendPagedResult<InventoryItemDto>;
  }>("/Inventory", { page: 1, size: 100000 });
  return report?.items?.items ?? [];
}
