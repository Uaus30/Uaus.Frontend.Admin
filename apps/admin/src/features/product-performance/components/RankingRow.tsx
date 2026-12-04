import { TableCell, TableRow, cn } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import type { ProductPerformanceItemDto, ProductPerformanceParametersDto } from "@workspace/api-client-react";
import { formatInteger, formatPercent } from "@/features/supplier-performance/lib/format";
import { BI_TONE_FILL, BI_TONE_PILL, BI_TONE_TEXT } from "@/lib/bi-tone";
import {
  CLASS_INFO,
  coberturaLegivel,
  componentesDaNota,
  formatScore,
  formatWeight,
  tomDaCobertura,
  tomDaNota,
} from "../lib/performance";
import { AcaoCell, MargemCell, ProdutoCell } from "./RankingCells";

type RankingRowProps = {
  produto: ProductPerformanceItemDto;
  parameters: ProductPerformanceParametersDto;
  /** A coluna de capital em risco só aparece onde ela ordena a lista. */
  mostrarRisco: boolean;
};

/**
 * A conta da nota por extenso, para o `title` da pílula.
 *
 * É o que responde "por que este produto está acima daquele" sem abrir o manual
 * da tela: as parciais que ENTRAM na nota, com o peso de cada uma. As de peso
 * zero (giro, capital e liquidez, desde 04/12/2026) ficam de fora — listá-las
 * faria o produto parecer punido por um estoque que não pesa mais.
 */
function detalharNota(
  produto: ProductPerformanceItemDto,
  parameters: ProductPerformanceParametersDto,
): string {
  const conta = componentesDaNota(produto.scoreBreakdown, parameters)
    .map(({ nome, valor, peso }) => `${nome} ${formatScore(valor)} (${formatWeight(peso)})`)
    .join(" · ");

  return `Nota ${formatScore(produto.score)} — ${conta}`;
}

/**
 * Uma linha dos melhores ou dos piores que venderam.
 *
 * Três colunas carregam a leitura de "bom ou ruim" e as três usam cor COM ícone
 * ou texto: a nota (pílula), a situação e a ação sugerida. Cor sozinha não
 * sobrevive a uma impressão em preto e branco nem a quem não distingue verde de
 * âmbar — e esta é uma tela que se imprime para levar ao balcão.
 */
export function RankingRow({ produto, parameters, mostrarRisco }: RankingRowProps) {
  const classe = CLASS_INFO[produto.class];
  const notaTom = tomDaNota(produto.score, parameters.standoutScore, parameters.steadyScore);

  const coberturaTom = tomDaCobertura(
    produto.coverageDays,
    produto.stock,
    parameters.shortCoverageDays,
    parameters.excessCoverageDays,
  );

  return (
    <TableRow className="border-border/40">
      <TableCell className="px-2 py-2 text-right font-mono text-[11.5px] text-muted-foreground">
        {produto.rank}
      </TableCell>

      <ProdutoCell produto={produto} />

      {/* A nota traz a barra junto: o número sozinho obriga a lembrar que a
          escala é de 0 a 100, e a barra responde isso sem texto. A casa decimal
          é o que torna a ordem legível entre notas vizinhas. */}
      <TableCell className="px-2 py-2">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "w-12 shrink-0 rounded border px-1 py-0.5 text-center font-mono text-[11px] font-semibold tabular-nums",
              BI_TONE_PILL[notaTom],
            )}
            title={detalharNota(produto, parameters)}
          >
            {formatScore(produto.score)}
          </span>
          <span className="h-1.5 w-10 overflow-hidden rounded-full bg-muted">
            <span
              className={cn("block h-full rounded-full", BI_TONE_FILL[notaTom])}
              style={{ width: `${Math.max(2, Math.min(100, produto.score))}%` }}
            />
          </span>
        </div>
      </TableCell>

      <TableCell className="px-2 py-2 text-center">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10.5px] font-semibold",
            BI_TONE_PILL[classe.tom],
          )}
          title={classe.explicacao}
        >
          <classe.icone className="h-3 w-3" />
          {classe.rotulo}
        </span>
      </TableCell>

      {mostrarRisco && (
        <TableCell
          className="px-2 py-2 text-right font-mono text-[12px] font-semibold tabular-nums text-destructive"
          title={`${formatCurrency(produto.stockCost)} na prateleira, ponderados pela nota de venda (${formatScore(produto.salesScore)}) — quanto pior a venda, mais desse dinheiro está em risco.`}
        >
          {formatCurrency(produto.capitalAtRisk)}
        </TableCell>
      )}

      <TableCell className="px-2 py-2 text-right font-mono text-[12px] tabular-nums">
        <span
          title={`${formatInteger(produto.sales)} venda(s) · ${produto.weeksWithSales} semana(s) com venda`}
        >
          {formatInteger(produto.units)}
        </span>
      </TableCell>

      <TableCell className="px-2 py-2 text-right font-mono text-[12px] tabular-nums">
        {formatCurrency(produto.revenue)}
      </TableCell>

      <TableCell
        className={cn(
          "px-2 py-2 text-right font-mono text-[12px] tabular-nums",
          produto.profit < 0 && "font-semibold text-destructive",
        )}
      >
        {formatCurrency(produto.profit)}
      </TableCell>

      <MargemCell produto={produto} parameters={parameters} />

      <TableCell
        className={cn(
          "px-2 py-2 text-right font-mono text-[12px] tabular-nums",
          produto.sellThrough >= parameters.storeSellThrough ? BI_TONE_TEXT.bom : BI_TONE_TEXT.mudo,
        )}
        title={`Saiu ${formatPercent(produto.sellThrough)} do que existia. A loja escoou ${formatPercent(parameters.storeSellThrough)}.`}
      >
        {formatPercent(produto.sellThrough, 0)}
      </TableCell>

      <TableCell className="px-2 py-2 text-right font-mono text-[12px] tabular-nums text-muted-foreground">
        <span title={`${formatCurrency(produto.stockCost)} de custo parado`}>
          {formatInteger(produto.stock)}
          <span className="ml-1 text-[10.5px]">un</span>
        </span>
      </TableCell>

      <TableCell className={cn("px-2 py-2 text-right text-[12px]", BI_TONE_TEXT[coberturaTom])}>
        {coberturaLegivel(produto.coverageDays, produto.stock)}
      </TableCell>

      <AcaoCell produto={produto} />
    </TableRow>
  );
}
