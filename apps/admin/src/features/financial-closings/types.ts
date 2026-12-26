import type { FinancialClosingPreviewDto } from "@workspace/api-client-react";

export type {
  FinancialClosingDto,
  FinancialClosingNextDto,
  FinancialClosingPreviewDto,
  FinancialClosingShareDto,
  FinancialClosingVariableCostDto,
  FinancialReportFixedCostItemDto,
  FinancialReportFixedCostsDto,
  FinancialReportWriteOffByReasonDto,
} from "@workspace/api-client-react";

export type { Competence, MonthAvailability, MonthOption } from "./month-selection";

/**
 * Etapas do diálogo de novo fechamento (26/12/2026):
 * - `competencia`: escolha do mês/ano + cálculo da prévia (nada é persistido);
 * - `conferencia`: o lucro, a parte de cada sócio e o que fica na loja, e a
 *   confirmação. Nenhum campo é obrigatório.
 */
export type NewClosingStep = "competencia" | "conferencia";

/**
 * Campos comuns ao fechamento persistido (`FinancialClosingDto`) e à prévia
 * (`FinancialClosingPreviewDto`) — o que os blocos do resultado, do caixa e do
 * rateio exibem nos dois diálogos.
 */
export type ClosingNumbers = Omit<
  FinancialClosingPreviewDto,
  "fixedCosts" | "warnings" | "isImplantation" | "writeOffsByReason"
>;
