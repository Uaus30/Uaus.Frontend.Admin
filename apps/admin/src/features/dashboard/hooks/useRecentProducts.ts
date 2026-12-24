import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { STALE_TIME } from "@workspace/api-client-react";
import { getDashboardRecentProducts } from "@/features/dashboard/api";
import { useScreenState } from "@/hooks/use-screen-state";
import type { DashboardRecentProducts } from "../types";
import { CHAMPIONS_DAYS, CHAMPIONS_MAX, CHAMPIONS_PAGE } from "./useChampions";

/**
 * useRecentProducts
 *
 * Últimos produtos vendidos: do que saiu por último para o mais antigo, com a
 * quantidade somada na janela. Mesma janela (30 dias) e mesmo "Ver mais" dos
 * campeões, de propósito: as duas listas moram uma sob a outra e falam do mesmo
 * período.
 *
 * O "Ver mais" pede de novo com um `take` maior, e a lista atual fica na tela
 * enquanto a próxima chega (`keepPreviousData`).
 */
export function useRecentProducts() {
  const [take, setTake] = useScreenState("dashboard.recent-products.take", CHAMPIONS_PAGE);

  const { data, isLoading, isFetching, isError } = useQuery<DashboardRecentProducts>({
    queryKey: ["dashboard", "recent-products", CHAMPIONS_DAYS, take],
    queryFn: () => getDashboardRecentProducts({ days: CHAMPIONS_DAYS, take }),
    staleTime: STALE_TIME.operacao,
    placeholderData: keepPreviousData,
  });

  return {
    recent: data,
    canShowMore: Boolean(data?.hasMore) && take < CHAMPIONS_MAX,
    canShowLess: take > CHAMPIONS_PAGE,
    showMore: () => setTake((current) => Math.min(current + CHAMPIONS_PAGE, CHAMPIONS_MAX)),
    showLess: () => setTake(CHAMPIONS_PAGE),
    isLoading,
    isFetching,
    isError,
  };
}
