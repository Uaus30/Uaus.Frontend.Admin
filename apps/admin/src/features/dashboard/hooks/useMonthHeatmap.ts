import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  STALE_TIME,
  deleteDailyNote,
  getGetDailyNotesQueryKey,
  saveDailyNote,
  useGetDailyNotes,
} from "@workspace/api-client-react";
import { describeApiError } from "@workspace/core";
import { useToast } from "@workspace/ui";
import { getDashboardMonthView } from "@/features/dashboard/api";
import { useScreenState } from "@/hooks/use-screen-state";
import { monthKeyOf, monthOptions, monthRange, sameMonth, type MonthKey } from "../heatmap-months";
import type { DashboardMonthView, DashboardMonthly } from "../types";

/**
 * useMonthHeatmap
 *
 * O mês do gráfico "Faturamento por dia" e as observações do dono sobre os dias.
 *
 * O mês corrente (o padrão) usa o `monthly` que a dashboard já carregou: abrir a
 * tela não custa uma requisição a mais. Qualquer outro mês pede
 * `GET /Dashboard/month`, que traz o mês com a régua de dia normal medida nos três
 * meses ANTES dele — a cor de um dia de março é comparada com o que era normal até
 * fevereiro, não com o normal de hoje.
 *
 * As observações são por data e valem para qualquer mês. Texto vazio apaga.
 */
export function useMonthHeatmap(monthly?: DashboardMonthly) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [picked, setPicked] = useScreenState<MonthKey | null>("dashboard.heatmap.month", null);

  const current = useMemo<MonthKey | null>(
    () => (monthly ? { year: monthly.currentMonth.year, month: monthly.currentMonth.month } : null),
    [monthly],
  );
  const selected = picked ?? current;
  const isCurrent = !selected || !current || sameMonth(selected, current);

  const viewQuery = useQuery<DashboardMonthView>({
    queryKey: ["dashboard", "month", selected?.year, selected?.month],
    queryFn: () => getDashboardMonthView({ year: selected!.year, month: selected!.month }),
    enabled: Boolean(selected) && !isCurrent,
    // Mês fechado não muda; só as vendas de um mês passado corrigido a mão mexeriam.
    staleTime: STALE_TIME.catalogo,
  });

  const range = selected ? monthRange(selected) : undefined;
  const notesQuery = useGetDailyNotes({ startDate: range?.startDate, endDate: range?.endDate });
  const notes = useMemo(
    () => Object.fromEntries((notesQuery.data ?? []).map((note) => [note.date.slice(0, 10), note.text])),
    [notesQuery.data],
  );

  const saveMutation = useMutation({
    // Texto vazio apaga: o mesmo caminho do servidor, para a tela não ter dois.
    mutationFn: async ({ date, text }: { date: string; text: string }): Promise<void> => {
      if (text.trim()) await saveDailyNote(date, { text: text.trim() });
      else await deleteDailyNote(date);
    },
    onSuccess: async (_result, input) => {
      await queryClient.invalidateQueries({ queryKey: getGetDailyNotesQueryKey() });
      toast({ title: input.text.trim() ? "Observação salva." : "Observação removida." });
    },
    onError: (error: unknown) => {
      toast({
        title: "Erro ao salvar a observação",
        description: describeApiError(error),
        error,
        variant: "destructive",
      });
    },
  });

  const earliest = monthly?.earliestMonth ? monthKeyOf(monthly.earliestMonth) : null;
  const options = useMemo(() => (current ? monthOptions(current, earliest) : []), [current, earliest]);

  const month = isCurrent ? monthly?.currentMonth : viewQuery.data?.month;
  const previousMonth = isCurrent ? monthly?.previousMonth : viewQuery.data?.previousMonth;
  const reference = isCurrent ? monthly?.reference : viewQuery.data?.reference;

  return {
    month,
    previousMonth,
    reference,
    selected,
    options,
    isCurrent,
    /** Ainda sem o mês pedido (primeira carga ou troca de mês). */
    isLoading: !monthly || (!isCurrent && viewQuery.isLoading),
    isError: !isCurrent && viewQuery.isError,
    selectMonth: (key: MonthKey) => setPicked(current && sameMonth(key, current) ? null : key),
    notes,
    saveNote: (date: string, text: string) => saveMutation.mutateAsync({ date, text }),
    isSavingNote: saveMutation.isPending,
  };
}

export type MonthHeatmapState = ReturnType<typeof useMonthHeatmap>;
