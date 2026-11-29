import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle, Skeleton } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import { salesSplit } from "../lib/wallet-view";
import type { PurchaseBudgetDto } from "../types";

interface SalesSplitDonutProps {
  budget?: PurchaseBudgetDto;
  isLoading: boolean;
}

/** "60%" — sem casa decimal: a rosca é para ver a proporção, o valor está ao lado. */
function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

/**
 * SalesSplitDonut
 *
 * Para onde foi cada real vendido no mês (pedido do dono, 29/11/2026: "um
 * gráfico de pizza onde mostra o custo dos produtos vendidos, o restante entra
 * como lucro bruto"). A conta é `salesSplit`; a rosca gira ao entrar (a
 * animação do Recharts), e a legenda ao lado diz o valor e a fatia de cada
 * parte — a cor sozinha não informa quem não a distingue.
 */
export function SalesSplitDonut({ budget, isLoading }: SalesSplitDonutProps) {
  if (isLoading) return <Skeleton className="h-72 rounded-2xl" />;
  if (!budget) return null;

  const slices = salesSplit(budget);

  return (
    <Card className="rounded-2xl border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Para onde foi o que se vendeu</CardTitle>
        <p className="text-sm text-muted-foreground">{formatCurrency(budget.revenue)} em vendas no mês.</p>
      </CardHeader>
      <CardContent>
        {slices.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma venda no mês ainda.</p>
        ) : (
          <div className="flex flex-col items-center gap-4 sm:flex-row" data-testid="sales-split">
            <div className="h-48 w-48 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={slices}
                    dataKey="value"
                    nameKey="label"
                    innerRadius="58%"
                    outerRadius="95%"
                    paddingAngle={2}
                    stroke="none"
                    animationDuration={900}
                  >
                    {slices.map((slice) => (
                      <Cell key={slice.key} fill={slice.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => formatCurrency(value)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="w-full space-y-2 text-sm">
              {slices.map((slice) => (
                <li key={slice.key} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate">{slice.label}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    <span className="font-semibold">{formatCurrency(slice.value)}</span>
                    <span className="ml-2 text-muted-foreground">{percent(slice.share)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
