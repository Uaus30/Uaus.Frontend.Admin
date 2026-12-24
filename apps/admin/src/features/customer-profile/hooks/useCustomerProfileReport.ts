import { useGetCustomerProfileReport } from "@workspace/api-client-react";
import { useScreenState } from "@/hooks/use-screen-state";
import { periodFor } from "../lib/customer-profile";
import type { CustomerProfilePreset } from "../types";

/**
 * Relatórios › Perfil dos clientes (06/12/2026): o período escolhido e o
 * relatório dele. Começa no mês corrente — é o mês da meta de clientes novos.
 *
 * Não tenta de novo uma recusa do servidor: o admin pode ir ao ar antes da API
 * (o deploy do front e o do back não são atômicos), e um 404 repetido só
 * atrasaria a mensagem de "tente de novo".
 */
export function useCustomerProfileReport() {
  const [preset, setPreset] = useScreenState<CustomerProfilePreset>("customer-profile.preset", "this-month");
  const period = periodFor(preset);
  const report = useGetCustomerProfileReport(period, { query: { retry: false } });

  return {
    preset,
    setPreset,
    period,
    report: report.data,
    isLoading: report.isLoading,
    isError: report.isError,
    retry: () => void report.refetch(),
  };
}
