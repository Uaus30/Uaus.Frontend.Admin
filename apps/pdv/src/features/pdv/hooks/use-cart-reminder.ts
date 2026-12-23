import { toLocalTimestamp } from "@workspace/core";
import { hasIdentifiedCustomer } from "@/stores/pdv-cart";
import { usePdvStore } from "@/stores/use-pdv-store";
import { loyaltyStampBase } from "./use-loyalty";
import { usePdvRemindersStore } from "./use-pdv-reminders";
import { useStoreCreditSplit } from "./use-store-credit";
import { planCartReminder, type CartReminder } from "../lib/cart-reminders";

/**
 * O lembrete calculado do carrinho de agora (regra 21 do README do PDV).
 *
 * Num hook só porque duas telas perguntam a mesma coisa: o cartão do pé da busca
 * (`PdvCartReminder`) e o FINALIZAR, que pergunta "Quer o cartão fidelidade?"
 * quando o lembrete oferece o cartão (`useRequestCheckout`, 10/12/2026). Com a
 * conta repetida, um diria "ofereça" e o outro não perguntaria.
 *
 * @param total O total a pagar, já com os descontos.
 */
export function useCartReminder(total: number): CartReminder | null {
  const reminders = usePdvRemindersStore((state) => state.reminders);
  const hasItems = usePdvStore((state) => state.items.length > 0);
  const editing = usePdvStore((state) => state.editingSaleId !== null);
  const customerIdentified = usePdvStore((state) => hasIdentifiedCustomer(state.consumer));
  const coupon = usePdvStore((state) => state.coupon);
  const subtotal = usePdvStore((state) => state.getSubtotal());
  const globalDiscount = usePdvStore((state) => state.globalDiscount);
  const couponDiscount = usePdvStore((state) => state.getCouponDiscount());

  const credits = useStoreCreditSplit();

  return planCartReminder({
    reminders,
    hasItems,
    editing,
    customerIdentified,
    stampBase: loyaltyStampBase(subtotal, globalDiscount, couponDiscount, coupon, credits.usedTotal),
    total,
    now: toLocalTimestamp(),
  });
}
