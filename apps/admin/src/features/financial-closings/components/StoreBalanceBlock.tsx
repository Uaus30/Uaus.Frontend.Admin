import { Store } from "lucide-react";
import { formatCurrency } from "@workspace/core";
import { PurchaseBandBadge } from "@/components/purchase-band-badge";
import { purchaseBandOf } from "@/lib/purchase-band";
import { nextMonthName } from "../closing-statement";
import { StatementRow, StatementSection } from "./StatementRow";
import type { ClosingNumbers } from "../types";

interface StoreBalanceBlockProps {
  closing: ClosingNumbers;
}

/**
 * StoreBalanceBlock
 *
 * De onde vem o que fica na loja, na mesma linguagem do Capital de Giro da
 * Carteira (versão 4, 26/12/2026):
 *
 * ```
 *   Abriu o mês + custo das vendas + custo das baixas + aportes
 * − compras pagas ± ajuste das conferências − prejuízo = fica na loja
 * ```
 *
 * É a conta de caixa do servidor (saldo inicial + vendas + aportes − compras −
 * custos − lucro distribuído) com o lucro já cancelado: cada venda devolve o
 * custo do produto, e o resto vira custo do mês ou lucro, que saiu. A baixa desce
 * do lucro sem sair dinheiro, então o custo dela também fica, para repor a peça.
 *
 * Só há contagem quando os sócios quiseram conferir o caixa; aí a diferença e a
 * explicação aparecem.
 */
export function StoreBalanceBlock({ closing }: StoreBalanceBlockProps) {
  const band = purchaseBandOf(closing.purchaseBand);
  const money = formatCurrency;
  const { closingBalance, calculatedBalance } = closing;
  const startsUnknown = closing.openingBalance == null;
  const difference = closing.balanceDifference ?? 0;
  const adjustments = closing.cashAdjustmentsTotal;

  return (
    <StatementSection icon={Store} title="O que fica na loja">
      <StatementRow
        label="Abriu o mês com"
        value={startsUnknown ? "não informado" : money(closing.openingBalance ?? 0)}
        hint={startsUnknown ? undefined : "O que ficou do fechamento anterior"}
      />
      <StatementRow
        sign="+"
        label="Custo das vendas"
        value={money(closing.cogsCost)}
        hint="Volta para recomprar o que foi vendido"
      />
      {closing.writeOffLossesTotal > 0 && (
        <StatementRow
          sign="+"
          label="Custo das baixas"
          value={money(closing.writeOffLossesTotal)}
          hint="Já saiu do lucro; fica para repor as peças"
        />
      )}
      {closing.contributionsTotal > 0 && (
        <StatementRow sign="+" label="Aportes dos sócios" value={money(closing.contributionsTotal)} />
      )}
      <StatementRow sign="−" label="Compras pagas" value={money(closing.purchasesPaidTotal)} />
      {adjustments !== 0 && (
        <StatementRow
          sign={adjustments > 0 ? "+" : "−"}
          label="Ajuste das conferências de caixa"
          value={money(Math.abs(adjustments))}
        />
      )}
      {closing.netProfit < 0 && (
        <StatementRow sign="−" label="Prejuízo do mês" value={money(-closing.netProfit)} />
      )}
      <StatementRow
        sign="="
        emphasis
        label="Fica na loja"
        value={
          (calculatedBalance ?? closingBalance) == null ? "—" : money((calculatedBalance ?? closingBalance)!)
        }
        tone={(calculatedBalance ?? closingBalance ?? 0) < 0 ? "negative" : undefined}
        hint={
          startsUnknown && closingBalance != null
            ? "Sem o dinheiro que já havia na loja, a conta não fica abaixo de zero"
            : `Abre ${nextMonthName(closing.periodEnd)}`
        }
      />
      {difference !== 0 && closingBalance != null && (
        <>
          <StatementRow label="Dinheiro contado" value={money(closingBalance)} hint="Vale o contado" />
          <StatementRow
            label="Diferença"
            value={money(difference)}
            tone="warning"
            hint={closing.balanceNotes ?? undefined}
          />
        </>
      )}
      {band && (
        <p className="mt-2 flex items-center justify-between gap-3 border-t border-border/60 pt-2 text-xs text-muted-foreground">
          <span>Faixa de compras no fim do mês</span>
          <PurchaseBandBadge band={band} className="text-xs" />
        </p>
      )}
    </StatementSection>
  );
}
