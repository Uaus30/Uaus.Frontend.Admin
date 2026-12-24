/**
 * Sugestões do dia da tela inicial (`/StoreTips`), desde 23/12/2026.
 *
 * O servidor escolhe o tipo e manda os números; a frase é de quem mostra. A
 * sugestão não tem id e some quando o motivo dela deixa de existir; o que se grava é
 * o que o dono fez com ela: "Já fiz" e "Pular", que a escondem por alguns dias, e o
 * clique no botão de ação.
 *
 * Enum de volta chega como NOME (`JsonStringEnumConverter`). Campo anulável é
 * declarado opcional: com `WhenWritingNull` o nulo não chega como `null`, o
 * campo simplesmente não vem — e cada tipo só traz os campos dele.
 */

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { apiDelete, apiGetOrThrow, apiPost, ApiError } from "../client";
import type { QueryKey } from "../models";

/** Os tipos de sugestão, na ordem em que o servidor os reveza. */
export type StoreTipKindName =
  | "StoppedSelling"
  | "PlaceTogether"
  | "MoveShelf"
  | "Promotion"
  | "Advertise"
  | "NewArrival"
  | "RestockChampion";

/** O produto citado: sempre o cadastro (grupo), nunca uma variação. */
export interface StoreTipProductDto {
  productGroupId: number;
  name: string;
  /** Caminho relativo; passe por `buildPublicImageUrl` antes do `<img src>`. */
  imageUrl?: string | null;
}

export interface StoreTipDto {
  kind: StoreTipKindName;
  product: StoreTipProductDto;
  /** O outro produto do par, em `PlaceTogether`. */
  companion?: StoreTipProductDto | null;
  /** Unidades em estoque, somadas as variações. */
  stock?: number | null;
  /** Dias desde a última venda ou, em quem nunca vendeu, desde a chegada. */
  daysWithoutSales?: number | null;
  /** Nunca teve uma venda: `daysWithoutSales` conta da chegada. */
  neverSold?: boolean | null;
  /** Em `Promotion`, o custo do saldo parado. */
  stockCost?: number | null;
  /** Em `Promotion`, o maior desconto inteiro (%) que não passa do custo. */
  safeDiscountPercent?: number | null;
  categoryName?: string | null;
  /** Em `MoveShelf`, unidades que a categoria vendeu em `recentWindowDays`. */
  categoryUnitsSold?: number | null;
  /** Vendas (cupons) com o produto em `salesWindowDays`. */
  salesCount?: number | null;
  /** Em `PlaceTogether`, em quantas dessas vendas o par saiu junto. */
  togetherCount?: number | null;
  /** Em `Advertise`, a margem do saldo ao preço de tabela (%). */
  marginPercentage?: number | null;
  /** Em `NewArrival`, há quantos dias chegou. */
  daysInStore?: number | null;
  /** Em `RestockChampion`, o lucro em `recentWindowDays`. */
  profit?: number | null;
  /** Em `RestockChampion`, por quantos dias o saldo dura no ritmo atual. */
  daysOfCover?: number | null;
  /** Em `RestockChampion`, a VARIAÇÃO em que o pedido de compra abre. */
  restockProductId?: number | null;
}

export interface StoreTipsDto {
  /** Quando a leitura foi feita, no horário da loja. */
  generatedAt: string;
  salesWindowDays: number;
  recentWindowDays: number;
  items: StoreTipDto[];
}

/** As respostas que escondem a sugestão: "Já fiz" e "Pular". */
export type StoreTipAnswerName = "Done" | "Skipped";

/** O que se registra de uma sugestão; `ActionOpened` é o clique no botão de ação. */
export type StoreTipEventTypeName = StoreTipAnswerName | "ActionOpened";

export interface StoreTipEventDto {
  /** O que o "Desfazer" manda de volta. */
  id: number;
  /** Por quantos dias a sugestão fica escondida; zero em `ActionOpened`. */
  hiddenDays: number;
}

/** Prefixo da chave. Não há parâmetro: a lista é a do dia, igual para todos. */
export const getStoreTipsQueryKey = (): QueryKey => ["store-tips"];

export async function getStoreTips() {
  return apiGetOrThrow<StoreTipsDto>("/StoreTips");
}

export function useGetStoreTips(options?: {
  query?: Omit<UseQueryOptions<StoreTipsDto, ApiError, StoreTipsDto, QueryKey>, "queryKey" | "queryFn">;
}) {
  return useQuery<StoreTipsDto, ApiError, StoreTipsDto, QueryKey>({
    queryKey: getStoreTipsQueryKey(),
    queryFn: () => getStoreTips(),
    ...options?.query,
  });
}

// ---------------------------------------------------------------------------
// Mutações — funções puras; quem invalida o cache é o hook da feature.
// ---------------------------------------------------------------------------

/**
 * Registra o que a pessoa fez com uma sugestão. A sugestão volta inteira, como veio do
 * servidor: ele a identifica pelo tipo e pelo produto, e guarda no histórico os números
 * que estavam na tela.
 */
export async function registerStoreTipEvent(
  tip: StoreTipDto,
  type: StoreTipEventTypeName,
): Promise<StoreTipEventDto | null> {
  const response = await apiPost<StoreTipEventDto>("/StoreTips/events", { type, tip });
  return response.data;
}

/** Desfaz uma resposta. A que já foi desfeita não é erro. */
export async function undoStoreTipEvent(id: number): Promise<void> {
  await apiDelete<null>(`/StoreTips/events/${id}`);
}
