import { Link } from "wouter";
import { History, Loader2 } from "lucide-react";
import { Button, Skeleton, cn } from "@workspace/ui";
import { toDateKey } from "@workspace/core";
import type { useRecentProducts } from "../hooks/useRecentProducts";
import { lastSoldLabel } from "../recent-products";
import { ChartCard, ChartEmptyState } from "./chart-primitives";

type RecentProductsTableProps = ReturnType<typeof useRecentProducts>;

/**
 * RecentProductsTable
 *
 * O que saiu da loja por último, do mais recente para o mais antigo — o par dos
 * campeões: lá é quem rende mais, aqui é o que está girando agora. A linha mostra
 * quando foi a ÚLTIMA venda do produto e quantas unidades ele vendeu nos 30 dias
 * (não só na última venda). Produto com variações é uma linha só.
 */
export function RecentProductsTable({
  recent,
  canShowMore,
  canShowLess,
  showMore,
  showLess,
  isLoading,
  isFetching,
  isError,
}: RecentProductsTableProps) {
  if (isLoading) {
    return <Skeleton className="h-[420px] rounded-xl" />;
  }

  const now = new Date();
  const today = toDateKey(now);
  const yesterday = toDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const products = recent?.products ?? [];

  return (
    <ChartCard
      title="Últimos produtos vendidos"
      description={`Do que saiu por último para o mais antigo · quantidade somada nos últimos ${recent?.days ?? 30} dias`}
      action={<History className="h-5 w-5 text-primary" aria-hidden />}
    >
      {isError && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          Não foi possível carregar os últimos produtos vendidos.
        </p>
      )}

      {!recent ? null : products.length === 0 ? (
        <ChartEmptyState message="Nenhum produto vendido nos últimos 30 dias." />
      ) : (
        <div className={cn("-mx-1 overflow-x-auto transition-opacity", isFetching && "opacity-70")}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border/60 text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className="px-2 pb-2 font-medium">Produto</th>
                <th className="px-2 pb-2 text-right font-medium">Última venda</th>
                <th className="px-2 pb-2 text-right font-medium">Vendidos no período</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr
                  key={product.id}
                  className="border-b border-border/40 transition-colors last:border-0 hover:bg-muted/30"
                >
                  <td className="px-2 py-3">
                    {product.productGroupId ? (
                      <Link
                        href={`/produtos/${product.productGroupId}/detalhes`}
                        className="block break-words font-medium text-foreground hover:text-primary hover:underline"
                        title={product.name}
                      >
                        {product.name}
                      </Link>
                    ) : (
                      <p className="break-words font-medium text-foreground">{product.name}</p>
                    )}
                    <p className="truncate text-xs text-muted-foreground">{product.categoryName}</p>
                  </td>
                  <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums text-foreground">
                    {lastSoldLabel(product.lastSoldAt, today, yesterday)}
                  </td>
                  <td className="px-2 py-3 text-right font-semibold tabular-nums">{product.quantitySold}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(canShowMore || canShowLess) && (
        <div className="flex items-center justify-center gap-2">
          {canShowMore && (
            <Button variant="outline" size="sm" onClick={showMore} disabled={isFetching}>
              {isFetching && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Ver mais
            </Button>
          )}
          {canShowLess && (
            <Button variant="ghost" size="sm" onClick={showLess} className="text-muted-foreground">
              Ver só os 10 últimos
            </Button>
          )}
        </div>
      )}
    </ChartCard>
  );
}
