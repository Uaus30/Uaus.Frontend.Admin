import { CheckCircle2, ClipboardCheck } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@workspace/ui";
import { daysSinceApiDate, formatApiDayMonth, formatDaysAgo } from "@workspace/core";
import { useGetStockCountGroup } from "@workspace/api-client-react";
import { stockCountPathname } from "@/features/stock-count/stock-count-route";

interface ProductStockCountBannerProps {
  /** O grupo em edição. Ausente no cadastro novo, que ainda não tem o que contar. */
  productGroupId: number | null | undefined;
}

/**
 * A tarja da conferência contínua na tela do produto (10/12/2026): quando ele
 * foi contado e o atalho para contá-lo agora, no cartão da conferência.
 *
 * Substitui a tarja da conferência por rodadas. Verde é "em dia" (todas as
 * variações com saldo contadas nos últimos 90 dias); âmbar é "precisa contar".
 * Produto sem saldo e nunca contado não tem o que contar — a tarja não aparece.
 */
export function ProductStockCountBanner({ productGroupId }: ProductStockCountBannerProps) {
  const { data: group } = useGetStockCountGroup(productGroupId);
  if (!group || group.productGroupId !== productGroupId) return null;

  const temSaldo = group.variations.some((variation) => variation.stock > 0);
  if (!temSaldo && !group.lastCountedAt) return null;

  const emDia = group.upToDate;
  const quando = group.lastCountedAt
    ? `Contado em ${formatApiDayMonth(group.lastCountedAt)} (${formatDaysAgo(daysSinceApiDate(group.lastCountedAt))})`
    : "Nunca contado";

  return (
    <div
      data-testid="product-stock-count-banner"
      className={`flex flex-col gap-2 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
        emDia ? "border-emerald-500/40 bg-emerald-500/10" : "border-amber-500/40 bg-amber-500/10"
      }`}
    >
      <p
        className={`flex items-center gap-2 text-sm font-medium ${
          emDia ? "text-emerald-700 dark:text-emerald-300" : "text-amber-800 dark:text-amber-300"
        }`}
      >
        {emDia ? (
          <CheckCircle2 className="h-4 w-4 shrink-0" />
        ) : (
          <ClipboardCheck className="h-4 w-4 shrink-0" />
        )}
        <span>
          {quando}
          {emDia && group.upToDateUntil ? ` · em dia até ${formatApiDayMonth(group.upToDateUntil)}` : ""}
          {!emDia && group.lastCountedAt ? " · passou dos 90 dias" : ""}
        </span>
      </p>
      <Button
        asChild
        size="sm"
        variant={emDia ? "outline" : "default"}
        className="shrink-0 gap-1.5 self-start sm:self-auto"
      >
        <Link href={stockCountPathname(group.productGroupId)}>
          <ClipboardCheck className="h-3.5 w-3.5" /> Contar agora
        </Link>
      </Button>
    </div>
  );
}
