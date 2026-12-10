import { ArrowRight, ClipboardCheck, ImageIcon } from "lucide-react";
import { Link } from "wouter";
import { Button, Skeleton } from "@workspace/ui";
import { formatApiDayMonth, formatCurrency } from "@workspace/core";
import { buildPublicImageUrl } from "@workspace/api-client-react";
import { ChartCard } from "@/features/dashboard/components/chart-primitives";
import { productDetailPathname } from "@/features/products/product-detail-route";
import { STOCK_COUNT_PATH } from "@/features/stock-count/stock-count-route";
import { adminNewTabProps } from "@/lib/installed-app";
import { formatPercent1, monthLabel } from "../lib/dashboard-format";
import type { InventoryDashboardStalledDto, StockCountSummaryDto } from "../types";

/**
 * O estoque parado: sem venda há 90 dias e na loja há mais de 90. A lista traz
 * os de maior custo — é onde uma promoção ou um banner devolve mais dinheiro.
 */
export function StalledStock({ stalled }: { stalled: InventoryDashboardStalledDto | undefined }) {
  if (!stalled) return <Skeleton className="h-[360px] rounded-xl" />;

  return (
    <ChartCard title="Parado há 90 dias" description="Sem venda nos últimos 90 dias, e na loja há mais de 90">
      <p className="text-sm text-muted-foreground" data-testid="stalled-summary">
        <strong className="text-foreground">{stalled.groups.toLocaleString("pt-BR")}</strong>{" "}
        {stalled.groups === 1 ? "produto" : "produtos"} ·{" "}
        <strong className="text-foreground">{formatCurrency(stalled.stockCost)}</strong> a custo (
        {formatPercent1(stalled.sharePercent)} do estoque)
      </p>
      {stalled.items.length > 0 && (
        <ul className="divide-y divide-border/60">
          {stalled.items.map((item) => (
            <li key={item.productGroupId}>
              <a
                href={productDetailPathname(item.productGroupId)}
                {...adminNewTabProps()}
                className="flex items-center gap-3 py-2 hover:bg-muted/40"
              >
                {item.imageUrl ? (
                  <img
                    src={buildPublicImageUrl(item.imageUrl)}
                    alt=""
                    className="h-9 w-9 shrink-0 rounded-md border border-border/50 bg-white object-contain"
                  />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border/50 bg-muted/40">
                    <ImageIcon className="h-4 w-4 text-muted-foreground/50" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{item.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {item.stock.toLocaleString("pt-BR")} un. ·{" "}
                    {item.lastSaleAt
                      ? `última venda em ${formatApiDayMonth(item.lastSaleAt)}`
                      : "nunca vendeu"}
                  </span>
                </span>
                <span className="shrink-0 text-sm tabular-nums">{formatCurrency(item.stockCost)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

/**
 * Quanto do estoque está contado — a confiança nos números acima. Estoque que
 * ninguém conta há meses é número de sistema, não de prateleira.
 */
export function StockCountHealth({ summary }: { summary: StockCountSummaryDto | undefined }) {
  if (!summary) return <Skeleton className="h-[360px] rounded-xl" />;

  const ultimoMes = summary.months.at(-1);
  const cobertura = Math.max(0, Math.min(100, summary.coveragePercent));
  // Frase própria: a falta e a sobra do mês somam todo ajuste de inventário (as
  // mesmas datas do financeiro), não só as contagens da frase de cima — juntas,
  // "1 contagem, 100% bateram · sobra de R$ 16" parecia contradição.
  const acertos = [
    ultimoMes && ultimoMes.shortageCost > 0 && `falta de ${formatCurrency(ultimoMes.shortageCost)}`,
    ultimoMes && ultimoMes.surplusCost > 0 && `sobra de ${formatCurrency(ultimoMes.surplusCost)}`,
  ].filter((parte): parte is string => typeof parte === "string");

  return (
    <ChartCard
      title="Conferência do estoque"
      description="Contado nos últimos 90 dias, a custo"
      action={
        <Button asChild size="sm" variant="outline" className="gap-1.5">
          <Link href={STOCK_COUNT_PATH}>
            <ClipboardCheck className="h-3.5 w-3.5" /> Conferir <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      }
    >
      <div data-testid="stock-count-health">
        <p className="text-3xl font-bold tabular-nums">{formatPercent1(summary.coveragePercent)}</p>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="Estoque em dia na conferência"
          aria-valuenow={cobertura}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-emerald-500" style={{ width: `${cobertura}%` }} />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {formatCurrency(summary.upToDateStockCost)} de {formatCurrency(summary.stockCost)} ·{" "}
          {summary.upToDateGroups.toLocaleString("pt-BR")} produtos em dia,{" "}
          {summary.pendingGroups.toLocaleString("pt-BR")} esperando
        </p>
        {ultimoMes && ultimoMes.countedSkus > 0 && (
          <p className="mt-3 text-sm">
            Em {monthLabel(ultimoMes.month)}: {ultimoMes.countedSkus.toLocaleString("pt-BR")}{" "}
            {ultimoMes.countedSkus === 1 ? "contagem" : "contagens"}
            {ultimoMes.accuracyPercent !== undefined && (
              <>, {formatPercent1(ultimoMes.accuracyPercent)} bateram</>
            )}
            .
          </p>
        )}
        {ultimoMes && acertos.length > 0 && (
          <p className="mt-1 text-sm text-muted-foreground">Acertos do mês: {acertos.join(" e ")}.</p>
        )}
      </div>
    </ChartCard>
  );
}
