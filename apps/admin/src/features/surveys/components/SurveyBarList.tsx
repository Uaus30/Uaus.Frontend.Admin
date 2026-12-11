import { formatShare, type ResultBar } from "../lib/survey-results";

/**
 * A cor das barras: a primeira da paleta de gráficos do sistema (`--chart-1`),
 * a mesma da série única dos outros relatórios. Uma série só, uma cor só — a
 * barra mede tamanho, não identifica nada; quem diz o que ela é é o rótulo.
 */
const BAR_COLOR = "hsl(var(--chart-1))";

interface SurveyBarListProps {
  bars: ResultBar[];
  /** Nome da lista para o leitor de tela (ex.: a pergunta). */
  label: string;
}

/**
 * Barras horizontais com o número e a porcentagem escritos ao lado: no celular
 * não há "passar o mouse", e ler "Brinquedos 12 · 40%" é mais rápido que
 * estimar o comprimento. A barra é proporcional à maior da lista, para as
 * diferenças pequenas aparecerem; a porcentagem é sobre a base que o cartão diz.
 *
 * O rótulo ocupa a linha de cima e a barra a de baixo: as opções da pesquisa
 * são frases ("Já entrei, mas não comprei") que, ao lado da barra, quebrariam em
 * três linhas num telefone de 360 px.
 */
export function SurveyBarList({ bars, label }: SurveyBarListProps) {
  const max = Math.max(1, ...bars.map((bar) => bar.count));

  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {bars.map((bar) => (
        <li key={bar.key} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 text-foreground">{bar.label}</span>
            <span className="shrink-0 tabular-nums text-foreground">
              <span className="font-semibold">{bar.count}</span>
              <span className="text-muted-foreground"> · {formatShare(bar.share)}</span>
            </span>
          </div>
          <span className="h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <span
              className="block h-full rounded-full"
              style={{ width: `${(bar.count / max) * 100}%`, backgroundColor: BAR_COLOR }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}
