import type { DashboardMonthly } from "./types";

/** Um dia do gráfico "Ritmo do mês": as três curvas acumuladas daquele dia do mês. */
export type RhythmPoint = {
  day: number;
  /** Acumulado do mês corrente; nulo nos dias que ainda não aconteceram. */
  current: number | null;
  /** Acumulado do mês anterior; nulo depois do último dia dele. */
  previous: number | null;
  /** Projeção no ritmo atual; só de hoje ao último dia do mês corrente. */
  projection: number | null;
};

/** Ponta de uma curva: o dia e o valor que o gráfico escreve ao lado do ponto. */
export type RhythmMark = { day: number; value: number };

export type MonthRhythm = {
  points: RhythmPoint[];
  /** Onde a curva do mês corrente para: hoje. */
  today: RhythmMark | null;
  /** Fim da projeção: o último dia do mês, no valor de `projectedRevenue`. */
  projectionEnd: RhythmMark | null;
};

/**
 * Monta as curvas do "Ritmo do mês": o acumulado do mês corrente até hoje, o do
 * mês anterior inteiro e a projeção de hoje até o fim do mês.
 *
 * A projeção não é recalculada aqui: ela liga o acumulado de hoje ao
 * `projectedRevenue` do backend, o mesmo número que o card de Faturamento
 * escreve como "Projeção do mês". Uma conta própria no gráfico, arredondada ou
 * com outra régua, faria os dois lugares da mesma tela discordarem.
 *
 * A reta sai do ponto de hoje, e não do zero, para que a parte real e a
 * estimada fiquem visíveis separadas: até hoje é o que aconteceu, dali em diante
 * é o mesmo ritmo médio diário mantido até o último dia.
 *
 * Sem projeção quando não há o que projetar: mês ainda sem venda (a reta ficaria
 * deitada no zero) ou hoje já é o último dia do mês (projeção e real coincidem).
 */
export function buildMonthRhythm(monthly: DashboardMonthly): MonthRhythm {
  const { currentMonth, previousMonth, projectedRevenue } = monthly;

  const previousByDay = new Map(previousMonth.days.map((day) => [day.day, day]));
  const happened = currentMonth.days.filter((day) => day.hasHappened);
  const lastHappened = happened.length > 0 ? happened[happened.length - 1] : undefined;
  const currentByDay = new Map(happened.map((day) => [day.day, day.accumulatedRevenue]));

  const today: RhythmMark | null = lastHappened
    ? { day: lastHappened.day, value: lastHappened.accumulatedRevenue }
    : null;

  const lastDay = currentMonth.daysInMonth;
  const projectionEnd: RhythmMark | null =
    today && today.day < lastDay && projectedRevenue > 0 ? { day: lastDay, value: projectedRevenue } : null;

  const projectionAt = (day: number): number | null => {
    if (!today || !projectionEnd || day < today.day || day > projectionEnd.day) return null;
    // A ponta sai exata, sem a conta em ponto flutuante: é o número do card.
    if (day === projectionEnd.day) return projectionEnd.value;
    const progress = (day - today.day) / (projectionEnd.day - today.day);
    return today.value + (projectionEnd.value - today.value) * progress;
  };

  const totalDays = Math.max(currentMonth.daysInMonth, previousMonth.daysInMonth);
  const points = Array.from({ length: totalDays }, (_, index): RhythmPoint => {
    const day = index + 1;
    return {
      day,
      current: currentByDay.get(day) ?? null,
      previous: previousByDay.get(day)?.accumulatedRevenue ?? null,
      projection: projectionAt(day),
    };
  });

  return { points, today, projectionEnd };
}

/**
 * Dias que precisam faltar para o valor da projeção ser escrito na ponta da reta.
 * Com menos, a ponta encosta no valor de hoje e um rótulo cobre o outro; o valor
 * passa para a legenda, ao lado do nome da projeção.
 */
export const MIN_DAYS_FOR_PROJECTION_LABEL = 4;

export type RhythmLabelLayout = {
  /** O valor da projeção vai na ponta da reta; falso, vai na legenda. */
  projectionOnLine: boolean;
  /**
   * Lado do rótulo de hoje. Centrado acima do ponto, no último dia do eixo (ou no
   * penúltimo) ele passava da borda direita e saía cortado ("R$ 9.321,"); ali vai
   * para a esquerda do ponto, acima da curva, que chega por baixo.
   */
  todayPosition: "top" | "left";
};

/** Onde o gráfico escreve os dois valores, para um rótulo não cobrir o outro nem sair cortado. */
export function rhythmLabelLayout({ points, today, projectionEnd }: MonthRhythm): RhythmLabelLayout {
  return {
    projectionOnLine:
      today !== null &&
      projectionEnd !== null &&
      projectionEnd.day - today.day >= MIN_DAYS_FOR_PROJECTION_LABEL,
    todayPosition: today !== null && today.day >= points.length - 1 ? "left" : "top",
  };
}
