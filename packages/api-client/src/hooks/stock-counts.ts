/**
 * Conferência contínua do estoque (`/StockCounts`, 10/12/2026).
 *
 * Substitui as rodadas de conferência e o estoque congelado: conta-se aos
 * poucos, um produto por vez, com a loja vendendo. Cada contagem grava uma
 * linha por variação, e a variação contada há menos de 90 dias fica "em dia"
 * (verde) e sai das sugestões.
 *
 * Enum de volta chega como NOME (`JsonStringEnumConverter`). Campo anulável é
 * declarado opcional: com `WhenWritingNull` o nulo não chega como `null`, o
 * campo simplesmente não vem.
 */

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { apiGetOrThrow, apiPost, ApiError } from "../client";
import type { QueryKey } from "../models";
import type { ProductAnomalyTypeName } from "./product-anomalies";
import type { ReactivatedProductDto } from "./purchases";

/**
 * A faixa da fila, na ordem de prioridade (decisão do dono, 10/12/2026):
 * anomalia de estoque, nunca contado (do lote mais antigo), contado há mais de
 * 90 dias.
 */
export type StockCountQueueBand = "Anomaly" | "NeverCounted" | "Stale";

/**
 * Por onde a contagem entrou — fica gravado na linha da contagem. `Imported` é
 * o histórico trazido das rodadas antigas, e o servidor recusa vindo da tela.
 */
export type StockCountOrigin = "Conference" | "ProductList" | "ProductDetail";

/** Um produto (grupo) na fila ou na busca. */
export interface StockCountGroupSummaryDto {
  productGroupId: number;
  name: string;
  /** Caminho relativo da capa; passe por `buildPublicImageUrl`. */
  imageUrl?: string;
  categoryName?: string;
  departmentName?: string;
  /** Saldo somado das variações vivas. */
  stock: number;
  /** Quantas variações têm saldo — as que precisam ser contadas. */
  variationsWithStock: number;
  /** O saldo a custo, pelos lotes. */
  stockCost: number;
  /** Ausente quando o produto está em dia ou sem saldo. */
  band?: StockCountQueueBand;
  /** Por que está na fila, pronto do servidor ("Estoque fantasma", "Nunca contado"). */
  reason?: string;
  /** A anomalia que pôs o produto na primeira faixa. */
  anomalyType?: ProductAnomalyTypeName;
  /** A contagem que vence primeiro. Ausente quando alguma variação com saldo nunca foi contada. */
  lastCountedAt?: string;
  upToDate: boolean;
  /** Entrada do lote mais antigo com saldo. Ausente em estoque sem lote. */
  oldestEntryAt?: string;
}

/** Um departamento no filtro "onde estou". */
export interface StockCountDepartmentDto {
  id: number;
  name: string;
  /** Produtos do departamento esperando contagem. */
  pending: number;
}

/** A fila de sugestões. */
export interface StockCountQueueDto {
  items: StockCountGroupSummaryDto[];
  /** Quantos esperam contagem no filtro escolhido, além dos que vieram. */
  totalPending: number;
  departments: StockCountDepartmentDto[];
}

/** Uma variação no cartão de contagem. */
export interface StockCountVariationDto {
  productId: number;
  /** O nome com a grade ("CAMISETA BÁSICA [P / AZUL]"). */
  name: string;
  barcode?: string;
  /**
   * O saldo do sistema. A tela NÃO o mostra antes da contagem (contagem às
   * cegas): ele volta no envio como o saldo visto, que barra a contagem dupla.
   */
  stock: number;
  price: number;
  status: string;
  lastCountedAt?: string;
  lastCountedByName?: string;
  lastDifference?: number;
  /** Contada nos últimos 90 dias, ou sem saldo para contar. */
  upToDate: boolean;
}

/** O cartão de contagem de um produto. */
export interface StockCountGroupDto {
  productGroupId: number;
  name: string;
  imageUrl?: string;
  categoryName?: string;
  departmentName?: string;
  upToDate: boolean;
  /** A data da tarja do produto. Ausente quando alguma variação com saldo nunca foi contada. */
  lastCountedAt?: string;
  /** Até quando fica em dia. Ausente quando não está. */
  upToDateUntil?: string;
  /** Primeiro as com saldo, depois pelo nome. */
  variations: StockCountVariationDto[];
}

/** O que a contagem de uma variação lançou para o saldo virar o número contado. */
export interface StockCountResultDto {
  productId: number;
  productName: string;
  stockCountId: number;
  previousStock: number;
  countedStock: number;
  /** Contado menos anterior: positivo é sobra, negativo é falta, zero confere. */
  difference: number;
  /** Entrada de ajuste gerada pela sobra. */
  purchaseEntryId?: number | null;
  /** Baixa de inventário gerada pela falta. */
  stockWriteOffId?: number | null;
  /**
   * O produto, quando a SOBRA o reativou — a sobra é uma entrada, e entrada em
   * produto Inativo ou "Sem estoque" o devolve a Ativo.
   */
  reactivatedProducts?: ReactivatedProductDto[];
}

/** O que a contagem do produto inteiro lançou, e o cartão já atualizado. */
export interface StockCountGroupResultDto {
  productGroupId: number;
  countedAt: string;
  items: StockCountResultDto[];
  group: StockCountGroupDto;
}

/** A conferência num mês. */
export interface StockCountMonthDto {
  /** O primeiro dia do mês. */
  month: string;
  countedSkus: number;
  matchedSkus: number;
  /** Batidas sobre contadas (0–100). Ausente sem contagem. */
  accuracyPercent?: number;
  shortageQuantity: number;
  shortageCost: number;
  surplusQuantity: number;
  surplusCost: number;
}

/** Onde a conferência está: o botão de Produtos e o cartão do painel do Inventário. */
export interface StockCountSummaryDto {
  upToDateDays: number;
  totalGroups: number;
  upToDateGroups: number;
  /** O número do botão "Conferir estoque". */
  pendingGroups: number;
  stockCost: number;
  upToDateStockCost: number;
  /** Quanto do estoque, em reais a custo, está em dia (0–100). */
  coveragePercent: number;
  countedTodayGroups: number;
  /** Produtos por dia de loja aberta para o estoque inteiro passar a cada 90 dias. */
  dailyGoal: number;
  lastCountedAt?: string;
  /** Os últimos seis meses, do mais antigo ao atual. */
  months: StockCountMonthDto[];
}

/** Filtros da fila. */
export interface StockCountQueueParams {
  /** "Onde estou": só os produtos deste departamento. */
  departmentId?: number | null;
  limit?: number;
  /** Os grupos que a pessoa pulou hoje — moram no aparelho. */
  excludeGroupIds?: number[];
}

/** Uma variação dentro da contagem do produto. */
export interface RegisterGroupStockCountItem {
  productId: number;
  countedQuantity: number;
  /** O saldo do sistema no cartão: o servidor recusa se o de agora for outro. */
  expectedStock: number;
  /** Obrigatória quando há sobra ou falta. */
  notes?: string | null;
}

/**
 * Prefixo do recurso. Fila, resumo, cartão e busca ficam todos SOB ele: uma
 * contagem muda os quatro, e invalidar o prefixo atualiza tudo de uma vez.
 */
export const getGetStockCountsQueryKey = (): QueryKey => ["StockCounts"];
export const getGetStockCountQueueQueryKey = (): QueryKey => [...getGetStockCountsQueryKey(), "queue"];
export const getGetStockCountSummaryQueryKey = (): QueryKey => [...getGetStockCountsQueryKey(), "summary"];
export const getGetStockCountGroupQueryKey = (): QueryKey => [...getGetStockCountsQueryKey(), "group"];
export const getSearchStockCountGroupsQueryKey = (): QueryKey => [...getGetStockCountsQueryKey(), "search"];

type QueryOptions<T> = Omit<UseQueryOptions<T, ApiError, T, QueryKey>, "queryKey" | "queryFn">;

/** As sugestões de contagem, da mais prioritária. */
export function useGetStockCountQueue(
  params?: StockCountQueueParams,
  options?: { query?: QueryOptions<StockCountQueueDto> },
) {
  // Ordenados: o mesmo conjunto de pulados em outra ordem é a mesma pergunta.
  const excluded = [...new Set(params?.excludeGroupIds ?? [])].sort((a, b) => a - b).join(",");
  return useQuery<StockCountQueueDto, ApiError, StockCountQueueDto, QueryKey>({
    queryKey: [...getGetStockCountQueueQueryKey(), params?.departmentId ?? 0, params?.limit ?? 0, excluded],
    queryFn: () =>
      apiGetOrThrow<StockCountQueueDto>("/StockCounts/queue", {
        departmentId: params?.departmentId ?? undefined,
        limit: params?.limit,
        excludeGroupIds: excluded || undefined,
      }),
    ...options?.query,
  });
}

/** Onde a conferência está. */
export function useGetStockCountSummary(options?: { query?: QueryOptions<StockCountSummaryDto> }) {
  return useQuery<StockCountSummaryDto, ApiError, StockCountSummaryDto, QueryKey>({
    queryKey: getGetStockCountSummaryQueryKey(),
    queryFn: () => apiGetOrThrow<StockCountSummaryDto>("/StockCounts/summary"),
    ...options?.query,
  });
}

/** O cartão de contagem do produto. Usado pela conferência e pela tarja da tela do produto. */
export function useGetStockCountGroup(
  productGroupId: number | null | undefined,
  options?: { query?: QueryOptions<StockCountGroupDto> },
) {
  return useQuery<StockCountGroupDto, ApiError, StockCountGroupDto, QueryKey>({
    queryKey: [...getGetStockCountGroupQueryKey(), productGroupId ?? 0],
    queryFn: () => apiGetOrThrow<StockCountGroupDto>(`/StockCounts/groups/${productGroupId}`),
    enabled: productGroupId != null && productGroupId > 0,
    ...options?.query,
  });
}

/** Busca para contar fora da fila: o código de barras exato vem primeiro. */
export async function searchStockCountGroups(term: string): Promise<StockCountGroupSummaryDto[]> {
  return (
    (await apiGetOrThrow<StockCountGroupSummaryDto[]>("/StockCounts/search", { term: term.trim() })) ?? []
  );
}

/** A busca da tela, por termo digitado. Só consulta a partir de dois caracteres. */
export function useSearchStockCountGroups(
  term: string,
  options?: { query?: QueryOptions<StockCountGroupSummaryDto[]> },
) {
  const trimmed = term.trim();
  return useQuery<StockCountGroupSummaryDto[], ApiError, StockCountGroupSummaryDto[], QueryKey>({
    queryKey: [...getSearchStockCountGroupsQueryKey(), trimmed],
    queryFn: () => searchStockCountGroups(trimmed),
    enabled: trimmed.length >= 2,
    ...options?.query,
  });
}

/**
 * Grava a contagem do produto inteiro: todas as variações informadas, ou
 * nenhuma. Falta vira baixa de inventário; sobra, entrada de ajuste.
 */
export async function registerGroupStockCount(
  productGroupId: number,
  items: RegisterGroupStockCountItem[],
  origin: StockCountOrigin = "Conference",
): Promise<StockCountGroupResultDto> {
  const response = await apiPost<StockCountGroupResultDto>(`/StockCounts/groups/${productGroupId}`, {
    origin,
    items: items.map((item) => ({
      productId: item.productId,
      countedQuantity: item.countedQuantity,
      expectedStock: item.expectedStock,
      notes: item.notes?.trim() || null,
    })),
  });
  if (!response.data) throw new Error("Não foi possível registrar a contagem.");
  return response.data;
}

/**
 * Contagem física de UMA variação — o "Corrigir estoque" da listagem e da tela
 * do produto. Também deixa a variação em dia na conferência.
 *
 * `supplierId` e `unitCost` só são usados quando SOBRA mercadoria — a sobra
 * vira lote, e lote sem custo envenena o FIFO. Omitidos, o servidor herda o
 * fornecedor do lote mais recente e o custo atual do produto.
 */
export async function registerStockCount(
  productId: number,
  input: {
    countedQuantity: number;
    supplierId?: number | null;
    unitCost?: number | null;
    notes?: string | null;
    /**
     * O saldo do sistema que a tela MOSTROU. O servidor recusa quando o de agora
     * é outro — duas contagens do mesmo SKU, ou o reenvio de uma resposta
     * perdida, lançariam a diferença duas vezes.
     */
    expectedStock?: number | null;
    origin: StockCountOrigin;
  },
): Promise<StockCountResultDto> {
  const response = await apiPost<StockCountResultDto>(`/StockCounts/products/${productId}`, {
    countedQuantity: input.countedQuantity,
    supplierId: input.supplierId ?? null,
    unitCost: input.unitCost ?? null,
    notes: input.notes ?? null,
    expectedStock: input.expectedStock ?? null,
    origin: input.origin,
  });
  if (!response.data) throw new Error("Não foi possível registrar a contagem.");
  return response.data;
}

/** Um produto que teve o estoque corrigido por contagem depois de uma data. */
export interface StockCorrectionDto {
  productId: number;
  /** A correção mais recente depois da data, no horário da loja, sem fuso. */
  lastCorrectedAt: string;
}

export const getGetStockCorrectionsQueryKey = (): QueryKey => [...getGetStockCountsQueryKey(), "corrections"];

/**
 * Quais destes produtos tiveram o estoque corrigido por contagem DEPOIS da data
 * (`GET /StockCounts/corrections`): baixa de inventário ou entrada de ajuste.
 *
 * É o aviso da venda lançada para outro dia (decisão do dono, 06/10/2026): a
 * contagem posterior já pode ter descontado a peça vendida, e a venda desconta
 * de novo. Só consulta com data e com produto.
 *
 * @param since A data da venda no horário da loja, sem fuso (`2026-09-28T19:01:00`).
 */
export function useGetStockCorrections(
  productIds: number[],
  since: string | null,
  options?: { query?: QueryOptions<StockCorrectionDto[]> },
) {
  const ids = [...new Set(productIds)].sort((a, b) => a - b);
  return useQuery<StockCorrectionDto[], ApiError, StockCorrectionDto[], QueryKey>({
    queryKey: [...getGetStockCorrectionsQueryKey(), ids.join(","), since ?? ""],
    queryFn: async () =>
      (await apiGetOrThrow<StockCorrectionDto[]>("/StockCounts/corrections", {
        productIds: ids.join(","),
        since,
      })) ?? [],
    enabled: since !== null && ids.length > 0,
    ...options?.query,
  });
}
