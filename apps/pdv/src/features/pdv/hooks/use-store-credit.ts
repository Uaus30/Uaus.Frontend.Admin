import { useCallback, useMemo, useState } from "react";
import { create } from "zustand";
import { useQueryClient } from "@tanstack/react-query";
import {
  ApiError,
  getGetSaleDetailsQueryKey,
  getGetStoreCreditsQueryKey,
  getSearchPdvSalesQueryKey,
  lookupStoreCredit,
} from "@workspace/api-client-react";
import {
  describeApiError,
  isRefundNotesValid,
  normalizeStoreCreditCode,
  splitStoreCredits,
  type StoreCreditSplit,
} from "@workspace/core";
import { useOfflineStore } from "@/stores/use-offline-store";
import { usePdvStore } from "@/stores/use-pdv-store";
import { CREDIT_AWAITING_MESSAGE } from "@/services/store-credit-sale";

/**
 * O destino da sobra do vale quando a compra é menor que ele (22/12/2026).
 *
 * O padrão é o vale novo: o dono quer o dinheiro saindo da gaveta só "em casos
 * esporádicos", e por isso ele pede a escolha e a justificativa. Store porque
 * quem pergunta é o pagamento e quem grava é o `useSaleCheckout`.
 */
export const useLeftoverChoice = create<{
  inMoney: boolean;
  paymentMethodId: number | null;
  notes: string;
  setInMoney: (inMoney: boolean) => void;
  setPaymentMethodId: (id: number) => void;
  setNotes: (notes: string) => void;
  reset: () => void;
}>((set) => ({
  inMoney: false,
  paymentMethodId: null,
  notes: "",
  setInMoney: (inMoney) => set({ inMoney }),
  setPaymentMethodId: (paymentMethodId) => set({ paymentMethodId }),
  setNotes: (notes) => set({ notes }),
  reset: () => set({ inMoney: false, paymentMethodId: null, notes: "" }),
}));

/** O que falta para a sobra sair em dinheiro; nulo quando pode confirmar. */
export function leftoverProblem(
  split: StoreCreditSplit,
  choice: { inMoney: boolean; paymentMethodId: number | null; notes: string },
): string | null {
  if (split.leftover <= 0 || !choice.inMoney) return null;
  if (choice.paymentMethodId === null) return "Escolha como o dinheiro volta ao cliente";
  if (!isRefundNotesValid(choice.notes)) return "Escreva a justificativa";
  return null;
}

/** O que os vales fazem na venda que está no carrinho. */
export function useStoreCreditSplit(): StoreCreditSplit {
  const credits = usePdvStore((state) => state.storeCredits);
  const total = usePdvStore((state) => state.getTotalBeforeCredits());
  return useMemo(() => splitStoreCredits(total, credits), [credits, total]);
}

/**
 * O vale no pagamento. `covered` diz que ele paga a compra inteira (não há forma de
 * pagamento a escolher), e `pending`, que falta decidir a sobra.
 */
export function useCheckoutCredit() {
  const split = useStoreCreditSplit();
  const choice = useLeftoverChoice();
  return {
    split,
    covered: split.used.length > 0 && split.due === 0,
    pending: leftoverProblem(split, choice) !== null,
  };
}

/** Consulta o vale e o aplica na venda, sem uma segunda confirmação. */
export function useApplyStoreCredit() {
  const online = useOfflineStore((state) => state.online);
  const [searching, setSearching] = useState(false);

  /** @returns A recusa, pronta para o operador ler ao cliente, ou nulo quando entrou. */
  const apply = useCallback(
    async (rawCode: string): Promise<string | null> => {
      const code = normalizeStoreCreditCode(rawCode);
      const { editingSaleId, storeCredits, creditAwaiting, applyStoreCredit } = usePdvStore.getState();

      if (creditAwaiting) return CREDIT_AWAITING_MESSAGE;
      if (editingSaleId !== null) return "O vale entra só em venda nova. Conclua ou descarte a edição.";
      if (storeCredits.some((credit) => credit.code === code)) return `O vale ${code} já está nesta venda.`;
      if (!online) return "Sem internet não dá para conferir o vale-troca. Tente quando a conexão voltar.";

      setSearching(true);
      try {
        const credit = await lookupStoreCredit(code);
        applyStoreCredit({ code: credit.code, amount: credit.amount });
        return null;
      } catch (error) {
        return error instanceof ApiError
          ? describeApiError(error, "Não foi possível consultar o vale.")
          : "Sem resposta do servidor. Confira a internet e tente de novo.";
      } finally {
        setSearching(false);
      }
    },
    [online],
  );

  return { apply, searching };
}

/** Atualiza o que muda quando um item volta ou um vale é usado. */
export function useExchangeRefresh(): () => Promise<void> {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await Promise.all(
      [
        getGetStoreCreditsQueryKey(),
        getSearchPdvSalesQueryKey(),
        getGetSaleDetailsQueryKey(),
        ["pdv-products"],
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
  }, [queryClient]);
}

/** A tela "Devolver o vale em dinheiro", aberta pelo FINALIZAR com o carrinho vazio. */
export const useStoreCreditRefundDialog = create<{ open: boolean; show: () => void; close: () => void }>(
  (set) => ({ open: false, show: () => set({ open: true }), close: () => set({ open: false }) }),
);

/** A tela de devolução de uma venda, aberta pelo histórico. */
export const useSaleReturnDialog = create<{
  saleId: number | null;
  open: boolean;
  /** Conta as aberturas: cada uma começa com o formulário limpo. */
  seq: number;
  show: (saleId: number) => void;
  close: () => void;
}>((set) => ({
  saleId: null,
  open: false,
  seq: 0,
  show: (saleId) => set((state) => ({ saleId, open: true, seq: state.seq + 1 })),
  close: () => set({ open: false }),
}));
