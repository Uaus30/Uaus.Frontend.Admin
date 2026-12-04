import { PROFIT_LEADERS_PERIOD, type ProfitLeadersPeriod } from "@workspace/api-client-react";

/** Os períodos do seletor, na ordem em que a tela os oferece. */
export const PERIOD_OPTIONS: { value: ProfitLeadersPeriod; label: string }[] = [
  { value: PROFIT_LEADERS_PERIOD.Last30Days, label: "Últimos 30 dias" },
  { value: PROFIT_LEADERS_PERIOD.Last90Days, label: "Últimos 90 dias" },
  { value: PROFIT_LEADERS_PERIOD.CurrentMonth, label: "Mês atual" },
  { value: PROFIT_LEADERS_PERIOD.PreviousMonth, label: "Mês anterior" },
  { value: PROFIT_LEADERS_PERIOD.AllTime, label: "Desde a inauguração" },
  { value: PROFIT_LEADERS_PERIOD.Custom, label: "Personalizado" },
];

/** Data curta a partir do que a API devolve, sem passar por fuso. */
export function formatDay(iso: string): string {
  const [ano, mes, dia] = iso.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano.slice(2)}`;
}

/** "23/08/26 a 21/09/26" — o intervalo que a resposta diz ter medido. */
export function describePeriod(startDate: string, endDate: string): string {
  return `${formatDay(startDate)} a ${formatDay(endDate)}`;
}
