import { TableCell, TableRow, cn } from "@workspace/ui";
import { formatCurrency } from "@workspace/core";
import type { ProductPerformanceItemDto, ProductPerformanceParametersDto } from "@workspace/api-client-react";
import { formatInteger } from "@/features/supplier-performance/lib/format";
import { BI_TONE_TEXT } from "@/lib/bi-tone";
import { duracaoLegivel, semVenderLegivel } from "../lib/performance";
import { AcaoCell, MargemCell, ProdutoCell } from "./RankingCells";

type StalledRowProps = {
  produto: ProductPerformanceItemDto;
  parameters: ProductPerformanceParametersDto;
};

/**
 * Uma linha dos parados: o dinheiro preso e há quanto tempo.
 *
 * <b>Sem nota.</b> Parado tira zero — a nota mede venda, e não houve —, e uma
 * coluna de zeros não ordena nem distingue ninguém. O que separa um parado do
 * outro é o custo na prateleira (a ordem da lista) e o tempo sem vender; a
 * margem de entrada diz quanto espaço há para baixar o preço.
 *
 * "Nunca vendeu" sai em vermelho e com o texto escrito: é o caso mais grave da
 * lista, e a cor sozinha não sobreviveria à impressão em preto e branco.
 */
export function StalledRow({ produto, parameters }: StalledRowProps) {
  const nuncaVendeu = produto.daysWithoutSelling == null;

  return (
    <TableRow className="border-border/40">
      <TableCell className="px-2 py-2 text-right font-mono text-[11.5px] text-muted-foreground">
        {produto.rank}
      </TableCell>

      <ProdutoCell produto={produto} />

      <TableCell
        className="px-2 py-2 text-right font-mono text-[12px] font-semibold tabular-nums text-destructive"
        title={`${formatInteger(produto.stock)} un a ${formatCurrency(produto.costPrice)} de custo da última entrada`}
      >
        {formatCurrency(produto.stockCost)}
      </TableCell>

      <TableCell className="px-2 py-2 text-right font-mono text-[12px] tabular-nums text-muted-foreground">
        {formatInteger(produto.stock)}
        <span className="ml-1 text-[10.5px]">un</span>
      </TableCell>

      <MargemCell produto={produto} parameters={parameters} />

      <TableCell className="px-2 py-2 text-[12px]">
        <span className={nuncaVendeu ? cn("font-semibold", BI_TONE_TEXT.ruim) : "text-foreground/85"}>
          {semVenderLegivel(produto.daysWithoutSelling)}
        </span>
        {produto.daysInStore != null && (
          <span className="block text-[10.5px] text-muted-foreground">
            na loja há {duracaoLegivel(produto.daysInStore)}
          </span>
        )}
      </TableCell>

      <AcaoCell produto={produto} />
    </TableRow>
  );
}
