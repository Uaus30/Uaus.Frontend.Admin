import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createCashCount,
  deleteCashCount,
  getGetCashCountExpectedQueryKey,
  getGetCashCountsQueryKey,
  getGetPurchaseBudgetQueryKey,
  useGetCashCountExpected,
  useGetCashCounts,
  type CashCountDto,
} from "@workspace/api-client-react";
import { useToast } from "@workspace/ui";
import { describeApiError, parseAmountOrNull } from "@workspace/core";
import { amountOf, cashCountPreview, type CashCountForm } from "../lib/cash-count";

const EMPTY_FORM: CashCountForm = {
  drawer: "",
  bank: "",
  cardReceivable: "",
  paidFixedCostIds: [],
  notes: "",
};

/**
 * useCashCount
 *
 * A conferência de caixa da Carteira (29/11/2026): a lista das contagens do mês
 * na tela e a modal de contar. O previsto só é buscado com a modal aberta (e de
 * novo a cada abertura: muda a cada venda), e os fixos começam marcados como na
 * última contagem do mês. A diferença aparece enquanto o dono digita; falta acima
 * de qualquer valor pede o motivo antes de enviar, e o servidor confere de novo
 * com o previsto da hora — se ele recusar, o previsto é relido para a modal
 * mostrar a conta que o servidor fez (revisão de 29/11/2026). Gravar
 * ou excluir invalida as conferências, o previsto e a faixa — o ajuste muda os
 * saldos dos cartões.
 *
 * @param month o mês na tela (`"yyyy-MM"`); a conferência só existe no corrente.
 * @param isCurrentMonth se o mês na tela é o corrente: fora dele não há botão.
 */
export function useCashCount(month: string, isCurrentMonth: boolean) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState<Omit<CashCountForm, "paidFixedCostIds">>(EMPTY_FORM);
  /** Os fixos que o dono marcou nesta abertura; nulo é "ainda não mexeu". */
  const [paidChoice, setPaidChoice] = useState<number[] | null>(null);

  const countsQuery = useGetCashCounts({ month });
  // Relido a cada abertura (muda a cada venda) e só com a modal aberta. Sem
  // releitura no foco da janela: a modal piscaria no meio da digitação.
  const expectedQuery = useGetCashCountExpected({
    query: { enabled: open, staleTime: 0, refetchOnWindowFocus: false },
  });
  const expected = expectedQuery.data;
  const isLoadingExpected = open && (expectedQuery.isLoading || expectedQuery.isFetching);

  // Até o dono mexer, os fixos começam como na última contagem do mês.
  const defaultPaid =
    expected?.fixedCosts.filter((item) => item.paidInLastCount).map((item) => item.fixedCostId) ?? [];
  const paidFixedCostIds = paidChoice ?? defaultPaid;
  const form: CashCountForm = { ...typed, paidFixedCostIds };

  function setForm(next: CashCountForm) {
    const { paidFixedCostIds: paid, ...rest } = next;
    setTyped(rest);
    if (paid !== paidFixedCostIds) setPaidChoice(paid);
  }

  function invalidate() {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: getGetCashCountsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetCashCountExpectedQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetPurchaseBudgetQueryKey() }),
    ]);
  }

  const save = useMutation({
    mutationFn: (input: CashCountForm) =>
      createCashCount({
        drawerAmount: amountOf(input.drawer),
        bankAmount: amountOf(input.bank),
        cardReceivableAmount: amountOf(input.cardReceivable),
        paidFixedCostIds: input.paidFixedCostIds,
        notes: input.notes.trim() || null,
      }),
    onSuccess: async () => {
      setOpen(false);
      await invalidate();
      toast({ title: "Conferência registrada.", description: "A carteira já conta com o ajuste de caixa." });
    },
    onError: (error: unknown) => {
      // Uma venda ou um lançamento no meio da contagem muda o previsto do servidor:
      // relido, a modal (ainda aberta, com o que foi digitado) mostra a conta dele.
      void queryClient.invalidateQueries({ queryKey: getGetCashCountExpectedQueryKey() });
      toast({
        title: "Erro ao registrar a conferência",
        description: describeApiError(error),
        error,
        variant: "destructive",
      });
    },
  });

  const remove = useMutation({
    mutationFn: (count: CashCountDto) => deleteCashCount(count.id),
    onSuccess: async () => {
      await invalidate();
      toast({ title: "Conferência excluída.", description: "O ajuste dela saiu da carteira." });
    },
    onError: (error: unknown) =>
      toast({
        title: "Erro ao excluir a conferência",
        description: describeApiError(error),
        error,
        variant: "destructive",
      }),
  });

  const preview = expected ? cashCountPreview(expected, form) : null;

  function openCount() {
    setTyped(EMPTY_FORM);
    setPaidChoice(null);
    setOpen(true);
  }

  function toggleFixedCost(id: number, paid: boolean) {
    // Atualização funcional: dois cliques antes de a tela redesenhar não podem
    // perder o primeiro (achado no smoke de 29/11/2026).
    setPaidChoice((current) => {
      const others = (current ?? defaultPaid).filter((item) => item !== id);
      return paid ? [...others, id] : others;
    });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (save.isPending || isLoadingExpected || !expected?.canCount || !preview) return;
    if (!form.drawer.trim() && !form.bank.trim() && !form.cardReceivable.trim()) {
      toast({
        title: "Informe o que foi contado",
        description: "Gaveta, banco ou maquininha.",
        variant: "destructive",
      });
      return;
    }
    if ([form.drawer, form.bank, form.cardReceivable].some((value) => parseAmountOrNull(value) === null)) {
      toast({
        title: "Confira os valores contados",
        description: "Um deles não é um valor. Use, por exemplo, 1.234,56.",
        variant: "destructive",
      });
      return;
    }
    if (preview.needsReason && !form.notes.trim()) {
      toast({
        title: "Informe o motivo da falta",
        description: "Faltou dinheiro: diga o que pode ter acontecido.",
        variant: "destructive",
      });
      return;
    }
    save.mutate(form);
  }

  return {
    counts: countsQuery.data,
    isLoadingCounts: countsQuery.isLoading,
    /** O botão "Conferir caixa" só existe no mês corrente. */
    canOpen: isCurrentMonth,
    open,
    openCount,
    close: () => setOpen(false),
    expected,
    isLoadingExpected,
    expectedError: expectedQuery.error,
    form,
    setForm,
    toggleFixedCost,
    preview,
    submit,
    isSaving: save.isPending,
    /** Devolve a Promise: o `ConfirmDialog` só fecha quando ela resolve. */
    deleteCount: (count: CashCountDto) => remove.mutateAsync(count),
  };
}

export type CashCountState = ReturnType<typeof useCashCount>;
