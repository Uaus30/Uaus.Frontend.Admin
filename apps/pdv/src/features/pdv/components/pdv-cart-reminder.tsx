import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Banknote, Star } from "lucide-react";
import { formatCurrency, toLocalTimestamp } from "@workspace/core";
import { Button, cn } from "@workspace/ui";
import { hasIdentifiedCustomer } from "@/stores/pdv-cart";
import { usePdvStore } from "@/stores/use-pdv-store";
import { useCustomerDialog } from "../hooks/use-customer-dialog";
import { loyaltyStampBase } from "../hooks/use-loyalty";
import { usePdvRemindersStore } from "../hooks/use-pdv-reminders";
import { planCartReminder, type CartReminder } from "../lib/cart-reminders";

/** O lembrete calculado do carrinho de agora (regra 21 do README do PDV). */
function useCartReminder(total: number): CartReminder | null {
  const reminders = usePdvRemindersStore((state) => state.reminders);
  const hasItems = usePdvStore((state) => state.items.length > 0);
  const editing = usePdvStore((state) => state.editingSaleId !== null);
  const customerIdentified = usePdvStore((state) => hasIdentifiedCustomer(state.consumer));
  const coupon = usePdvStore((state) => state.coupon);
  const subtotal = usePdvStore((state) => state.getSubtotal());
  const globalDiscount = usePdvStore((state) => state.globalDiscount);
  const couponDiscount = usePdvStore((state) => state.getCouponDiscount());

  return planCartReminder({
    reminders,
    hasItems,
    editing,
    customerIdentified,
    stampBase: loyaltyStampBase(subtotal, globalDiscount, couponDiscount, coupon),
    total,
    now: toLocalTimestamp(),
  });
}

/**
 * O lembrete do balcão (pedido do dono, 06/12/2026): um cartão pequeno no pé da
 * coluna da busca — o carrinho não tem altura sobrando — que aparece quando a
 * compra passa do mínimo do carimbo e cresce quando passa do mínimo do vale.
 *
 * - "Ofereça o cartão fidelidade", com o botão que abre a busca de cliente (o
 *   mesmo do F2). Some quando o cliente é identificado: a linha dourada do
 *   carrinho assume.
 * - "+ vale de R$ 5,00 nesta compra": o vale de volta da campanha. Fica com o
 *   cliente identificado, porque o vale não pede cadastro.
 *
 * Anima por cerca de 1 s quando aparece e quando cresce, e depois fica parado:
 * um cartão piscando o tempo todo vira paisagem, e o operador deixa de ler.
 * Com "reduzir movimento" ligado no sistema, não anima.
 *
 * @param total O total a pagar, já com os descontos.
 */
export function PdvCartReminder({ total }: { total: number }) {
  const plan = useCartReminder(total);
  const reduceMotion = useReducedMotion() === true;

  return (
    <div role="status" aria-live="polite" className="shrink-0">
      <AnimatePresence>
        {plan && (
          <motion.section
            key="cart-reminder"
            aria-label="Lembrete da venda"
            layout={!reduceMotion}
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 8 }}
            transition={{ duration: 0.35 }}
            className={cn(
              "relative mx-6 mb-4 max-w-sm rounded-xl border-2 bg-card p-3 shadow-lg",
              plan.offerCard ? "border-amber-400" : "border-emerald-500",
            )}
          >
            {/* O anel que se abre e some em 1 s, a cada vez que o cartão cresce. */}
            {!reduceMotion && (
              <motion.span
                key={plan.stage}
                aria-hidden
                className={cn(
                  "pointer-events-none absolute -inset-0.5 rounded-xl border-4",
                  plan.offerCard ? "border-amber-400" : "border-emerald-500",
                )}
                initial={{ opacity: 0.9, scale: 1 }}
                animate={{ opacity: 0, scale: 1.08 }}
                transition={{ duration: 1, ease: "easeOut" }}
              />
            )}

            {plan.offerCard && (
              <p className="flex items-center gap-2 font-display text-base font-bold">
                <Star aria-hidden className="h-5 w-5 shrink-0 fill-amber-400 text-amber-500" />
                Ofereça o cartão fidelidade
              </p>
            )}

            {plan.voucher && (
              <p
                className={cn(
                  "flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300",
                  plan.offerCard ? "mt-1 text-sm" : "font-display text-base",
                )}
              >
                <Banknote aria-hidden className="h-5 w-5 shrink-0" />
                {plan.offerCard
                  ? `+ vale de ${formatCurrency(plan.voucher.value)} nesta compra`
                  : `Esta compra ganha o vale de ${formatCurrency(plan.voucher.value)}`}
              </p>
            )}
            {plan.voucher && !plan.offerCard && (
              <p className="mt-0.5 pl-7 text-xs text-muted-foreground">Entregue no fim da venda.</p>
            )}

            {plan.offerCard && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-2 h-9 w-full gap-2 border-amber-500/50"
                // O cursor fica na busca: o próximo bipe não pode cair no botão.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => useCustomerDialog.getState().show("search")}
              >
                Identificar cliente
                <kbd className="rounded border border-current/30 px-1.5 py-0.5 text-xs font-semibold opacity-80">
                  F2
                </kbd>
              </Button>
            )}
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
