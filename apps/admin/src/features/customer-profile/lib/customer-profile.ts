import { toDateKey } from "@workspace/core";
import type {
  CustomerProfileDayDto,
  CustomerProfileReportPeriod,
  CustomerProfileSliceDto,
} from "@workspace/api-client-react";
import type { CustomerProfilePreset, NewCustomersPoint, ProfileSliceRow } from "../types";

/**
 * As datas do atalho, no relógio da loja (`toDateKey`, nunca `toISOString`, que
 * joga o dia para trás no Brasil depois das 21h).
 */
export function periodFor(
  preset: CustomerProfilePreset,
  today: Date = new Date(),
): CustomerProfileReportPeriod {
  const day = (date: Date) => toDateKey(date);
  const y = today.getFullYear();
  const m = today.getMonth();
  switch (preset) {
    case "last-month":
      return { from: day(new Date(y, m - 1, 1)), to: day(new Date(y, m, 0)) };
    case "30-days":
      return { from: day(new Date(y, m, today.getDate() - 29)), to: day(today) };
    case "90-days":
      return { from: day(new Date(y, m, today.getDate() - 89)), to: day(today) };
    default:
      return { from: day(new Date(y, m, 1)), to: day(today) };
  }
}

/** "62%", ou "—" quando não há base: zero de zero não é 0%. */
export function percentOf(part: number, total: number): string {
  return total > 0 ? `${Math.round((part / total) * 100)}%` : "—";
}

/**
 * As fatias com rótulo, na ordem do enum, e a de código zero por último com o
 * nome que a tabela precisa: ela junta a venda sem anotação e a ficha sem o
 * dado, e é o tamanho do que falta conhecer.
 */
export function sliceRows(
  slices: CustomerProfileSliceDto[],
  labels: Record<number, string>,
  missingLabel: string,
): ProfileSliceRow[] {
  const rows = slices.map((slice) => ({
    code: slice.code,
    label: slice.code === 0 ? missingLabel : (labels[slice.code] ?? `Código ${slice.code}`),
    observed: slice.observedSales,
    registered: slice.registeredSales,
    revenue: slice.revenue,
    averageTicket: slice.averageTicket,
  }));
  return [...rows.filter((row) => row.code !== 0), ...rows.filter((row) => row.code === 0)];
}

/** Os dias em duas pilhas: o cliente novo que saiu com cadastro e o que saiu sem. */
export function newCustomersSeries(days: CustomerProfileDayDto[]): NewCustomersPoint[] {
  return days.map((day) => ({
    date: day.date,
    identified: day.newCustomersIdentified,
    anonymous: Math.max(0, day.newCustomers - day.newCustomersIdentified),
  }));
}

/** "06/12" a partir de "2026-12-06". */
export function dayLabel(iso: string): string {
  const [, month, day] = iso.split("-");
  return `${day}/${month}`;
}
