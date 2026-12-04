import type { ProductPerformanceItemDto, ProductPerformanceParametersDto } from "@workspace/api-client-react";

/**
 * Os parâmetros e a linha-base dos testes das tabelas.
 *
 * Os pesos são os de 04/12/2026: a nota mede só a venda (margem, resultado e
 * constância) e giro, capital e liquidez pesam zero. É com eles que se prova que
 * a tela não lista como parte da nota o que deixou de pesar.
 */
export const PARAMETROS: ProductPerformanceParametersDto = {
  turnoverWeight: 0,
  marginWeight: 0.3571,
  resultWeight: 0.3571,
  consistencyWeight: 0.2857,
  capitalWeight: 0,
  liquidityWeight: 0,
  standoutScore: 70,
  steadyScore: 40,
  goodScore: 60,
  lowMarginThreshold: 30,
  healthyMarginThreshold: 40,
  shortCoverageDays: 21,
  excessCoverageDays: 365,
  newProductDays: 21,
  storeSellThrough: 23.17,
  storeMargin: 39.78,
  averageProfitPerProduct: 18.78,
  averageStockCost: 271.5,
  storeCoverageDays: 298.5,
};

export function produto(overrides: Partial<ProductPerformanceItemDto>): ProductPerformanceItemDto {
  return {
    productId: 1,
    productGroupId: 1,
    productName: "CAMISETA DO BRASIL",
    barcode: "1",
    categoryName: "Vestuário",
    supplierName: "Shopee",
    rank: 1,
    units: 110,
    sales: 60,
    revenue: 2587.7,
    profit: 1084,
    margin: 41.89,
    price: 25,
    costPrice: 14,
    stock: 26,
    stockCost: 364,
    sellThrough: 80.88,
    coverageDays: 21.27,
    weeksWithSales: 11,
    frequency: "Constant",
    lastSaleAt: "2026-09-06T10:00:00",
    daysWithoutSelling: 1,
    daysInStore: 190,
    score: 100,
    salesScore: 100,
    scoreBreakdown: {
      turnover: 100,
      margin: 100,
      result: 100,
      consistency: 100,
      capital: 100,
      liquidity: 100,
    },
    class: "Standout",
    action: "Replicate",
    capitalAtRisk: 0,
    missedProfit: 0,
    ...overrides,
  };
}

/** Um parado: sem venda no período, nota zero, saldo na prateleira. */
export function parado(overrides: Partial<ProductPerformanceItemDto>): ProductPerformanceItemDto {
  return produto({
    class: "Stalled",
    action: "Burn",
    score: 0,
    salesScore: 0,
    units: 0,
    sales: 0,
    revenue: 0,
    profit: 0,
    margin: 0,
    sellThrough: 0,
    coverageDays: null,
    weeksWithSales: 0,
    lastSaleAt: null,
    scoreBreakdown: { turnover: 0, margin: 0, result: 0, consistency: 0, capital: 0, liquidity: 0 },
    ...overrides,
  });
}
