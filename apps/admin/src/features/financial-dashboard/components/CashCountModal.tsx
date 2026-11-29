import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, Calculator, CheckCircle2, TrendingDown, TrendingUp } from "lucide-react";
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Skeleton,
  Textarea,
  cn,
} from "@workspace/ui";
import { describeApiError, formatCurrency } from "@workspace/core";
import { useCountUp } from "@/hooks/use-count-up";
import type { CashCountState } from "../hooks/useCashCount";
import type { CashCountPreview } from "../lib/cash-count";

interface CashCountModalProps {
  state: CashCountState;
}

const MONEY_FIELDS = [
  { key: "drawer", id: "cash-count-drawer", label: "Gaveta (com o troco)" },
  { key: "bank", id: "cash-count-bank", label: "Banco" },
  { key: "cardReceivable", id: "cash-count-card", label: "A receber da maquininha" },
] as const;

/**
 * CashCountModal
 *
 * Conferir caixa (29/11/2026): o dono digita o que contou — gaveta com o troco,
 * banco e o que a maquininha ainda vai depositar —, marca os custos fixos que já
 * pagou e vê na hora se sobrou, bateu ou faltou. Qualquer falta pede o
 * motivo (pedido do dono). Sem o fechamento do mês anterior, a modal só explica
 * por que ainda não dá para conferir.
 */
export function CashCountModal({ state }: CashCountModalProps) {
  const { expected, form, preview } = state;

  return (
    <Dialog open={state.open} onOpenChange={(open) => !open && state.close()}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Conferir caixa</DialogTitle>
          <DialogDescription>
            Conte o dinheiro da loja agora e compare com o que o sistema espera. Antes, lance as compras, os
            custos e os aportes que já aconteceram — senão eles aparecem como diferença.
          </DialogDescription>
        </DialogHeader>

        {state.isLoadingExpected ? (
          <div className="space-y-3 pt-2">
            <Skeleton className="h-16" />
            <Skeleton className="h-24" />
          </div>
        ) : state.expectedError ? (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {describeApiError(state.expectedError)}
          </p>
        ) : expected && !expected.canCount ? (
          <div className="space-y-4 pt-2">
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {expected.blockedReason}
            </p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={state.close}>
                Fechar
              </Button>
            </DialogFooter>
          </div>
        ) : expected && preview ? (
          <form onSubmit={state.submit} className="space-y-5 pt-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {MONEY_FIELDS.map((field) => (
                <div key={field.key} className="space-y-2">
                  <Label htmlFor={field.id}>{field.label}</Label>
                  <Input
                    id={field.id}
                    type="number"
                    step="0.01"
                    min={0}
                    inputMode="decimal"
                    placeholder="0,00"
                    value={form[field.key]}
                    onChange={(event) => state.setForm({ ...form, [field.key]: event.target.value })}
                  />
                </div>
              ))}
            </div>

            {expected.fixedCosts.length > 0 && (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Custos fixos do mês já pagos</legend>
                <p className="text-xs text-muted-foreground">
                  O que ainda não foi pago continua no caixa e entra no previsto.
                </p>
                <ul className="divide-y divide-border/60 rounded-lg border border-border/60 text-sm">
                  {expected.fixedCosts.map((item) => {
                    const id = `cash-count-fixed-${item.fixedCostId}`;
                    return (
                      <li
                        key={item.fixedCostId}
                        className="flex items-center justify-between gap-3 px-3 py-2"
                      >
                        <span className="flex items-center gap-2">
                          <Checkbox
                            id={id}
                            checked={form.paidFixedCostIds.includes(item.fixedCostId)}
                            onCheckedChange={(checked) =>
                              state.toggleFixedCost(item.fixedCostId, checked === true)
                            }
                          />
                          <Label htmlFor={id} className="cursor-pointer font-normal">
                            {item.name}
                          </Label>
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {formatCurrency(item.amount)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            )}

            <CountResult preview={preview} />

            <details className="rounded-lg border border-border/60 px-3 py-2 text-sm">
              <summary className="cursor-pointer text-muted-foreground">
                Como o previsto foi calculado
              </summary>
              <dl className="mt-2 space-y-1">
                <Line label="Saldo que abriu o mês" value={expected.openingBalance} />
                <Line label="Vendas até agora" value={expected.revenue} />
                <Line label="Aportes" value={expected.contributions} />
                <Line label="Compras pagas" value={-expected.purchasesPaid} />
                <Line label="Custos lançados e taxas de cartão" value={-expected.variableCosts} />
                <Line label="Ajustes das conferências anteriores" value={expected.previousAdjustments} />
                <Line label="Custos fixos já pagos" value={-preview.fixedCostsPaid} />
                <Line label="Previsto agora" value={preview.expected} strong />
              </dl>
            </details>

            <div className="space-y-2">
              <Label htmlFor="cash-count-notes">
                Motivo da diferença{preview.needsReason && <span className="text-red-500"> *</span>}
              </Label>
              <Textarea
                id="cash-count-notes"
                rows={2}
                maxLength={300}
                placeholder="Ex.: troco dado a mais, compra paga e não lançada, sangria"
                value={form.notes}
                onChange={(event) => state.setForm({ ...form, notes: event.target.value })}
                aria-invalid={preview.needsReason && !form.notes.trim()}
              />
              {preview.needsReason && (
                <p className="text-xs text-destructive">Faltou dinheiro: diga o que pode ter acontecido.</p>
              )}
            </div>

            <DialogFooter className="pt-1">
              <Button type="button" variant="outline" onClick={state.close} disabled={state.isSaving}>
                Cancelar
              </Button>
              <Button type="submit" disabled={state.isSaving}>
                {state.isSaving ? "Registrando..." : "Registrar conferência"}
              </Button>
            </DialogFooter>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function Line({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  if (value === 0 && !strong) return null;
  return (
    <div className={cn("flex items-center justify-between gap-3", strong && "border-t pt-1 font-semibold")}>
      <dt className={strong ? "text-foreground" : "text-muted-foreground"}>{label}</dt>
      <dd className="tabular-nums">
        {value < 0 ? "− " : ""}
        {formatCurrency(Math.abs(value))}
      </dd>
    </div>
  );
}

const OUTCOMES = {
  pending: {
    icon: Calculator,
    look: "border-border bg-muted/40 text-muted-foreground",
    title: () => "Digite o que contou",
    hint: "A diferença para o previsto aparece aqui enquanto você digita.",
  },
  surplus: {
    icon: TrendingUp,
    look: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100",
    title: (value: number) => `Sobrou ${formatCurrency(value)}`,
    hint: "Entra no lucro disponível do mês.",
  },
  match: {
    icon: CheckCircle2,
    look: "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100",
    title: () => "Bateu!",
    hint: "O caixa confere com o sistema.",
  },
  shortfall: {
    icon: TrendingDown,
    look: "border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100",
    title: (value: number) => `Faltam ${formatCurrency(value)}`,
    hint: "Sai do lucro disponível do mês.",
  },
} as const;

/** Contado, previsto e o resultado colorido — sobra em verde, bateu em azul, falta em vermelho. */
function CountResult({ preview }: { preview: CashCountPreview }) {
  const reduce = useReducedMotion();
  const counted = useCountUp(preview.counted);
  const outcome = OUTCOMES[preview.outcome];
  const Icon = outcome.icon;

  return (
    <div className="space-y-3" data-testid="cash-count-result" data-outcome={preview.outcome}>
      <div className="grid grid-cols-2 gap-3 text-center">
        <div className="rounded-lg bg-muted/50 px-3 py-2">
          <p className="text-xs text-muted-foreground">Contado</p>
          <p className="font-display text-xl font-bold tabular-nums">{formatCurrency(counted)}</p>
        </div>
        <div className="rounded-lg bg-muted/50 px-3 py-2">
          <p className="text-xs text-muted-foreground">Previsto</p>
          <p className="font-display text-xl font-bold tabular-nums">{formatCurrency(preview.expected)}</p>
        </div>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={preview.outcome}
          initial={reduce ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduce ? undefined : { opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.2 }}
          className={cn("flex items-center gap-3 rounded-xl border px-4 py-3", outcome.look)}
          role="status"
        >
          <Icon className="h-6 w-6 shrink-0" />
          <div>
            <p className="font-display text-lg font-bold">{outcome.title(Math.abs(preview.difference))}</p>
            <p className="text-xs opacity-80">{outcome.hint}</p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
