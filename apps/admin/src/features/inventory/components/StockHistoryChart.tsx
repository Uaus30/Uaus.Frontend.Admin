import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Skeleton } from "@workspace/ui";
import { formatApiDayMonth, formatCurrency } from "@workspace/core";
import {
  AXIS_PROPS,
  ChartCard,
  ChartEmptyState,
  ChartTooltip,
  GRID_PROPS,
  SERIES_COLORS,
  SURFACE_COLOR,
} from "@/features/dashboard/components/chart-primitives";
import { compactMoney } from "../lib/dashboard-format";
import type { InventoryDashboardStockPointDto } from "../types";

/** Id do gradiente; único na página, porque o SVG resolve `url(#id)` no documento todo. */
const GRADIENT_ID = "inventory-stock-history-fill";

/**
 * O estoque a custo, dia a dia. A série é a da apuração das 19h, que grava o
 * estoque do dia desde 13/09/2026 — dia sem apuração (servidor fora do ar na
 * hora) fica sem ponto, e a linha liga os vizinhos.
 *
 * Eixo a partir de zero: começar no mínimo faria R$ 500 de variação num estoque
 * de R$ 37 mil parecer um tombo.
 */
export function StockHistoryChart({ points }: { points: InventoryDashboardStockPointDto[] | undefined }) {
  if (!points) return <Skeleton className="h-[380px] rounded-xl" />;

  const dados = points.map((point) => ({
    dia: formatApiDayMonth(point.date),
    custo: point.stockCost,
    unidades: point.stockUnits,
  }));
  const ultimo = points.at(-1);

  return (
    <ChartCard
      title="Estoque a custo, dia a dia"
      description="Apuração das 19h. A série começa em 13/09/2026."
      action={
        ultimo && (
          <p className="text-right text-xs text-muted-foreground">
            em {formatApiDayMonth(ultimo.date)}
            <br />
            <strong className="text-sm text-foreground">{formatCurrency(ultimo.stockCost)}</strong>
          </p>
        )
      }
    >
      {points.length >= 2 ? (
        <div className="h-[260px] w-full" data-testid="stock-history-chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dados} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id={GRADIENT_ID} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={SERIES_COLORS[0]} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={SERIES_COLORS[0]} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid {...GRID_PROPS} />
              <XAxis dataKey="dia" {...AXIS_PROPS} minTickGap={24} />
              <YAxis {...AXIS_PROPS} tickFormatter={compactMoney} width={56} domain={[0, "auto"]} />
              <Tooltip
                cursor={{ stroke: "hsl(var(--border))", strokeWidth: 1 }}
                content={<ChartTooltip labelFormatter={(dia) => `Dia ${dia}`} />}
              />
              <Area
                type="monotone"
                dataKey="custo"
                name="Estoque a custo"
                stroke={SERIES_COLORS[0]}
                strokeWidth={2}
                fill={`url(#${GRADIENT_ID})`}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: SURFACE_COLOR }}
                connectNulls
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <ChartEmptyState message="A série aparece a partir da segunda apuração do período." />
      )}
    </ChartCard>
  );
}
