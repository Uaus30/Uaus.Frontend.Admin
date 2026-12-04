import { Link } from "wouter";
import { TableCell, cn } from "@workspace/ui";
import { formatCurrency, marginBand } from "@workspace/core";
import type { ProductPerformanceItemDto, ProductPerformanceParametersDto } from "@workspace/api-client-react";
import { marginToneClass } from "@/lib/margin-tone";
import { BI_TONE_PILL } from "@/lib/bi-tone";
import { formatPercent } from "@/features/supplier-performance/lib/format";
import { ACTION_INFO, margemDaLinha } from "../lib/performance";
import type { MargemDaLinha } from "../lib/performance";

/**
 * As células que as três listas desenham igual: produto, margem e ação.
 *
 * Moram juntas porque os parados ganharam uma linha própria (04/12/2026), e
 * copiar estas três para lá faria a margem de entrada de um parado ser
 * explicada de um jeito numa tabela e de outro na vizinha.
 */

export function ProdutoCell({ produto }: { produto: ProductPerformanceItemDto }) {
  return (
    <TableCell className="max-w-[260px] px-2 py-2">
      {produto.productGroupId ? (
        <Link
          href={`/produtos/${produto.productGroupId}/detalhes`}
          className="block truncate text-[12.5px] font-medium hover:text-primary hover:underline"
        >
          {produto.productName}
        </Link>
      ) : (
        <span className="block truncate text-[12.5px] font-medium">{produto.productName}</span>
      )}
      <span className="block truncate text-[10.5px] text-muted-foreground">
        {[produto.categoryName, produto.supplierName].filter(Boolean).join(" · ") || produto.barcode}
      </span>
    </TableCell>
  );
}

/** O que a célula de margem está mostrando, e o que fazer com o número. */
function explicarMargem(
  produto: ProductPerformanceItemDto,
  margem: MargemDaLinha,
  parameters: ProductPerformanceParametersDto,
): string {
  const daLoja = `Margem da loja no período: ${formatPercent(parameters.storeMargin)}`;

  if (margem.deEntrada) {
    if (margem.valor === null) return `Sem preço de venda cadastrado. ${daLoja}`;

    return (
      `Margem de ENTRADA: ${formatCurrency(produto.price)} de preço contra ` +
      `${formatCurrency(produto.costPrice)} de custo da última entrada de estoque. ` +
      `Este produto não vendeu no período, então não há margem realizada — é este o ` +
      `espaço que existe para descontar. ${daLoja}.`
    );
  }

  if (produto.missedProfit > 0) {
    return (
      `Margem realizada no período. Na margem média da loja ` +
      `(${formatPercent(parameters.storeMargin)}), o período teria rendido ` +
      `${formatCurrency(produto.missedProfit)} a mais`
    );
  }

  return `Margem realizada no período. ${daLoja}`;
}

export function MargemCell({
  produto,
  parameters,
}: {
  produto: ProductPerformanceItemDto;
  parameters: ProductPerformanceParametersDto;
}) {
  const margem = margemDaLinha(produto);

  return (
    <TableCell
      className={cn(
        "px-2 py-2 text-right font-mono text-[12px] tabular-nums",
        marginToneClass(marginBand(margem.valor)),
      )}
      title={explicarMargem(produto, margem, parameters)}
    >
      {formatPercent(margem.valor)}
      {/* A origem vai em TEXTO, e não só num tom mais apagado: a tela se
          imprime em preto e branco para ir ao balcão. Sem o rótulo, "38,2%"
          numa linha de produto parado seria lido como margem realizada — que
          ele não tem. */}
      {margem.deEntrada && margem.valor !== null && (
        <span className="block text-[9.5px] font-normal uppercase tracking-wide text-muted-foreground">
          entrada
        </span>
      )}
    </TableCell>
  );
}

export function AcaoCell({ produto }: { produto: ProductPerformanceItemDto }) {
  const acao = ACTION_INFO[produto.action];

  return (
    <TableCell className="px-2 py-2">
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10.5px] font-semibold",
          BI_TONE_PILL[acao.tom],
        )}
        title={acao.explicacao}
      >
        <acao.icone className="h-3 w-3" />
        {acao.rotulo}
      </span>
    </TableCell>
  );
}
