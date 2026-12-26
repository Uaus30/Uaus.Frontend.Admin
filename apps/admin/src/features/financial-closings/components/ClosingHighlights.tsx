import type { ReactNode } from "react";
import { HandCoins, PiggyBank, Store, type LucideIcon } from "lucide-react";
import { cn } from "@workspace/ui";
import { formatCurrency, formatPercentage } from "@workspace/core";
import { nextMonthName } from "../closing-statement";
import type { ClosingNumbers } from "../types";

interface ClosingHighlightsProps {
  closing: ClosingNumbers;
}

/**
 * ClosingHighlights
 *
 * O fechamento em três respostas, na ordem em que os sócios perguntam: quanto a
 * loja lucrou, quanto cada um recebe e quanto fica na loja para o mês seguinte.
 * Os blocos de baixo são a conta que leva a cada número.
 *
 * O lucro vai inteiro para os sócios, na proporção configurada. No prejuízo
 * ninguém recebe nem devolve: ele sai do que fica na loja.
 */
export function ClosingHighlights({ closing }: ClosingHighlightsProps) {
  const loss = closing.netProfit < 0;
  const kept = closing.closingBalance;
  const nextMonth = nextMonthName(closing.periodEnd);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" data-testid="closing-highlights">
      <Highlight
        icon={PiggyBank}
        title={loss ? "Prejuízo do mês" : "Lucro do mês"}
        value={formatCurrency(closing.netProfit)}
        className="border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30"
        negative={loss}
      >
        Já descontados o custo das vendas e os custos do mês.
      </Highlight>

      <Highlight
        icon={HandCoins}
        title="Vai para os sócios"
        value={formatCurrency(closing.withdrawalsTotal)}
        className="border-violet-200 bg-violet-50/60 dark:border-violet-900 dark:bg-violet-950/30"
      >
        {closing.shares.length === 0 ? (
          "Configure a distribuição dos sócios para fechar."
        ) : loss ? (
          "Sem lucro, não há o que distribuir."
        ) : (
          <ul className="space-y-0.5">
            {closing.shares.map((share) => (
              <li key={share.partnerId} className="flex justify-between gap-2">
                <span className="min-w-0 truncate">
                  {share.partnerName} ({formatPercentage(share.percentage)})
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">
                  {formatCurrency(share.withdrawnAmount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Highlight>

      <Highlight
        icon={Store}
        title="Fica na loja"
        value={kept == null ? "—" : formatCurrency(kept)}
        className="border-sky-200 bg-sky-50/60 dark:border-sky-900 dark:bg-sky-950/30"
        negative={kept != null && kept < 0}
      >
        {kept == null
          ? "Depende do fechamento do mês anterior."
          : `É o Capital de Giro que abre ${nextMonth}, para recomprar estoque.`}
      </Highlight>
    </div>
  );
}

interface HighlightProps {
  icon: LucideIcon;
  title: string;
  value: string;
  className: string;
  negative?: boolean;
  children: ReactNode;
}

function Highlight({ icon: Icon, title, value, className, negative, children }: HighlightProps) {
  return (
    <section className={cn("space-y-1.5 rounded-xl border p-3 shadow-sm", className)}>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icon className="h-4 w-4 shrink-0" aria-hidden />
        {title}
      </h3>
      <p className={cn("font-display text-2xl font-bold tabular-nums", negative && "text-destructive")}>
        {value}
      </p>
      <div className="text-xs text-muted-foreground">{children}</div>
    </section>
  );
}
