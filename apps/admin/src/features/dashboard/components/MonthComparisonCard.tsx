import React, { useMemo } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Skeleton } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import type { DashboardMonthly } from "../types";
import { buildMonthRhythm, rhythmLabelLayout } from "../rhythm";
import { compactCurrency } from "../utils";
import {
  AXIS_PROPS,
  ChartCard,
  ChartEmptyState,
  ChartTooltip,
  GRID_PROPS,
  MUTED_COLOR,
  SERIES_COLORS,
  SURFACE_COLOR,
  SeriesLegend,
} from "./chart-primitives";

type MonthComparisonCardProps = {
  monthly?: DashboardMonthly;
  isLoading: boolean;
};

/** Id do gradiente; único na página, porque o SVG resolve `url(#id)` no documento todo. */
const GRADIENT_ID = "month-comparison-current-fill";

const PROJECTION_NAME = "Projeção no ritmo atual";

const VALUE_LABEL = {
  fill: "hsl(var(--foreground))",
  fontSize: 12,
  fontWeight: 600,
} as const;

/**
 * Dica do gráfico. No dia de hoje a projeção e o mês corrente valem o mesmo — é
 * dali que a reta sai —, e a linha repetida só faria a dica parecer dizer duas
 * coisas. Nos dias seguintes o mês corrente some (é nulo) e a projeção aparece.
 */
function RhythmTooltip(props: React.ComponentProps<typeof ChartTooltip>) {
  const hasCurrent = props.payload?.some((row) => row.dataKey === "current") ?? false;
  const payload = hasCurrent ? props.payload?.filter((row) => row.dataKey !== "projection") : props.payload;
  return <ChartTooltip {...props} payload={payload} />;
}

/**
 * MonthComparisonCard
 *
 * Mês corrente contra o anterior, pela curva acumulada dia a dia, e a projeção
 * do mês no ritmo atual.
 *
 * O acumulado é o que permite a leitura honesta: as duas linhas partem do mesmo
 * zero e a distância entre elas no dia de hoje é exatamente a diferença entre os
 * dois meses até aqui. Comparar os totais brutos faria o mês corrente parecer
 * pior todo dia que não fosse o último.
 *
 * O mês corrente é a série em destaque (área com cor); o anterior é contexto,
 * em cinza tracejado. O card não escreve percentual de propósito: os cards do
 * topo já comparam o mês pelos mesmos dias da semana, e um segundo número aqui,
 * pelo dia do mês, contradiria aquele no começo de todo mês.
 *
 * A área do mês corrente para no dia de hoje — o backend marca os dias futuros
 * com `hasHappened: false` para que ela não despenque até zero no fim do mês.
 * De hoje em diante segue a projeção, tracejada na mesma cor, até o valor de
 * `projectedRevenue` no último dia (regra em `buildMonthRhythm`). Ela termina ao
 * lado do fim da linha cinza: o mês corrente, se mantiver o ritmo, contra o
 * anterior fechado.
 */
export function MonthComparisonCard({ monthly, isLoading }: MonthComparisonCardProps) {
  const rhythm = useMemo(() => (monthly ? buildMonthRhythm(monthly) : null), [monthly]);

  if (isLoading || !monthly || !rhythm) {
    return <Skeleton className="h-[440px] rounded-xl" />;
  }

  const { points, today, projectionEnd } = rhythm;
  const labels = rhythmLabelLayout(rhythm);

  const hasData = monthly.currentMonth.revenue > 0 || monthly.previousMonth.revenue > 0;

  const projectionLegendName =
    projectionEnd && !labels.projectionOnLine
      ? `${PROJECTION_NAME}: ${formatCurrency(projectionEnd.value)}`
      : PROJECTION_NAME;
  const legend = [
    { name: monthly.currentMonth.label, color: SERIES_COLORS[0] },
    ...(projectionEnd ? [{ name: projectionLegendName, color: SERIES_COLORS[0], dashed: true }] : []),
    { name: monthly.previousMonth.label, color: MUTED_COLOR, dashed: true },
  ];

  return (
    <ChartCard
      title="Ritmo do mês"
      description="Faturamento acumulado dia a dia, contra o mês anterior, e a projeção no ritmo atual"
      action={<SeriesLegend items={legend} />}
    >
      {hasData ? (
        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={points} margin={{ top: 24, right: 16, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id={GRADIENT_ID} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={SERIES_COLORS[0]} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={SERIES_COLORS[0]} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid {...GRID_PROPS} />
              <XAxis
                dataKey="day"
                {...AXIS_PROPS}
                tickFormatter={(day: number) => `${day}`}
                minTickGap={16}
              />
              <YAxis {...AXIS_PROPS} tickFormatter={compactCurrency} width={56} />
              <Tooltip
                cursor={{ stroke: "hsl(var(--border))", strokeWidth: 1 }}
                content={<RhythmTooltip labelFormatter={(day) => `Dia ${day}`} />}
              />
              <Line
                type="monotone"
                dataKey="previous"
                name={monthly.previousMonth.label}
                stroke={MUTED_COLOR}
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: SURFACE_COLOR }}
                connectNulls={false}
              />
              <Area
                type="monotone"
                dataKey="current"
                name={monthly.currentMonth.label}
                stroke={SERIES_COLORS[0]}
                strokeWidth={2.5}
                fill={`url(#${GRADIENT_ID})`}
                dot={false}
                activeDot={{ r: 5, strokeWidth: 2, stroke: SURFACE_COLOR }}
                connectNulls={false}
              />
              {projectionEnd && (
                <Line
                  type="linear"
                  dataKey="projection"
                  name={PROJECTION_NAME}
                  stroke={SERIES_COLORS[0]}
                  strokeWidth={2}
                  strokeDasharray="3 4"
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: SURFACE_COLOR }}
                  connectNulls={false}
                />
              )}
              {projectionEnd && (
                <ReferenceDot
                  x={projectionEnd.day}
                  y={projectionEnd.value}
                  r={4}
                  fill={SURFACE_COLOR}
                  stroke={SERIES_COLORS[0]}
                  strokeWidth={2}
                  label={
                    labels.projectionOnLine
                      ? { ...VALUE_LABEL, value: formatCurrency(projectionEnd.value), position: "left" }
                      : undefined
                  }
                />
              )}
              {today && (
                <ReferenceDot
                  x={today.day}
                  y={today.value}
                  r={5}
                  fill={SERIES_COLORS[0]}
                  stroke={SURFACE_COLOR}
                  strokeWidth={2}
                  label={{
                    ...VALUE_LABEL,
                    value: formatCurrency(today.value),
                    position: labels.todayPosition,
                  }}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <ChartEmptyState message="Ainda não há vendas nos dois meses comparados." />
      )}
    </ChartCard>
  );
}
