import { formatCurrency, stampProgress } from "@workspace/core";
import { isLoyaltyCoupon, usePdvStore } from "@/stores/use-pdv-store";
import {
  describeLoyaltyPrize,
  loyaltyStampBase,
  pickReward,
  rewardToCoupon,
  useCustomerLoyaltyQuery,
  useLoyaltyStore,
} from "./use-loyalty";
import { useStoreCreditSplit } from "./use-store-credit";

/**
 * O estado do programa de fidelidade no carrinho, que a linha do cliente
 * (`pdv-cart-customer-compact.tsx`) conta.
 *
 * O mínimo conta a compra antes do prêmio — subtotal menos o desconto manual e
 * menos o cupom pelo código, a mesma base do servidor (`loyaltyStampBase`): a
 * compra que troca os R$ 5 também carimba.
 *
 * @returns `null` sem cliente com cadastro, sem internet ou com o programa
 *   desligado — os casos em que o carrinho não fala do programa.
 */
export function useLoyaltyCard() {
  const customerId = usePdvStore((state) => state.consumer.customerId);
  const hasItems = usePdvStore((state) => state.items.length > 0);
  const coupon = usePdvStore((state) => state.coupon);
  const subtotal = usePdvStore((state) => state.getSubtotal());
  const globalDiscount = usePdvStore((state) => state.globalDiscount);
  const couponDiscount = usePdvStore((state) => state.getCouponDiscount());
  const credits = useStoreCreditSplit();
  const applyCoupon = usePdvStore((state) => state.applyCoupon);
  const { saveReward, unsaveReward, savedRewardIds } = useLoyaltyStore();
  const { data } = useCustomerLoyaltyQuery(customerId);

  if (!customerId || !data?.programActive) return null;

  const stamps = data.card?.stamps ?? 0;
  const required = data.card?.stampsRequired;
  const prizeApplied = isLoyaltyCoupon(coupon) ? coupon : null;
  const progress = stampProgress(
    loyaltyStampBase(subtotal, globalDiscount, couponDiscount, coupon, credits.usedTotal),
    data.minimumPurchaseForStamp,
  );

  // O prêmio que pode voltar para a venda: o guardado, ou o tirado pelo X do
  // cupom (o automático não reaplica sozinho depois disso).
  const offeredReward = coupon ? null : pickReward(data, []);

  return {
    hasItems,
    stamps,
    required,
    /** "7 de 10 carimbos", ou "cartão novo" antes do primeiro. */
    cardLabel: required ? `${stamps} de ${required} carimbos` : "cartão novo",
    earnsStamp: progress.earnsStamp,
    /**
     * O carimbo desta compra completa o cartão: o aviso troca "vai ganhar 1
     * carimbo" por "vai completar o cartão!" (pedido do dono, 01/10/2026). Com o
     * extra configurado (o de fábrica é 1), são dois carimbos de uma vez — o
     * último deste cartão e o extra do novo —, e o cartão digital mostra os dois.
     */
    completesCard: progress.earnsStamp && required != null && stamps + 1 >= required,
    /** O que falta para o carimbo, já em reais. */
    missing: formatCurrency(progress.missing),
    prizeApplied,
    /** O prêmio aplicado vale agora (zero: abaixo da compra mínima do prêmio). */
    couponDiscount,
    appliedLabel: prizeApplied
      ? describeLoyaltyPrize(prizeApplied.discountType, prizeApplied.discountValue)
      : "",
    offeredReward,
    offeredLabel: offeredReward
      ? describeLoyaltyPrize(offeredReward.discountType, offeredReward.discountValue)
      : "",
    /** Tira o prêmio desta venda e o guarda para a próxima. */
    save: () => {
      if (prizeApplied?.loyaltyRewardId) saveReward(prizeApplied.loyaltyRewardId);
    },
    /** Devolve à venda o prêmio guardado ou tirado. */
    useReward: () => {
      if (!offeredReward) return;
      if (savedRewardIds.includes(offeredReward.id)) unsaveReward(offeredReward.id);
      else applyCoupon(rewardToCoupon(offeredReward));
    },
  };
}
