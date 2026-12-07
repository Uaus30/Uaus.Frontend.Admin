import { SERIES_COLORS } from "@/features/dashboard/components/chart-primitives";

/**
 * As duas fontes do perfil têm a mesma cor em todo o relatório — no gráfico e
 * nas barras das tabelas: a cor segue a fonte, não a posição.
 */
export const REGISTERED_COLOR = SERIES_COLORS[0];
export const OBSERVED_COLOR = SERIES_COLORS[1];
