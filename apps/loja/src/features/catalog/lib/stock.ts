import { enumCode, STOREFRONT_STOCK_BADGE, type EnumValue } from "@workspace/api-client-react";

/** O grupo inteiro está sem estoque: marca d'água, preço apagado e nada de reserva. */
export function isOutOfStock(badge: EnumValue): boolean {
  return enumCode(badge, STOREFRONT_STOCK_BADGE) === STOREFRONT_STOCK_BADGE.OutOfStock;
}
