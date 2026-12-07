import {
  CUSTOMER_GENDER,
  CUSTOMER_GENDER_LABEL,
  OBSERVED_AGE_RANGE,
  OBSERVED_AGE_RANGE_LABEL,
  enumCode,
  type SaleDto,
} from "@workspace/api-client-react";

export type ProfileFields = Pick<
  SaleDto,
  "customerId" | "firstPurchase" | "observedGender" | "observedAgeRange"
>;

/**
 * O perfil que o caixa anotou na venda, em uma linha: "Feminino · 35–59".
 * `null` quando não há o que mostrar.
 *
 * Só na venda SEM cliente: com cliente vale a ficha do cadastro, e uma anotação
 * que sobrou de antes de a venda ganhar cliente (reedição) contaria a mesma
 * compra duas vezes — é a regra do relatório Perfil dos clientes.
 */
export function describeObservedProfile(sale: ProfileFields): string | null {
  if (sale.customerId) return null;
  const gender = enumCode(sale.observedGender, CUSTOMER_GENDER);
  const age = enumCode(sale.observedAgeRange, OBSERVED_AGE_RANGE);
  const parts = [
    gender ? CUSTOMER_GENDER_LABEL[gender] : null,
    age ? OBSERVED_AGE_RANGE_LABEL[age] : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}
