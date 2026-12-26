import type { FinancialClosingDto, FinancialClosingPreviewDto } from "@workspace/api-client-react";

/**
 * Fixtures dos testes do fechamento, no formato que o servidor devolve.
 *
 * `baseNumbers` é outubro/2026 na conta de 23/11/2026 (versão 2), arredondado:
 * vendas de R$ 12.204, compras pagas de R$ 7.612, fixos de R$ 865 — caixa do mês
 * de R$ 3.727. Os documentos antigos saem dele.
 */
const baseNumbers: FinancialClosingPreviewDto = {
  periodStart: "2026-10-01T00:00:00",
  periodEnd: "2026-10-31T00:00:00",
  revenue: 12204,
  discounts: 214,
  cogsCost: 7309,
  grossProfit: 4895,
  purchasesTotal: 7683,
  writeOffLossesTotal: 175,
  fixedCostsTotal: 865,
  variableCostsTotal: 0,
  netProfit: 4099,
  salesCount: 412,
  shares: [
    { partnerId: 1, partnerName: "Ana", percentage: 50, amount: 2049.5, withdrawnAmount: 0 },
    { partnerId: 2, partnerName: "Bruno", percentage: 50, amount: 2049.5, withdrawnAmount: 0 },
  ],
  fixedCosts: { total: 865, items: [] },
  variableCosts: [],
  warnings: [],
  calculationVersion: 2,
  grossSales: 12654,
  discountsTotal: 450,
  itemDiscountsTotal: 236,
  promotionDiscountsTotal: 181,
  couponDiscountsTotal: 0,
  stockSurplusTotal: 244,
  inventoryShortageTotal: 0,
  inventorySurplusTotal: 0,
  purchasesPaidTotal: 7612,
  contributionsTotal: 0,
  cardFeesTotal: 0,
  cashAdjustmentsTotal: 0,
  withdrawalsTotal: 0,
  monthCash: 3727,
  openingBalance: 0,
  calculatedBalance: 3727,
  isImplantation: false,
  writeOffsByReason: [{ reason: "Loss", reasonName: "Perda", totalCost: 175, totalQuantity: 9 }],
};

/**
 * A prévia da conta de hoje (versão 4, 26/12/2026) para o mesmo outubro: taxas de
 * cartão de R$ 55 e nada lançado. O lucro (4.895 − 175 − 865 − 55 = 3.800) sai
 * inteiro para os sócios, e na loja ficam 1.000 + 7.309 + 175 − 7.612 = 872.
 */
export const previewFixture: FinancialClosingPreviewDto = {
  ...baseNumbers,
  calculationVersion: 4,
  stockSurplusTotal: 0,
  cardFeesTotal: 55,
  netProfit: 3800,
  shares: [
    { partnerId: 1, partnerName: "Ana", percentage: 40, amount: 1520, withdrawnAmount: 1520 },
    { partnerId: 2, partnerName: "Bruno", percentage: 60, amount: 2280, withdrawnAmount: 2280 },
  ],
  withdrawalsTotal: 3800,
  monthCash: 3672,
  openingBalance: 1000,
  calculatedBalance: 872,
  closingBalance: 872,
  balanceDifference: 0,
};

/** Fechamento confirmado de setembro/2026, o último, na conta da versão 2. */
export const closingFixture: FinancialClosingDto = {
  ...baseNumbers,
  id: 5,
  createdAt: "2026-10-02T09:00:00",
  periodStart: "2026-09-01T00:00:00",
  periodEnd: "2026-09-30T00:00:00",
  notes: null,
  closedByUserId: 1,
  closedByUserName: "Wagner",
  closingBalance: 3700,
  balanceDifference: -27,
  balanceNotes: "Taxa da maquininha",
  purchaseBand: "Yellow",
  isLatest: true,
};

/**
 * Fechamento da conta de 10/12/2026 (versão 3, novembro/2026): as faltas e
 * sobras da contagem ficam fora do lucro, e a sobra que somava é zero.
 */
export const currentClosingFixture: FinancialClosingDto = {
  ...closingFixture,
  id: 6,
  periodStart: "2026-11-01T00:00:00",
  periodEnd: "2026-11-30T00:00:00",
  calculationVersion: 3,
  stockSurplusTotal: 0,
  inventoryShortageTotal: 38,
  inventorySurplusTotal: 60,
  netProfit: 3855,
};

/** Fechamento antigo (agosto/2026, conta antiga): sem os campos novos. */
export const legacyClosingFixture: FinancialClosingDto = {
  ...closingFixture,
  id: 3,
  periodStart: "2026-08-01T00:00:00",
  periodEnd: "2026-08-31T00:00:00",
  calculationVersion: 1,
  grossSales: 0,
  discountsTotal: 0,
  itemDiscountsTotal: 0,
  promotionDiscountsTotal: 0,
  couponDiscountsTotal: 0,
  stockSurplusTotal: 0,
  purchasesPaidTotal: 0,
  contributionsTotal: 0,
  withdrawalsTotal: 0,
  monthCash: 0,
  openingBalance: undefined,
  calculatedBalance: undefined,
  closingBalance: undefined,
  balanceDifference: undefined,
  balanceNotes: undefined,
  purchaseBand: undefined,
  isLatest: false,
};

/** Documento da conta de hoje (versão 4): dezembro/2026, distribuído inteiro. */
export const distributedClosingFixture: FinancialClosingDto = {
  ...closingFixture,
  ...previewFixture,
  id: 7,
  periodStart: "2026-12-01T00:00:00",
  periodEnd: "2026-12-31T00:00:00",
  balanceNotes: undefined,
};
