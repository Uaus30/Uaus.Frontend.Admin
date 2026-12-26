import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  EXPENSE_CATEGORY,
  createExpense,
  createFinancialClosing,
  getFinancialReportSummaryQueryKey,
  getGetCapitalContributionsQueryKey,
  getGetExpensesQueryKey,
  getGetFinancialClosingsQueryKey,
  getGetPurchaseBudgetQueryKey,
  previewFinancialClosing,
  type PreviewFinancialClosingPayload,
} from "@workspace/api-client-react";
import { useToast } from "@workspace/ui";
import { describeApiError, toDateKey } from "@workspace/core";
import { nextMonthName } from "../closing-statement";
import { EMPTY_COST_DRAFT, checkCash, hasCostDraft, parseCostDraft } from "../closing-balance";
import { formatCompetence, monthRange } from "../month-selection";
import { useClosingCompetence } from "./useClosingCompetence";
import type { FinancialClosingPreviewDto, NewClosingStep } from "../types";

/** O período congelado junto com a prévia: é ele que a confirmação envia. */
type ClosingPeriod = Pick<PreviewFinancialClosingPayload, "periodStart" | "periodEnd">;

/**
 * useNewClosing
 *
 * O novo fechamento em dois passos (26/12/2026): escolher o mês → conferir e
 * fechar. Nada precisa ser digitado: os custos vêm da Carteira, o lucro vai
 * inteiro para os sócios e o que fica na loja é calculado. A prévia não persiste
 * nada, e a confirmação RECALCULA tudo no servidor.
 *
 * São opcionais: lançar um custo esquecido (vira um custo da Carteira, no último
 * dia do mês, e a prévia é refeita), contar o caixa e escrever uma observação.
 */
export function useNewClosing() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const competence = useClosingCompetence(open);
  const [step, setStep] = useState<NewClosingStep>("competencia");
  const [notes, setNotes] = useState("");
  const [preview, setPreview] = useState<FinancialClosingPreviewDto | null>(null);
  // A confirmação envia SEMPRE esta cópia congelada — nunca o select atual.
  const [period, setPeriod] = useState<ClosingPeriod | null>(null);
  // Um custo foi lançado e a prévia na tela ainda não o conta. Se o recálculo
  // falhar, confirmar gravaria um lucro que ninguém viu.
  const [previewStale, setPreviewStale] = useState(false);
  const [countedText, setCountedText] = useState("");
  const [balanceNotes, setBalanceNotes] = useState("");
  const [costDraft, setCostDraft] = useState(EMPTY_COST_DRAFT);

  const cashCheck = checkCash(preview?.calculatedBalance, countedText, balanceNotes);

  const previewMutation = useMutation({
    mutationFn: (input: ClosingPeriod) => previewFinancialClosing(input),
    onSuccess: (data, input) => {
      if (!data) return;
      setPreview(data);
      setPeriod(input);
      setPreviewStale(false);
      setStep("conferencia");
    },
    onError: (error: unknown) => {
      toast({
        title: "Erro ao calcular a prévia",
        description: describeApiError(error),
        error,
        variant: "destructive",
      });
    },
  });

  const expenseMutation = useMutation({
    mutationFn: createExpense,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetExpensesQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetPurchaseBudgetQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getFinancialReportSummaryQueryKey() }),
      ]);
    },
    onError: (error: unknown) => {
      toast({
        title: "Erro ao lançar o custo",
        description: describeApiError(error),
        error,
        variant: "destructive",
      });
    },
  });

  function clearPreview() {
    setPreview(null);
    setPreviewStale(false);
    setCountedText("");
    setBalanceNotes("");
    setCostDraft(EMPTY_COST_DRAFT);
    setStep("competencia");
  }

  /** Abre o diálogo zerado; o mês sugerido chega com o `next`. */
  function openNewClosing() {
    competence.reset();
    clearPreview();
    setPeriod(null);
    setNotes("");
    setOpen(true);
  }

  function handleCalculatePreview() {
    const { month, year, selected } = competence;
    if (month == null) {
      toast({
        title: "Escolha o mês",
        description: "Selecione o mês e o ano do fechamento antes de continuar.",
        variant: "destructive",
      });
      return;
    }
    if (selected?.disabled) {
      toast({
        title: "Mês indisponível",
        description: `${formatCompetence({ year, month })} não pode ser fechado agora: ${
          selected.statusLabel ??
          (selected.availability === "fechado" ? "já tem fechamento" : "fora da sequência")
        }.`,
        variant: "destructive",
      });
      return;
    }

    previewMutation.mutate(monthRange({ year, month }));
  }

  /**
   * Lança um custo que faltou no mês e refaz a prévia. Ele nasce na Carteira, no
   * último dia do mês (ou hoje, com o mês em andamento: custo futuro é recusado),
   * e não dentro do fechamento — senão os dois contariam histórias diferentes.
   * Recusado, o que foi digitado continua nos campos.
   */
  async function handleAddCost() {
    const cost = parseCostDraft(costDraft);
    if (!cost || !period || expenseMutation.isPending || previewMutation.isPending) return;
    const today = toDateKey(new Date());
    try {
      await expenseMutation.mutateAsync({
        expenseDate: period.periodEnd < today ? period.periodEnd : today,
        category: EXPENSE_CATEGORY.Occasional,
        description: cost.description,
        amount: cost.amount,
      });
    } catch {
      return; // O erro já saiu no toast da mutação.
    }
    setCostDraft(EMPTY_COST_DRAFT);
    setPreviewStale(true);
    previewMutation.mutate(period);
  }

  const confirmMutation = useMutation({
    mutationFn: (payload: Parameters<typeof createFinancialClosing>[0]) => createFinancialClosing(payload),
    onSuccess: async (_data, payload) => {
      // O prefixo dos fechamentos alcança a listagem, os meses fechados e o
      // `next`. A faixa ganha o saldo inicial do mês seguinte, e o mês fechado
      // deixa de aceitar aporte e custo.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetFinancialClosingsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetPurchaseBudgetQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetCapitalContributionsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetExpensesQueryKey() }),
      ]);
      toast({
        title: "Mês fechado",
        description: `O lucro foi distribuído aos sócios. Quem for reinvestir lança um aporte em ${nextMonthName(payload.periodEnd)}.`,
      });
      setOpen(false);
    },
    onError: (error: unknown) => {
      toast({
        title: "Erro ao confirmar o fechamento",
        description: describeApiError(error),
        error,
        variant: "destructive",
      });
    },
  });

  const isCalculating = previewMutation.isPending || expenseMutation.isPending;
  let blockedReason = cashCheck.problem;
  if (!isCalculating && hasCostDraft(costDraft))
    blockedReason = "Há um custo digitado que não foi lançado. Lance-o ou apague os campos.";
  else if (!isCalculating && previewStale)
    blockedReason = "O custo foi lançado, mas a conta não foi refeita. Volte e continue para recalcular.";
  const canConfirm =
    preview !== null && !isCalculating && !confirmMutation.isPending && blockedReason === null;

  function handleConfirmClosing() {
    if (!canConfirm || !period) return;
    confirmMutation.mutate({
      ...period,
      closingBalance: cashCheck.counted,
      balanceNotes: cashCheck.notesRequired ? balanceNotes.trim() : null,
      notes: notes.trim() || null,
    });
  }

  // Quem contou vê na tela o que vai ser gravado: o contado no lugar do calculado.
  const shownPreview =
    preview && cashCheck.counted !== null
      ? {
          ...preview,
          closingBalance: cashCheck.counted,
          balanceDifference: cashCheck.difference,
          balanceNotes: balanceNotes.trim() || null,
        }
      : preview;

  return {
    open,
    step,
    competence,
    preview: shownPreview,
    notes,
    setNotes,
    countedText,
    setCountedText,
    balanceNotes,
    setBalanceNotes,
    cashCheck,
    blockedReason,
    isCalculating,
    isSaving: confirmMutation.isPending,
    canConfirm,
    openNewClosing,
    closeNewClosing: () => setOpen(false),
    handleCalculatePreview,
    costEntry: { draft: costDraft, onDraftChange: setCostDraft, onAdd: () => void handleAddCost() },
    /** Volta ao mês: a prévia sai (era de outro período), a observação fica. */
    backToCompetence: clearPreview,
    handleConfirmClosing,
  };
}
