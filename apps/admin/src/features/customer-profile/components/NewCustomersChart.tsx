import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CustomerProfileDayDto } from "@workspace/api-client-react";
import {
  AXIS_PROPS,
  ChartCard,
  ChartEmptyState,
  ChartTooltip,
  GRID_PROPS,
  MAX_BAR_SIZE,
  SURFACE_COLOR,
  SeriesLegend,
} from "@/features/dashboard/components/chart-primitives";
import { dayLabel, newCustomersSeries } from "../lib/customer-profile";
import { OBSERVED_COLOR, REGISTERED_COLOR } from "./source-colors";

const count = (value: number) => value.toLocaleString("pt-BR");

/**
 * Clientes novos por dia (a meta de dezembro), em duas pilhas: quem saiu com
 * cadastro e quem comprou pela primeira vez sem se identificar.
 */
export function NewCustomersChart({ days }: { days: CustomerProfileDayDto[] }) {
  const series = newCustomersSeries(days);
  const hasData = series.some((day) => day.identified + day.anonymous > 0);

  return (
    <ChartCard
      title="Clientes novos por dia"
      description="Vendas marcadas como primeira compra na loja"
      action={
        <SeriesLegend
          items={[
            { name: "Com cadastro", color: REGISTERED_COLOR },
            { name: "Sem cadastro", color: OBSERVED_COLOR },
          ]}
        />
      }
    >
      {hasData ? (
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={series} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid {...GRID_PROPS} />
              <XAxis dataKey="date" {...AXIS_PROPS} tickFormatter={dayLabel} minTickGap={16} />
              <YAxis {...AXIS_PROPS} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: "hsl(var(--muted) / 0.4)" }}
                content={<ChartTooltip labelFormatter={dayLabel} valueFormatter={count} />}
              />
              <Bar
                dataKey="identified"
                name="Com cadastro"
                stackId="new"
                fill={REGISTERED_COLOR}
                stroke={SURFACE_COLOR}
                strokeWidth={1}
                maxBarSize={MAX_BAR_SIZE}
              />
              <Bar
                dataKey="anonymous"
                name="Sem cadastro"
                stackId="new"
                fill={OBSERVED_COLOR}
                stroke={SURFACE_COLOR}
                strokeWidth={1}
                radius={[4, 4, 0, 0]}
                maxBarSize={MAX_BAR_SIZE}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <ChartEmptyState message="Nenhuma primeira compra marcada no período. A pergunta aparece no pagamento do PDV." />
      )}
    </ChartCard>
  );
}
