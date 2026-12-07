import { Eye, Gift, Sparkles, UserCheck, type LucideIcon } from "lucide-react";
import type { IdentifiedSalesCount } from "@/features/pdv/lib/identified-sales";

type CustomerGoalsCardProps = {
  counts: IdentifiedSalesCount;
  /** "Neste turno" com controle de caixa, "Hoje" sem. */
  periodLabel: string;
};

function Tile({ Icon, value, label }: { Icon: LucideIcon; value: string; label: string }) {
  return (
    <div className="rounded-lg bg-background/60 p-3">
      <p className="flex items-center gap-1.5 font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-300">
        <Icon aria-hidden className="h-4 w-4 shrink-0" />
        {value}
      </p>
      <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{label}</p>
    </div>
  );
}

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/**
 * O bloco verde do Desempenho (pedido do dono, 06/12/2026): os quatro números
 * que dependem do operador perguntar, anotar e entregar — primeira compra (a
 * meta de clientes novos de dezembro), cliente identificado (a meta de 30%),
 * perfil anotado na venda sem cadastro e vales de volta entregues.
 *
 * Verde porque é o que a loja quer ver crescer; o faturamento, acima, segue no
 * laranja da marca. Sem venda no período o bloco não aparece: "0 de 0" não diz
 * nada a quem acabou de abrir o caixa.
 */
export function CustomerGoalsCard({ counts, periodLabel }: CustomerGoalsCardProps) {
  if (counts.total === 0) return null;

  return (
    <section
      aria-label={`Clientes — ${periodLabel}`}
      className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-4"
    >
      <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
        Clientes · {periodLabel}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Tile
          Icon={Sparkles}
          value={String(counts.firstPurchases)}
          label={plural(counts.firstPurchases, "primeira compra na loja", "primeiras compras na loja")}
        />
        <Tile
          Icon={UserCheck}
          value={`${counts.identified} de ${counts.total}`}
          label="vendas com cliente identificado"
        />
        <Tile
          Icon={Eye}
          value={`${counts.observed} de ${counts.anonymous}`}
          label="vendas sem cadastro com perfil anotado"
        />
        <Tile
          Icon={Gift}
          value={String(counts.vouchersHandedOut)}
          label={plural(counts.vouchersHandedOut, "vale de volta entregue", "vales de volta entregues")}
        />
      </div>
    </section>
  );
}
