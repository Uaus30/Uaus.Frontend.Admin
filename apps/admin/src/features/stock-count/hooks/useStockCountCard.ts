import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@workspace/ui";
import { describeApiError, formatQuantity } from "@workspace/core";
import {
  getGetPurchaseEntriesQueryKey,
  getGetStockCountGroupQueryKey,
  getGetStockCountsQueryKey,
  getGetStockWriteOffsQueryKey,
  registerGroupStockCount,
  useGetStockCountGroup,
  type StockCountGroupResultDto,
} from "@workspace/api-client-react";

import { RESOURCE_KEYS } from "@/hooks/use-catalog";
import { announceReactivatedProducts } from "@/lib/product-reactivation";
import {
  buildRegisterItems,
  canCheck,
  canRegister,
  countedVariations,
  emptyDraft,
  stepCounted,
} from "../lib/count-draft";
import type { CardStep, CountReason, VariationDraft } from "../types";

/**
 * O cartão de um produto na conferência: as variações, o número contado de
 * cada uma e a gravação.
 *
 * **A contagem é às cegas** (decisão do dono, 10/12/2026): o saldo do sistema
 * não aparece enquanto a pessoa conta. Quem vê "5" tende a contar até achar 5.
 * O cartão compara só no "Conferir": tudo bate, grava na hora; algo difere,
 * mostra o sistema ao lado do contado e pede o porquê de cada diferença — ou
 * deixa recontar, que é o certo antes de lançar baixa.
 *
 * O saldo VISTO vai junto na gravação: se alguém vendeu enquanto a pessoa
 * contava, o servidor recusa ("o saldo mudou"), o cartão relê o produto e a
 * pessoa confere de novo. Sem isso a venda viraria "sobra".
 *
 * @param onCounted Chamado com o grupo depois de gravar — é o que avança a fila.
 */
export function useStockCountCard(groupId: number | null, onCounted: (groupId: number) => void) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  // Sempre do servidor: o cartão é o saldo de AGORA, e é ele que vai como visto.
  const groupQuery = useGetStockCountGroup(groupId, { query: { staleTime: 0 } });

  const [drafts, setDrafts] = useState<Record<number, VariationDraft>>({});
  const [step, setStep] = useState<CardStep>("count");
  // Outro produto, outro cartão: ajuste durante o render, como no resto do admin.
  const [seenGroupId, setSeenGroupId] = useState(groupId);
  if (seenGroupId !== groupId) {
    setSeenGroupId(groupId);
    setDrafts({});
    setStep("count");
  }

  const group = groupQuery.data?.productGroupId === groupId ? groupQuery.data : undefined;
  const variations = group?.variations ?? [];
  const counted = countedVariations(variations, drafts);

  const mutation = useMutation({
    mutationFn: () => registerGroupStockCount(groupId!, buildRegisterItems(counted, drafts), "Conference"),
    onSuccess: (result) => {
      toast(describeResult(result));
      announceReactivatedProducts(result.items.flatMap((item) => item.reactivatedProducts ?? []));
      onCounted(result.productGroupId);
      void invalidate();
    },
    onError: (error: unknown) => {
      // Recusada porque o saldo mudou: relido, o cartão compara com o de agora.
      void queryClient.invalidateQueries({ queryKey: getGetStockCountGroupQueryKey() });
      setStep("count");
      toast({
        title: "Não foi possível registrar a contagem",
        description: describeApiError(error, "Confira os números e tente de novo."),
        error,
        variant: "destructive",
      });
    },
  });

  /** O que a contagem mexe: a conferência inteira, o estoque e os dois documentos. */
  function invalidate() {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: getGetStockCountsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetStockWriteOffsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetPurchaseEntriesQueryKey() }),
      queryClient.invalidateQueries({ queryKey: RESOURCE_KEYS.products }),
    ]);
  }

  function updateDraft(productId: number, patch: Partial<VariationDraft>) {
    setDrafts((current) => ({
      ...current,
      [productId]: { ...(current[productId] ?? emptyDraft()), ...patch },
    }));
  }

  return {
    group,
    isLoading: groupId !== null && groupQuery.isLoading,
    loadFailed: groupQuery.isError && !groupQuery.isFetching,
    reload: () => void groupQuery.refetch(),
    drafts,
    step,
    counted,
    /** Só as que diferem — é o que a revisão mostra. */
    differences: counted.filter((item) => item.difference !== 0),
    setCounted: (productId: number, value: string) => updateDraft(productId, { counted: value }),
    stepCounted: (productId: number, delta: number) =>
      updateDraft(productId, { counted: stepCounted(drafts[productId]?.counted ?? "", delta) }),
    setReason: (productId: number, reason: CountReason | null) => updateDraft(productId, { reason }),
    setOtherText: (productId: number, otherText: string) => updateDraft(productId, { otherText }),
    canCheck: group !== undefined && canCheck(variations, drafts),
    canRegister: canRegister(counted, drafts),
    isSaving: mutation.isPending,
    /** Compara com o sistema: tudo bate, grava; algo difere, vai para a revisão. */
    check: () => {
      if (!group || !canCheck(variations, drafts) || mutation.isPending) return;
      if (counted.every((item) => item.difference === 0)) mutation.mutate();
      else setStep("review");
    },
    /** Volta a contar. Os números ficam: recontar é conferir, não começar do zero. */
    recount: () => setStep("count"),
    register: () => {
      if (canRegister(counted, drafts) && !mutation.isPending) mutation.mutate();
    },
  };
}

/** O aviso diz o que foi LANÇADO: confere, falta (baixa) e sobra (entrada) são desfechos diferentes. */
export function describeResult(result: StockCountGroupResultDto) {
  const faltas = result.items.filter((item) => item.difference < 0);
  const sobras = result.items.filter((item) => item.difference > 0);
  const nome = result.group.name;

  if (faltas.length === 0 && sobras.length === 0) {
    return { title: "Estoque confere", description: `${nome} bateu com o sistema. Em dia por 90 dias.` };
  }

  const partes = [
    faltas.length > 0 &&
      `falta de ${formatQuantity(faltas.reduce((total, item) => total - item.difference, 0))} un. (baixa de inventário)`,
    sobras.length > 0 &&
      `sobra de ${formatQuantity(sobras.reduce((total, item) => total + item.difference, 0))} un. (entrada de ajuste)`,
  ].filter(Boolean);

  return {
    title: "Contagem registrada",
    description: `${nome}: ${partes.join(" e ")}. O saldo agora é o contado.`,
  };
}
