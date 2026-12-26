import { TrendingUp } from "lucide-react";
import { formatCurrency } from "@workspace/core";
import {
  LEGACY_CLOSING_NOTE,
  distributesWholeProfit,
  isLegacyClosing,
  newFieldText,
  separatesInventoryAdjustments,
} from "../closing-statement";
import { StatementRow, StatementSection } from "./StatementRow";
import type { ClosingNumbers, FinancialReportWriteOffByReasonDto } from "../types";

interface ClosingResultBlockProps {
  closing: ClosingNumbers;
  /** As baixas por motivo — só a prévia traz. */
  writeOffsByReason?: FinancialReportWriteOffByReasonDto[];
}

/**
 * ClosingResultBlock
 *
 * O resultado do mês — o lucro, que é rateado (seção 3.1 do plano):
 *
 * ```
 *   Vendas brutas − descontos = vendas líquidas
 * − custo das vendas = lucro bruto
 * − baixas a custo − custos fixos − custos lançados − taxas = lucro líquido
 * ```
 *
 * Desde 26/12/2026 (versão 4) os custos lançados na Carteira e as taxas de cartão
 * entram sozinhos. Antes, os variáveis eram digitados no fechamento e as taxas
 * ficavam de fora — o documento antigo segue com o rótulo antigo.
 *
 * Desde 10/12/2026 (versão 3), faltas e sobras achadas na contagem ficam numa
 * linha À PARTE, depois do lucro: corrigem o número do estoque, mas o erro de
 * contagem de meses atrás não é resultado do mês em que foi achado. Na versão 2
 * (23/11 a 10/12/2026) a sobra somava e a baixa de inventário descontava — o
 * documento é congelado, e a tela o mostra como foi fechado.
 *
 * Promoção e cupom aparecem como PARCELAS dos descontos, recuadas: a promoção
 * já está dentro do desconto no item, e o cupom, dentro do desconto na venda.
 * Somá-las de novo inflaria o desconto.
 *
 * A baixa não é venda: não entra no faturamento nem no caixa, só aqui, pelo
 * custo FIFO congelado no lançamento — é o produto que saiu sem virar dinheiro.
 * Nos fechamentos da conta antiga ela era informativa, e a linha diz isso.
 */
export function ClosingResultBlock({ closing, writeOffsByReason }: ClosingResultBlockProps) {
  const legacy = isLegacyClosing(closing);
  const adjustmentsApart = separatesInventoryAdjustments(closing);
  const automaticCosts = distributesWholeProfit(closing);
  const money = formatCurrency;

  let writeOffsHint = "Perda, doação, consumo e inventário";
  if (legacy) writeOffsHint = "Informativo: na conta antiga, fora do lucro";
  else if (adjustmentsApart) writeOffsHint = "Perda, doação e consumo";

  return (
    <StatementSection
      icon={TrendingUp}
      title="Resultado do mês"
      note={legacy ? LEGACY_CLOSING_NOTE : undefined}
    >
      <StatementRow label="Vendas brutas" value={newFieldText(legacy, closing.grossSales)} />
      {legacy ? (
        <StatementRow sign="−" label="Descontos (só o da venda)" value={money(closing.discounts)} />
      ) : (
        <>
          <StatementRow sign="−" label="Descontos concedidos" value={money(closing.discountsTotal)} />
          <StatementRow
            indent
            label={`no item (promoção ${money(closing.promotionDiscountsTotal)})`}
            value={money(closing.itemDiscountsTotal)}
          />
          <StatementRow
            indent
            label={`na venda (cupom ${money(closing.couponDiscountsTotal)})`}
            value={money(closing.discounts)}
          />
        </>
      )}
      <StatementRow
        sign="="
        emphasis
        label="Vendas líquidas"
        value={money(closing.revenue)}
        hint={`${closing.salesCount.toLocaleString("pt-BR")} venda(s)`}
      />
      <StatementRow sign="−" label="Custo das vendas" value={money(closing.cogsCost)} />
      <StatementRow sign="=" emphasis label="Lucro bruto" value={money(closing.grossProfit)} />
      <StatementRow
        sign={legacy ? undefined : "−"}
        label="Baixas a custo"
        value={money(closing.writeOffLossesTotal)}
        hint={writeOffsHint}
      />
      {(writeOffsByReason ?? []).map((reason) => (
        <StatementRow
          key={String(reason.reason)}
          indent
          label={reason.reasonName}
          value={money(reason.totalCost)}
        />
      ))}
      {!adjustmentsApart && (
        <StatementRow
          sign={legacy ? undefined : "+"}
          label="Sobras de estoque"
          value={newFieldText(legacy, closing.stockSurplusTotal)}
          hint={legacy ? undefined : "Entradas de ajuste manual"}
        />
      )}
      <StatementRow sign="−" label="Custos fixos" value={money(closing.fixedCostsTotal)} />
      <StatementRow
        sign="−"
        label={automaticCosts ? "Custos lançados no mês" : "Custos variáveis"}
        value={money(closing.variableCostsTotal)}
      />
      {automaticCosts && (
        <StatementRow
          sign="−"
          label="Taxas de cartão"
          value={money(closing.cardFeesTotal)}
          hint="Automático, das vendas do PDV"
        />
      )}
      <StatementRow
        sign="="
        emphasis
        label="Lucro líquido"
        value={money(closing.netProfit)}
        tone={closing.netProfit < 0 ? "negative" : "positive"}
        hint={automaticCosts ? "Vai inteiro para os sócios" : "É ele que se divide entre os sócios"}
      />
      {adjustmentsApart && (
        <div
          data-testid="inventory-adjustments"
          className="mt-2 border-t border-dashed border-border/60 pt-1.5"
        >
          <StatementRow
            label="Acertos de inventário"
            value={money(closing.inventorySurplusTotal - closing.inventoryShortageTotal)}
            hint="Achados na contagem — corrigem o estoque, fora do lucro"
          />
          <StatementRow indent label="faltas" value={money(closing.inventoryShortageTotal)} />
          <StatementRow indent label="sobras" value={money(closing.inventorySurplusTotal)} />
        </div>
      )}
    </StatementSection>
  );
}
