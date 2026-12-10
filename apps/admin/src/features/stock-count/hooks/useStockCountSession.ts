import { useState } from "react";
import { useLocation, useSearch } from "wouter";
import { useDebounce, type ScanFeedback } from "@workspace/ui";
import {
  searchStockCountGroups,
  useGetStockCountQueue,
  useGetStockCountSummary,
  useSearchStockCountGroups,
} from "@workspace/api-client-react";

import {
  addSkipped,
  loadDepartment,
  loadSkippedGroups,
  saveDepartment,
  saveSkippedGroups,
} from "../lib/skipped-groups";
import { STOCK_COUNT_PATH, stockCountGroupFromSearch } from "../stock-count-route";

/** Quantos produtos a fila traz por vez. A tela mostra um; o resto é o "a seguir" e a folga. */
export const QUEUE_LIMIT = 30;

/** Quantos o "a seguir" mostra abaixo do cartão. */
export const UP_NEXT_SIZE = 3;

/**
 * A tela da conferência contínua (10/12/2026): qual produto está no cartão, o
 * que vem depois, o filtro "onde estou", o "Pular", a busca e o resumo do dia.
 *
 * **Um produto por vez.** O cartão é o primeiro da fila que ainda não foi
 * contado nesta tela — a gravação já o tira da fila no servidor, mas a lista
 * nova leva uma ida; guardar os contados aqui faz o próximo aparecer na hora.
 *
 * **Um produto fixado passa na frente da fila**: o que veio pela URL
 * (`?produto=12` — tarja do produto, Anomalias) ou foi escolhido na busca ou na
 * câmera. Contado ou dispensado, a fila volta.
 */
export function useStockCountSession() {
  const [, navigate] = useLocation();
  const groupFromUrl = stockCountGroupFromSearch(useSearch());

  const [departmentId, setDepartmentIdState] = useState<number | null>(loadDepartment);
  const [skipped, setSkipped] = useState<number[]>(() => loadSkippedGroups());
  const [countedHere, setCountedHere] = useState<number[]>([]);
  const [pickedGroupId, setPickedGroupId] = useState<number | null>(null);

  // A URL manda também depois de montada: o wouter não remonta a página quando
  // outro link para ela é seguido. Ajuste durante o render, como no resto do admin.
  const [seenUrlGroup, setSeenUrlGroup] = useState<number | null>(null);
  if (groupFromUrl !== seenUrlGroup) {
    setSeenUrlGroup(groupFromUrl);
    if (groupFromUrl !== null) {
      setPickedGroupId(groupFromUrl);
      // Pedido de novo pelo link depois de contado aqui: é para contar outra vez.
      setCountedHere((current) => current.filter((id) => id !== groupFromUrl));
    }
  }

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedTerm = useDebounce(searchTerm, 300);
  const [scannerOpen, setScannerOpen] = useState(false);

  const queue = useGetStockCountQueue({ departmentId, limit: QUEUE_LIMIT, excludeGroupIds: skipped });
  const summary = useGetStockCountSummary();
  const search = useSearchStockCountGroups(debouncedTerm);

  const remaining = (queue.data?.items ?? []).filter((item) => !countedHere.includes(item.productGroupId));
  const pinned = pickedGroupId !== null && !countedHere.includes(pickedGroupId) ? pickedGroupId : null;
  const currentGroupId = pinned ?? remaining[0]?.productGroupId ?? null;
  const currentFromQueue = remaining.find((item) => item.productGroupId === currentGroupId);

  /** Solta o produto fixado e tira o `?produto=` da URL, para o F5 não fixá-lo de novo. */
  function unpin() {
    setPickedGroupId(null);
    if (groupFromUrl !== null) navigate(STOCK_COUNT_PATH, { replace: true });
  }

  function pick(groupId: number) {
    setPickedGroupId(groupId);
    setCountedHere((current) => current.filter((id) => id !== groupId));
    setSearchTerm("");
  }

  return {
    summary: summary.data,
    departments: queue.data?.departments ?? [],
    departmentId,
    setDepartmentId: (value: number | null) => {
      setDepartmentIdState(value);
      saveDepartment(value);
    },

    isLoadingQueue: queue.isLoading,
    queueFailed: queue.isError && !queue.isFetching,
    reloadQueue: () => void queue.refetch(),
    /**
     * Esperando contagem no filtro. O total do servidor já tira quem ficou em
     * dia; desconta-se só o contado aqui que a fila ainda traz (a fila nova não
     * chegou). Descontar todos os contados aqui contava duas vezes depois da
     * fila nova (revisão de 10/12/2026).
     */
    pendingCount: Math.max(
      0,
      (queue.data?.totalPending ?? 0) -
        countedHere.filter((id) => (queue.data?.items ?? []).some((item) => item.productGroupId === id))
          .length,
    ),

    currentGroupId,
    /** A linha da fila do produto no cartão — traz o motivo ("Estoque fantasma"). Ausente no fixado de fora da fila. */
    currentReason: currentFromQueue?.reason,
    currentBand: currentFromQueue?.band,
    isPinned: pinned !== null,
    upNext: remaining.filter((item) => item.productGroupId !== currentGroupId).slice(0, UP_NEXT_SIZE),

    /** Gravou: o próximo aparece sem esperar a fila nova. */
    onCounted: (groupId: number) => {
      setCountedHere((current) => (current.includes(groupId) ? current : [...current, groupId]));
      if (pickedGroupId === groupId) unpin();
    },
    /** Fora da fila até amanhã, neste aparelho. O fixado só é dispensado. */
    skip: () => {
      if (currentGroupId === null) return;
      if (pinned !== null) {
        unpin();
        return;
      }
      const next = addSkipped(skipped, currentGroupId);
      setSkipped(next);
      saveSkippedGroups(next);
    },
    skippedCount: skipped.length,
    clearSkipped: () => {
      setSkipped([]);
      saveSkippedGroups([]);
    },

    searchTerm,
    setSearchTerm,
    searchResults: debouncedTerm.trim().length >= 2 ? (search.data ?? []) : [],
    isSearching: search.isFetching,
    pick,
    scannerOpen,
    setScannerOpen,
    /**
     * O código lido pela câmera. Um produto só, abre o cartão e fecha a câmera;
     * mais de um (código repetido no cadastro), vira a busca para a pessoa escolher.
     */
    onScan: async (code: string): Promise<ScanFeedback> => {
      try {
        const found = await searchStockCountGroups(code);
        if (found.length === 0) return { tone: "error", message: `Nenhum produto com o código ${code}.` };
        if (found.length > 1) {
          setSearchTerm(code);
          return {
            tone: "warning",
            message: "Mais de um produto com este código: escolha na lista.",
            close: true,
          };
        }
        pick(found[0]!.productGroupId);
        return { tone: "success", message: found[0]!.name, close: true };
      } catch {
        return { tone: "error", message: "Não foi possível buscar o código. Confira a conexão." };
      }
    },
  };
}
