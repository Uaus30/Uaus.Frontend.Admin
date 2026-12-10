import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Skeleton } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import {
  AXIS_PROPS,
  ChartCard,
  ChartEmptyState,
  ChartTooltip,
  GRID_PROPS,
  MAX_BAR_SIZE,
  SERIES_COLORS,
  SeriesLegend,
} from "@/features/dashboard/components/chart-primitives";
import { compactMoney, monthLabel, summarizeMonths } from "../lib/dashboard-format";
import type { DashboardMonths, InventoryDashboardMonthDto } from "../types";

const INVESTED = "Comprado";
const SOLD = "Vendido a custo";
const OPTIONS: DashboardMonths[] = [3, 6, 12];

interface InvestedVsSoldChartProps {
  months: InventoryDashboardMonthDto[] | undefined;
  selected: DashboardMonths;
  onSelect: (value: DashboardMonths) => void;
}

/**
 * Quanto entrou em compra e quanto saiu vendido, a custo, mês a mês: a pergunta
 * "estou comprando mais do que vendo?". Um eixo só, em reais — as duas séries
 * têm a mesma unidade.
 *
 * O comprado é o da Carteira (compras a caminho e recebidas, pela data da
 * compra). O vendido a custo é o do Dashboard.
 */
export function InvestedVsSoldChart({ months, selected, onSelect }: InvestedVsSoldChartProps) {
  const seletor = (
    <div className="flex gap-1" role="group" aria-label="Período">
      {OPTIONS.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onSelect(option)}
          aria-pressed={selected === option}
          className={`h-8 rounded-md px-2.5 text-xs font-medium ${
            selected === option
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground hover:text-foreground"
          }`}
        >
          {option} meses
        </button>
      ))}
    </div>
  );

  if (!months) return <Skeleton className="h-[380px] rounded-xl" />;

  const dados = months.map((month) => ({
    mes: monthLabel(month.month) + (month.isCurrentMonth ? "*" : ""),
    comprado: month.invested,
    vendido: month.costOfSales,
    faturamento: month.revenue,
  }));
  const resumo = summarizeMonths(months);
  const temDados = months.some((month) => month.invested > 0 || month.costOfSales > 0);

  return (
    <ChartCard
      title="Comprado × vendido a custo"
      description="Compras do mês e o custo do que vendeu. * mês atual, até hoje."
      action={seletor}
    >
      {temDados ? (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <p className="text-muted-foreground">
              Comprou <strong className="text-foreground">{formatCurrency(resumo.invested)}</strong>, vendeu{" "}
              <strong className="text-foreground">{formatCurrency(resumo.costOfSales)}</strong> a custo
              {resumo.difference !== 0 && (
                <>
                  {" "}
                  ({formatCurrency(Math.abs(resumo.difference))} de compra{" "}
                  {resumo.difference > 0 ? "a mais" : "a menos"} que a venda)
                </>
              )}
              .
            </p>
            <SeriesLegend
              items={[
                { name: INVESTED, color: SERIES_COLORS[0] },
                { name: SOLD, color: SERIES_COLORS[1] },
              ]}
            />
          </div>
          <div className="h-[260px] w-full" data-testid="invested-vs-sold-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dados} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={2}>
                <CartesianGrid {...GRID_PROPS} />
                <XAxis dataKey="mes" {...AXIS_PROPS} />
                <YAxis {...AXIS_PROPS} tickFormatter={compactMoney} width={56} />
                <Tooltip cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} content={<ChartTooltip />} />
                <Bar
                  dataKey="comprado"
                  name={INVESTED}
                  fill={SERIES_COLORS[0]}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={MAX_BAR_SIZE}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="vendido"
                  name={SOLD}
                  fill={SERIES_COLORS[1]}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={MAX_BAR_SIZE}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : (
        <ChartEmptyState message="Sem compra nem venda no período." />
      )}
    </ChartCard>
  );
}
