import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  EXPENSE_CATEGORY,
  createExpense,
  createReinvestment,
  deleteExpense,
  deleteReinvestment,
  enumCode,
  getFinancialReportSummaryQueryKey,
  getGetExpensesQueryKey,
  getGetPurchaseBudgetQueryKey,
  getGetReinvestmentsQueryKey,
  updateExpense,
  useGetExpenses,
  useGetReinvestments,
  type ExpenseDto,
  type ReinvestmentDto,
} from "@workspace/api-client-react";
import { useToast } from "@workspace/ui";
import { describeApiError, toDateKey, toMonthKey } from "@workspace/core";

/** O formulário do custo, como digitado (valor em texto: vazio é não preenchido). */
export type ExpenseForm = {
  expenseDate: string;
  category: string;
  description: string;
  amount: string;
  notes: string;
};

/** O formulário do reinvestimento. */
export type ReinvestmentForm = { reinvestmentDate: string; amount: string; notes: string };

/**
 * A data com que o lançamento nasce: hoje no mês corrente; no mês anterior ainda
 * aberto que está na tela, o último dia dele — senão o custo cairia no mês de
 * hoje, e o mês na tela não mudaria (revisão de 29/11/2026).
 */
function defaultDate(month: string): string {
  const today = new Date();
  if (month >= toMonthKey(today)) return toDateKey(today);
  const [year, monthNumber] = month.split("-").map(Number);
  return toDateKey(new Date(year, monthNumber, 0));
}

function emptyExpense(month: string): ExpenseForm {
  return {
    expenseDate: defaultDate(month),
    category: String(EXPENSE_CATEGORY.Supplies),
    description: "",
    amount: "",
    notes: "",
  };
}

function emptyReinvestment(month: string): ReinvestmentForm {
  return { reinvestmentDate: defaultDate(month), amount: "", notes: "" };
}

/**
 * useWalletEntries
 *
 * Os lançamentos da Carteira (29/11/2026): os custos variáveis do mês (insumo e
 * eventual) e os reinvestimentos (do lucro disponível para o Capital de Giro),
 * com as modais de lançar, editar e excluir. Toda mutação invalida os custos,
 * os reinvestimentos e a faixa — é dela que saem os saldos dos cartões, e o
 * lançamento "afeta o saldo na hora" (item 4 do dono). As recusas de regra (mês
 * fechado, data no futuro, reinvestimento acima do lucro) chegam do servidor,
 * com a mensagem dele.
 */
export function useWalletEntries(month: string) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const expensesQuery = useGetExpenses({ month });
  const reinvestmentsQuery = useGetReinvestments({ month });

  const [expenseOpen, setExpenseOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseDto | null>(null);
  const [expenseForm, setExpenseForm] = useState<ExpenseForm>(() => emptyExpense(month));
  const [reinvestmentOpen, setReinvestmentOpen] = useState(false);
  const [reinvestmentForm, setReinvestmentForm] = useState<ReinvestmentForm>(() => emptyReinvestment(month));

  function invalidate() {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: getGetExpensesQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetReinvestmentsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetPurchaseBudgetQueryKey() }),
      // O lucro do resumo financeiro desconta os custos lançados (26/12/2026).
      queryClient.invalidateQueries({ queryKey: getFinancialReportSummaryQueryKey() }),
    ]);
  }

  function fail(title: string) {
    return (error: unknown) =>
      toast({ title, description: describeApiError(error), error, variant: "destructive" });
  }

  const saveExpense = useMutation({
    mutationFn: async (input: { id: number | null; form: ExpenseForm }) => {
      const payload = {
        expenseDate: input.form.expenseDate,
        category: Number(input.form.category),
        description: input.form.description.trim(),
        amount: Number(input.form.amount),
        notes: input.form.notes.trim() || null,
      };
      return input.id ? updateExpense(input.id, payload) : createExpense(payload);
    },
    onSuccess: async (_data, input) => {
      setExpenseOpen(false);
      setEditingExpense(null);
      await invalidate();
      toast({ title: input.id ? "Custo alterado." : "Custo lançado na carteira." });
    },
    onError: fail("Erro ao salvar o custo"),
  });

  const removeExpense = useMutation({
    mutationFn: (expense: ExpenseDto) => deleteExpense(expense.id),
    onSuccess: async () => {
      await invalidate();
      toast({ title: "Custo excluído." });
    },
    onError: fail("Erro ao excluir o custo"),
  });

  const saveReinvestment = useMutation({
    mutationFn: (form: ReinvestmentForm) =>
      createReinvestment({
        reinvestmentDate: form.reinvestmentDate,
        amount: Number(form.amount),
        notes: form.notes.trim() || null,
      }),
    onSuccess: async () => {
      setReinvestmentOpen(false);
      await invalidate();
      toast({ title: "Lucro reinvestido no Capital de Giro." });
    },
    onError: fail("Erro ao reinvestir"),
  });

  const removeReinvestment = useMutation({
    mutationFn: (reinvestment: ReinvestmentDto) => deleteReinvestment(reinvestment.id),
    onSuccess: async () => {
      await invalidate();
      toast({ title: "Reinvestimento excluído." });
    },
    onError: fail("Erro ao excluir o reinvestimento"),
  });

  function openNewExpense() {
    setEditingExpense(null);
    setExpenseForm(emptyExpense(month));
    setExpenseOpen(true);
  }

  function openEditExpense(expense: ExpenseDto) {
    setEditingExpense(expense);
    setExpenseForm({
      expenseDate: expense.expenseDate.slice(0, 10),
      category: String(enumCode(expense.category, EXPENSE_CATEGORY) || EXPENSE_CATEGORY.Supplies),
      description: expense.description,
      amount: String(expense.amount),
      notes: expense.notes ?? "",
    });
    setExpenseOpen(true);
  }

  function submitExpense(event: React.FormEvent) {
    event.preventDefault();
    if (saveExpense.isPending) return;
    const amount = Number(expenseForm.amount);
    if (
      !expenseForm.description.trim() ||
      !expenseForm.amount.trim() ||
      Number.isNaN(amount) ||
      amount <= 0
    ) {
      toast({
        title: "Preencha os campos obrigatórios",
        description: "Informe a descrição e um valor maior que zero.",
        variant: "destructive",
      });
      return;
    }
    saveExpense.mutate({ id: editingExpense?.id ?? null, form: expenseForm });
  }

  function openReinvestment() {
    setReinvestmentForm(emptyReinvestment(month));
    setReinvestmentOpen(true);
  }

  function submitReinvestment(event: React.FormEvent) {
    event.preventDefault();
    if (saveReinvestment.isPending) return;
    const amount = Number(reinvestmentForm.amount);
    if (!reinvestmentForm.amount.trim() || Number.isNaN(amount) || amount <= 0) {
      toast({ title: "Informe um valor maior que zero.", variant: "destructive" });
      return;
    }
    saveReinvestment.mutate(reinvestmentForm);
  }

  return {
    expenses: expensesQuery.data,
    isLoadingExpenses: expensesQuery.isLoading,
    reinvestments: reinvestmentsQuery.data,
    isLoadingReinvestments: reinvestmentsQuery.isLoading,
    // custo
    expenseOpen,
    editingExpense,
    expenseForm,
    setExpenseForm,
    openNewExpense,
    openEditExpense,
    closeExpense: () => setExpenseOpen(false),
    submitExpense,
    isSavingExpense: saveExpense.isPending,
    /** Devolve a Promise: o `ConfirmDialog` só fecha quando ela resolve. */
    deleteExpense: (expense: ExpenseDto) => removeExpense.mutateAsync(expense),
    // reinvestimento
    reinvestmentOpen,
    reinvestmentForm,
    setReinvestmentForm,
    openReinvestment,
    closeReinvestment: () => setReinvestmentOpen(false),
    submitReinvestment,
    isSavingReinvestment: saveReinvestment.isPending,
    deleteReinvestment: (reinvestment: ReinvestmentDto) => removeReinvestment.mutateAsync(reinvestment),
  };
}

export type WalletEntriesState = ReturnType<typeof useWalletEntries>;
