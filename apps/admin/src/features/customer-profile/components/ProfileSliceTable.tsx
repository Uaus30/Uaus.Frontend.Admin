import { formatCurrency } from "@workspace/core";
import { ChartCard, SeriesLegend } from "@/features/dashboard/components/chart-primitives";
import type { ProfileSliceRow } from "../types";
import { OBSERVED_COLOR, REGISTERED_COLOR } from "./source-colors";

/** O número com uma barra fina atrás: comparar as duas fontes de olho, sem passar o mouse. */
function CountBar({ value, max, color }: { value: number; max: number; color: string }) {
  return (
    <div className="flex items-center justify-end gap-2">
      <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted sm:block" aria-hidden>
        <span
          className="block h-full rounded-full"
          style={{ width: `${max > 0 ? (value / max) * 100 : 0}%`, backgroundColor: color }}
        />
      </span>
      <span className="w-8 text-right tabular-nums">{value.toLocaleString("pt-BR")}</span>
    </div>
  );
}

/**
 * Uma dimensão do perfil (sexo ou idade) com as duas fontes lado a lado — o que
 * o caixa anotou na venda sem cliente e o que a ficha diz na venda com cliente —
 * e o faturamento e o valor médio da compra de cada fatia, somando as duas.
 */
export function ProfileSliceTable({
  title,
  description,
  rows,
}: {
  title: string;
  description: string;
  rows: ProfileSliceRow[];
}) {
  const max = Math.max(0, ...rows.flatMap((row) => [row.observed, row.registered]));

  return (
    <ChartCard
      title={title}
      description={description}
      action={
        <SeriesLegend
          items={[
            { name: "Anotado no caixa", color: OBSERVED_COLOR },
            { name: "Cadastro", color: REGISTERED_COLOR },
          ]}
        />
      }
    >
      <table className="w-full text-sm">
        <thead className="text-xs uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="py-2 text-left font-medium">Perfil</th>
            <th className="py-2 text-right font-medium">Anotado</th>
            <th className="py-2 text-right font-medium">Cadastro</th>
            <th className="hidden py-2 text-right font-medium sm:table-cell">Faturamento</th>
            <th className="py-2 text-right font-medium">Valor médio</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.code}
              className={
                row.code === 0
                  ? "border-t border-border/50 text-muted-foreground"
                  : "border-t border-border/50"
              }
            >
              <td className="py-2">{row.label}</td>
              <td className="py-2">
                <CountBar value={row.observed} max={max} color={OBSERVED_COLOR} />
              </td>
              <td className="py-2">
                <CountBar value={row.registered} max={max} color={REGISTERED_COLOR} />
              </td>
              <td className="hidden py-2 text-right tabular-nums sm:table-cell">
                {formatCurrency(row.revenue)}
              </td>
              <td className="py-2 text-right tabular-nums">
                {row.observed + row.registered > 0 ? formatCurrency(row.averageTicket) : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ChartCard>
  );
}
