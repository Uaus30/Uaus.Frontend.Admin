import {
  CUSTOMER_GENDER,
  OBSERVED_AGE_RANGE,
  PAYMENT_STATUS,
  enumCode,
  type SaleDto,
} from "@workspace/api-client-react";

/** Os números de clientes do período que o Desempenho mostra no bloco verde. */
export type IdentifiedSalesCount = {
  /** Vendas válidas do período. */
  total: number;
  /** Delas, com cliente identificado. */
  identified: number;
  /** Delas, sem cliente: a base do perfil anotado. */
  anonymous: number;
  /** Das sem cliente, quantas tiveram sexo e idade marcados de olho. */
  observed: number;
  /** Vendas a quem compra pela primeira vez na loja. */
  firstPurchases: number;
  /** Vendas em que o operador marcou "Entreguei o vale". */
  vouchersHandedOut: number;
};

/**
 * Os números de clientes do Desempenho. Nasceu em 01/10/2026 como "4 de 13
 * vendas com cliente identificado" — a meta do dono é 30% das vendas de dezembro
 * com cliente — e em 06/12/2026 ganhou a primeira compra (a meta de clientes
 * novos), o perfil anotado da venda sem cadastro e os vales de volta entregues:
 * o operador vê no balcão se está perguntando, anotando e entregando.
 *
 * Venda cancelada não conta em lugar nenhum: ela não aconteceu, e o vale
 * entregue numa venda depois cancelada não é vale de venda.
 *
 * Perfil "anotado" exige sexo **e** idade: metade de um perfil não entra no
 * relatório como perfil, e contar aqui o que o relatório não conta faria o
 * operador achar que anotou.
 */
export function countIdentifiedSales(sales: ReadonlyArray<SaleDto>): IdentifiedSalesCount {
  const valid = sales.filter(
    (sale) => enumCode(sale.paymentStatus, PAYMENT_STATUS) !== PAYMENT_STATUS.Cancelled,
  );
  const anonymous = valid.filter((sale) => sale.customerId == null);
  return {
    total: valid.length,
    identified: valid.length - anonymous.length,
    anonymous: anonymous.length,
    observed: anonymous.filter(
      (sale) =>
        sale.observedGender != null &&
        enumCode(sale.observedGender, CUSTOMER_GENDER) !== CUSTOMER_GENDER.NotInformed &&
        sale.observedAgeRange != null &&
        enumCode(sale.observedAgeRange, OBSERVED_AGE_RANGE) !== OBSERVED_AGE_RANGE.NotObserved,
    ).length,
    firstPurchases: valid.filter((sale) => sale.firstPurchase === true).length,
    vouchersHandedOut: valid.filter((sale) => sale.voucherHandedOutAt != null).length,
  };
}
