/**
 * Observações do dono sobre os dias da loja — o "no dia 8 fomos a Maringá repor
 * estoque" do gráfico Faturamento por dia da dashboard.
 *
 * Contrato do backend em `Uaus.Backend.Api/Uaus.Api/Controllers/DailyNotesController.cs`.
 * O PDV não usa estes hooks: ele recebe as notas do mês dentro do resumo de
 * desempenho (`StorePerformanceDto.monthDays`).
 */

import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { apiDelete, apiGetOrThrow, apiPut, ApiError } from "../client";
import type { DailyNoteDto, QueryKey, SaveDailyNotePayload } from "../models";

/** Prefixo de cache das observações por dia. Invalide-o depois de gravar ou apagar uma. */
export const getGetDailyNotesQueryKey = (): QueryKey => ["DailyNotes"];

type QueryOpts<T> = {
  query?: Omit<UseQueryOptions<T, ApiError, T, QueryKey>, "queryKey" | "queryFn">;
};

/**
 * As observações entre duas datas (`yyyy-MM-dd`), inclusive, em ordem de data.
 * Sem as duas datas a consulta fica desligada.
 */
export function useGetDailyNotes(
  range: { startDate?: string; endDate?: string },
  options?: QueryOpts<DailyNoteDto[]>,
) {
  const { startDate, endDate } = range;

  return useQuery<DailyNoteDto[], ApiError, DailyNoteDto[], QueryKey>({
    queryKey: [...getGetDailyNotesQueryKey(), { startDate, endDate }],
    queryFn: () => apiGetOrThrow<DailyNoteDto[]>("/DailyNotes", { startDate, endDate }),
    enabled: Boolean(startDate && endDate),
    ...options?.query,
  });
}

// ---------------------------------------------------------------------------
// Mutações — funções puras; o `useMutation` fica no hook da feature.
// ---------------------------------------------------------------------------

/**
 * Cria ou substitui a nota do dia. Texto vazio apaga: o servidor responde 204 e
 * a função devolve `null`.
 *
 * @param date Dia do calendário (`yyyy-MM-dd`) — use `toDateKey`, nunca `toISOString()`.
 */
export async function saveDailyNote(date: string, data: SaveDailyNotePayload): Promise<DailyNoteDto | null> {
  const response = await apiPut<DailyNoteDto>(`/DailyNotes/${date}`, data);
  return response.data;
}

/** Apaga a nota do dia. Sem nota nenhuma não é erro. */
export async function deleteDailyNote(date: string): Promise<void> {
  await apiDelete<null>(`/DailyNotes/${date}`);
}
