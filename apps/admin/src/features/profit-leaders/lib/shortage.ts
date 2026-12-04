import { formatCurrency } from "@workspace/core";
import type { ProfitLeaderDto, ProfitLeadersSummaryDto } from "@workspace/api-client-react";

/**
 * Campeão esgotado ou acabando — o alerta VERMELHO da tela (04/12/2026).
 *
 * Pedido do dono: os produtos que fazem metade do lucro, quando esgotam ou estão
 * para esgotar, não se destacavam dos demais — saíam no mesmo âmbar de "estoque
 * curto" de quem ainda tinha um mês de saldo. Na apuração de 03/12/2026 eram três
 * campeões esgotados e quatro com até 21 dias, todos em âmbar.
 *
 * Quem decide o alerta é o backend (`ProfitLeaderRules.AlertFor`): esgotado vale
 * para qualquer arquétipo, "acabando" é saldo para menos de uma semana no ritmo
 * do período, e produto fora do controle de estoque (fim de linha, sazonal)
 * nunca acende — a loja já decidiu não repor. Este arquivo só traduz em palavra.
 */

/** A régua de "acabando", em dias — o `RunningOutDays` do backend, o mesmo "crítico" do painel. Só para o texto. */
export const RUNNING_OUT_DAYS = 7;

export function isShortage(leader: ProfitLeaderDto): boolean {
  return leader.alert === "StockOut" || leader.alert === "RunningOut";
}

function pecas(n: number): string {
  return `${n} ${n === 1 ? "peça" : "peças"}`;
}

/** "acaba hoje", "acaba em 3 dias" — a cobertura lida como prazo. */
export function quandoAcaba(dias: number | null | undefined): string {
  if (dias == null) return `acaba em menos de ${RUNNING_OUT_DAYS} dias`;
  if (dias < 1) return "acaba hoje";

  const inteiros = Math.round(dias);
  return inteiros === 1 ? "acaba em 1 dia" : `acaba em ${inteiros} dias`;
}

/**
 * A frase da linha para esgotado e acabando.
 *
 * <b>Esgotado não é mais só "caiu sem saldo".</b> Até 03/12/2026 o alerta de
 * esgotado só existia para quem estava perdendo ritmo, e a frase falava disso.
 * Agora vale para qualquer arquétipo: o campeão estável que zerou a prateleira é
 * o caso mais caro da tela, e "pode não ter sido a procura" não diz nada sobre ele.
 */
export function readShortage(leader: ProfitLeaderDto): string | null {
  if (leader.alert === "RunningOut") {
    return `Restam ${pecas(leader.stock)} — ${quandoAcaba(leader.coverageDays)} no ritmo do período. Reponha já.`;
  }

  if (leader.alert !== "StockOut") return null;

  const ritmo =
    leader.recentDays > 0 && leader.recentProfit > 0
      ? ` Nas últimas semanas fazia ${formatCurrency(leader.recentProfit / leader.recentDays)}/dia de lucro.`
      : "";

  return leader.archetype === "Declining"
    ? `Caiu sem saldo em casa: pode não ter sido a procura, e sim faltar o que vender.${ritmo}`
    : `Esgotado: cada dia sem ele é lucro que não entra.${ritmo} Repor é a prioridade.`;
}

/**
 * A manchete vermelha: quantos campeões estão esgotados ou acabando, e quanto
 * lucro eles fizeram no período — o tamanho do que vai deixar de entrar.
 */
export function describeShortage(
  summary: ProfitLeadersSummaryDto,
): { titulo: string; detalhe: string } | null {
  const esgotados = summary.stockOutLeaders;
  const acabando = summary.runningOutLeaders;
  if (esgotados <= 0 && acabando <= 0) return null;

  const partes: string[] = [];
  if (esgotados > 0)
    partes.push(`${esgotados} ${esgotados === 1 ? "campeão esgotado" : "campeões esgotados"}`);
  if (acabando > 0) {
    partes.push(
      esgotados > 0
        ? `${acabando} acabando`
        : `${acabando} ${acabando === 1 ? "campeão" : "campeões"} acabando`,
    );
  }

  const sujeito = esgotados + acabando === 1 ? "Ele fez" : "Juntos fizeram";

  return {
    titulo: partes.join(" e "),
    detalhe: `${sujeito} ${formatCurrency(summary.shortageProfit)} do lucro do período — sem reposição, esse lucro para de entrar.`,
  };
}
