import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, PiggyBank, Receipt, ShoppingBag } from "lucide-react";
import { Card, CardContent, Skeleton, cn } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import { useCountUp } from "@/hooks/use-count-up";
import { costsCoverage } from "../lib/wallet-view";
import type { PurchaseBudgetDto } from "../types";

interface WalletCardsProps {
  budget?: PurchaseBudgetDto;
  isLoading: boolean;
}

/**
 * WalletCards
 *
 * As três contas da carteira (pedido do dono, 29/11/2026: "visualização bastante
 * intuitiva, colorida e animada"): Capital de Giro (azul, o que pode ir para
 * compras), Custos do mês (âmbar, com a barra do quanto o lucro já cobriu) e
 * Lucro disponível (verde, zero enquanto não cobre recompras e custos). Os
 * números contam até o valor e os cartões entram em cascata; com "reduzir
 * movimento" no aparelho, tudo aparece parado.
 *
 * Os números vêm prontos do servidor (`WalletRules`): a tela não soma nada.
 */
export function WalletCards({ budget, isLoading }: WalletCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="h-56 rounded-2xl" />
        ))}
      </div>
    );
  }
  if (!budget) return null;

  const passouDaCota = budget.workingCapital < 0;
  const cobertura = costsCoverage(budget);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3" data-testid="wallet-cards">
      <WalletCard
        index={0}
        tone="sky"
        icon={<ShoppingBag className="h-5 w-5" />}
        title="Capital de Giro"
        subtitle="Para recomprar estoque"
        value={budget.workingCapital}
        alert={
          passouDaCota
            ? `As compras passaram ${formatCurrency(budget.overPurchase)} da cota: esse valor saiu do lucro.`
            : null
        }
        lines={[
          { label: "Abriu o mês", value: budget.openingWorkingCapital },
          { label: "Custo das vendas", value: budget.costOfSales },
          { label: "Aportes", value: budget.contributionsToWorkingCapital },
          { label: "Reinvestido", value: budget.reinvestments },
          { label: "Compras pagas", value: -budget.purchasesPaid },
        ]}
      />

      <WalletCard
        index={1}
        tone="amber"
        icon={<Receipt className="h-5 w-5" />}
        title="Custos do mês"
        subtitle={
          budget.costsUncovered > 0
            ? `Faltam ${formatCurrency(budget.costsUncovered)} para cobrir`
            : "Todos cobertos pelo lucro"
        }
        value={budget.costs}
        progress={cobertura}
        lines={[
          { label: "Fixos (o mês inteiro)", value: budget.fixedCosts },
          { label: "Lançados no mês", value: budget.expenses },
          { label: "Taxas de cartão", value: budget.cardFees },
        ]}
      />

      <WalletCard
        index={2}
        tone="emerald"
        icon={<PiggyBank className="h-5 w-5" />}
        title="Lucro disponível"
        subtitle={
          budget.availableProfit > 0 ? "Pode ser retirado ou reinvestido" : "Ainda paga recompras e custos"
        }
        value={budget.availableProfit}
        lines={[
          { label: "Lucro bruto das vendas", value: budget.grossProfit },
          { label: "Lucro que ficou de antes", value: budget.openingRetainedProfit },
          { label: "Aportes nos custos", value: budget.contributionsToCosts },
          { label: "Custos do mês", value: -budget.costs },
          { label: "Compras acima da cota", value: -budget.overPurchase },
          { label: "Reinvestido", value: -budget.reinvestments },
          { label: "Ajuste de caixa (conferência)", value: budget.cashAdjustments },
        ]}
      />
    </div>
  );
}

type Tone = "sky" | "amber" | "emerald";

/** As cores de cada conta, em claro e escuro, com o texto sempre legível. */
const TONES: Record<Tone, { card: string; icon: string; value: string; bar: string }> = {
  sky: {
    card: "border-sky-200 bg-gradient-to-br from-sky-50 to-white dark:border-sky-900 dark:from-sky-950/50 dark:to-card",
    icon: "bg-sky-600 text-white",
    value: "text-sky-800 dark:text-sky-200",
    bar: "bg-sky-500",
  },
  amber: {
    card: "border-amber-200 bg-gradient-to-br from-amber-50 to-white dark:border-amber-900 dark:from-amber-950/40 dark:to-card",
    icon: "bg-amber-500 text-white",
    value: "text-amber-800 dark:text-amber-200",
    bar: "bg-amber-500",
  },
  emerald: {
    card: "border-emerald-200 bg-gradient-to-br from-emerald-50 to-white dark:border-emerald-900 dark:from-emerald-950/40 dark:to-card",
    icon: "bg-emerald-600 text-white",
    value: "text-emerald-800 dark:text-emerald-200",
    bar: "bg-emerald-500",
  },
};

interface WalletCardProps {
  index: number;
  tone: Tone;
  icon: ReactNode;
  title: string;
  subtitle: string;
  value: number;
  lines: Array<{ label: string; value: number }>;
  /** Barra de 0 a 1 (custos cobertos). */
  progress?: number;
  /** Aviso em vermelho (compras acima da cota). */
  alert?: string | null;
}

function WalletCard({ index, tone, icon, title, subtitle, value, lines, progress, alert }: WalletCardProps) {
  const reduce = useReducedMotion();
  const shown = useCountUp(value);
  const look = TONES[tone];
  const negativo = value < 0;

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: reduce ? 0 : index * 0.12 }}
    >
      <Card className={cn("h-full rounded-2xl border shadow-sm", look.card)}>
        <CardContent className="space-y-3 p-5">
          <div className="flex items-center gap-3">
            <span
              className={cn("flex h-10 w-10 items-center justify-center rounded-xl shadow-sm", look.icon)}
            >
              {icon}
            </span>
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-foreground">{title}</p>
              <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
            </div>
          </div>

          <p
            className={cn(
              "font-display text-3xl font-black tabular-nums",
              negativo ? "text-destructive" : look.value,
            )}
            aria-label={`${title}: ${formatCurrency(value)}`}
          >
            {formatCurrency(shown)}
          </p>

          {progress !== undefined && (
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label="Custos cobertos"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
            >
              <motion.div
                className={cn("h-full rounded-full", look.bar)}
                initial={reduce ? false : { width: 0 }}
                animate={{ width: `${Math.round(progress * 100)}%` }}
                transition={{ duration: 0.9, ease: "easeOut", delay: reduce ? 0 : 0.2 }}
              />
            </div>
          )}

          {alert && (
            <p className="flex items-start gap-1.5 rounded-lg bg-destructive/10 px-2.5 py-2 text-xs font-medium text-destructive">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {alert}
            </p>
          )}

          <dl className="space-y-1 text-sm">
            {lines
              .filter((line) => line.value !== 0)
              .map((line) => (
                <div key={line.label} className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">{line.label}</dt>
                  <dd className="tabular-nums text-foreground">
                    {line.value < 0 ? "− " : ""}
                    {formatCurrency(Math.abs(line.value))}
                  </dd>
                </div>
              ))}
          </dl>
        </CardContent>
      </Card>
    </motion.div>
  );
}
