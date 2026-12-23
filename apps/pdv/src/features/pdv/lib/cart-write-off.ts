import type { WriteOffDraftItem } from "@/lib/write-off-draft";
import { isLoyaltyCoupon, type AppliedCoupon, type PdvConsumer, type PdvItem } from "@/stores/pdv-cart";

/**
 * O carrinho como lista de baixa (06/12/2026): uma linha por produto, com as
 * quantidades somadas.
 *
 * Somar não é enfeite: o backend recusa a baixa com o mesmo produto em dois
 * itens (`RegisterStockWriteOffRequest.EnsureIsValid`), e o carrinho pode ter o
 * mesmo produto em duas linhas. Por isso a conferência de saldo também é feita
 * sobre a soma — duas linhas que cabem sozinhas podem não caber juntas.
 *
 * O saldo conferido é o da linha mais recente: a busca que a trouxe é a mais
 * nova.
 */
export function cartToWriteOffDraft(items: PdvItem[]): WriteOffDraftItem[] {
  const byProduct = new Map<number, WriteOffDraftItem>();

  for (const item of items) {
    const current = byProduct.get(item.productId);
    byProduct.set(
      item.productId,
      current
        ? { ...current, quantity: current.quantity + item.quantity, availableStock: item.availableStock }
        : {
            productId: item.productId,
            name: item.name,
            barcode: item.barcode ?? "",
            quantity: item.quantity,
            availableStock: item.availableStock,
          },
    );
  }

  return [...byProduct.values()];
}

/** O que a tela da baixa precisa saber do carrinho além dos itens. */
export interface CartWriteOffContext {
  consumer: PdvConsumer;
  coupon: AppliedCoupon | null;
  globalDiscount: number;
  items: PdvItem[];
  /** Há vale-troca aplicado (22/12/2026). */
  hasStoreCredit?: boolean;
}

/** Junta "a", "b" e "c" como se fala: "a, b e c". */
function joinPortuguese(parts: string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} e ${parts[parts.length - 1]}`;
}

/**
 * O aviso do que o carrinho tinha e a baixa deixa de fora, ou `null` quando não
 * há nada a avisar.
 *
 * Baixa é movimento de estoque, não de dinheiro: desconto, acréscimo, cupom e
 * cliente não existem nela (decisão do dono, 06/12/2026). O operador precisa
 * ler isso antes de confirmar, porque eles somem junto com o carrinho. O prêmio
 * do cartão fidelidade ganha frase própria: ele não é gasto — continua com o
 * cliente para a próxima compra, porque só o resgate na venda o consome.
 */
export function describeLeftOut({
  consumer,
  coupon,
  globalDiscount,
  items,
  hasStoreCredit = false,
}: CartWriteOffContext): string | null {
  const parts: string[] = [];
  if (consumer.customerId !== null || consumer.newCustomer || consumer.document) parts.push("o cliente");
  if (coupon && !isLoyaltyCoupon(coupon)) parts.push("o cupom");
  if (globalDiscount > 0 || items.some((item) => item.discount > 0)) parts.push("o desconto");
  if (items.some((item) => (item.surcharge ?? 0) > 0)) parts.push("o acréscimo");

  const sentences: string[] = [];
  if (parts.length > 0) {
    sentences.push(`${parts.length === 1 ? "Fica" : "Ficam"} de fora da baixa: ${joinPortuguese(parts)}.`);
  }
  if (isLoyaltyCoupon(coupon))
    sentences.push("O prêmio do cartão continua com o cliente para a próxima compra.");

  if (hasStoreCredit) sentences.push("O vale-troca não é gasto: continua valendo para o cliente.");

  return sentences.length > 0 ? sentences.join(" ") : null;
}
