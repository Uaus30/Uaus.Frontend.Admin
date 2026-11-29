import { round2 } from "@workspace/core";
import type { PurchaseBudgetDto } from "../types";

/** Uma fatia da rosca "para onde foi o que se vendeu". */
export type SalesSlice = {
  key: "costOfSales" | "overPurchase" | "costs" | "reinvested" | "profit";
  label: string;
  value: number;
  /** Fração das vendas do mês, de 0 a 1. */
  share: number;
  /** Cor da fatia (hex): a mesma do cartão da conta. */
  color: string;
};

/**
 * As cores da carteira (29/11/2026): uma por conta, as mesmas nos cartões e na
 * rosca. O custo das vendas vai em azul, e não em vermelho: é o dinheiro da
 * recompra, não um alerta — vermelho fica para compra acima da cota, como no
 * resto do sistema.
 */
export const WALLET_COLORS = {
  workingCapital: "#0284c7",
  costs: "#f59e0b",
  profit: "#10b981",
  overPurchase: "#ef4444",
  reinvested: "#8b5cf6",
} as const;

/**
 * Para onde foi cada real vendido no mês — a rosca da Carteira (pedido do dono:
 * "um gráfico de pizza onde mostra o custo dos produtos vendidos, o restante
 * entra como lucro bruto").
 *
 * O custo das vendas volta ao Capital de Giro. O lucro bruto paga, nesta ordem,
 * a mesma da conta do backend (`WalletRules`: B = L₀ + LB + A_C − R − E, e só
 * depois os custos): as compras acima da cota, o reinvestimento, os custos do
 * mês; o que sobra é lucro. Com outra ordem, a rosca diria "custos pagos" ao
 * lado do cartão que diz "faltam R$ X" (revisão de 29/11/2026). Só o dinheiro das
 * VENDAS do mês entra aqui — o lucro retido de meses anteriores e os aportes
 * estão nos cartões, não na rosca. Fatia zerada sai da lista.
 */
export function salesSplit(budget: PurchaseBudgetDto): SalesSlice[] {
  const sales = budget.revenue;
  if (sales <= 0) return [];

  let rest = Math.max(budget.grossProfit, 0);
  const take = (amount: number) => {
    const part = Math.min(Math.max(amount, 0), rest);
    rest = round2(rest - part);
    return round2(part);
  };

  const overPurchase = take(budget.overPurchase);
  const reinvested = take(budget.reinvestments);
  const costs = take(budget.costs);

  const slices: Array<Omit<SalesSlice, "share">> = [
    {
      key: "costOfSales",
      label: "Volta ao Capital de Giro",
      value: round2(budget.costOfSales),
      color: WALLET_COLORS.workingCapital,
    },
    {
      key: "overPurchase",
      label: "Compras acima da cota",
      value: overPurchase,
      color: WALLET_COLORS.overPurchase,
    },
    { key: "costs", label: "Paga os custos do mês", value: costs, color: WALLET_COLORS.costs },
    { key: "reinvested", label: "Reinvestido", value: reinvested, color: WALLET_COLORS.reinvested },
    { key: "profit", label: "Lucro", value: rest, color: WALLET_COLORS.profit },
  ];

  return slices.filter((slice) => slice.value > 0).map((slice) => ({ ...slice, share: slice.value / sales }));
}

/** Quanto dos custos do mês já está coberto, de 0 a 1. Sem custo, tudo coberto. */
export function costsCoverage(budget: PurchaseBudgetDto): number {
  if (budget.costs <= 0) return 1;
  return Math.min(1, Math.max(0, budget.costsCovered / budget.costs));
}
