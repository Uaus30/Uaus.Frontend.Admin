import * as React from "react";
import { Download } from "lucide-react";
import { Badge, Button, Card, Table, TableBody, cn } from "@workspace/ui";
import type { ProductPerformanceItemDto, ProductPerformanceParametersDto } from "@workspace/api-client-react";
import { formatInteger } from "@/features/supplier-performance/lib/format";
import { BI_TONE_PILL } from "@/lib/bi-tone";
import type { BiTone } from "@/lib/bi-tone";
import { useScreenState } from "@/hooks/use-screen-state";
import { direcaoInicial, ordenarRanking, proximaOrdem } from "../lib/ranking-sort";
import type { RankingSort, RankingSortColumn } from "../lib/ranking-sort";
import { RankingHeader, type RankingVariant } from "./RankingHeader";
import { RankingRow } from "./RankingRow";
import { StalledRow } from "./StalledRow";

type ProductRankingTableProps = {
  title: string;
  /** Uma linha dizendo por que a lista está nesta ordem. */
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  variant: RankingVariant;
  products: ProductPerformanceItemDto[];
  /** Total antes do recorte — é o que dá sentido a "12 de 100". */
  total: number;
  /** A lista INTEIRA no servidor, sem o corte de cem — o tamanho da planilha. */
  fullSize: number;
  parameters: ProductPerformanceParametersDto;
  /** Rótulo do recorte em vigor, quando há um. */
  focusLabel: string | null;
  emptyMessage: string;
  /** Baixa a lista inteira em xlsx. */
  onExport: () => void;
  /** Esta lista está sendo gerada agora. */
  exporting: boolean;
};

/** Quantas linhas por vez. Três tabelas de cem numa tela só cansam a rolagem. */
const PAGINA = 25;

/** O tom do ícone do título: o mesmo da situação que domina a lista. */
const TOM: Record<RankingVariant, BiTone> = { best: "bom", worst: "atencao", stalled: "ruim" };

/**
 * A ordem em que cada lista abre — a MESMA que o servidor aplicou. Com o
 * desempate pela posição de origem, a tela abre idêntica à resposta.
 */
function ordemInicial(variant: RankingVariant): RankingSort {
  if (variant === "stalled") return { coluna: "custo", direcao: "desc" };
  return { coluna: "nota", direcao: direcaoInicial("nota", variant === "best") };
}

/**
 * Uma das três listas.
 *
 * Melhores e piores que venderam dividem as colunas — comparar os dois extremos
 * exige que eles sejam lidos do mesmo jeito; o que muda é o SENTIDO da nota e a
 * coluna de capital em risco, que só aparece do lado em que ela responde alguma
 * coisa. Os parados têm colunas próprias (ver `RankingHeader`).
 *
 * A ordenação é estado LOCAL desta tabela, e não do hook da tela, porque as
 * tabelas ordenam separado: olhar os parados por tempo sem vender não tem por
 * que mexer na lista dos melhores, que responde outra pergunta na mesma rolagem.
 */
export function ProductRankingTable({
  title,
  description,
  icon: Icone,
  variant,
  products,
  total,
  fullSize,
  parameters,
  focusLabel,
  emptyMessage,
  onExport,
  exporting,
}: ProductRankingTableProps) {
  /**
   * A paginação carrega junto o recorte a que pertence — o mesmo cuidado da
   * tabela da curva ABC. Sem isso, trocar o filtro mostraria "25 de 3".
   */
  const recorte = focusLabel ?? "";
  const [paginacao, setPaginacao] = useScreenState(`product-performance.${variant}.limit`, {
    recorte,
    limite: PAGINA,
  });
  const melhores = variant === "best";

  const [ordem, setOrdem] = useScreenState<RankingSort>(`product-performance.${variant}.sort`, () =>
    ordemInicial(variant),
  );

  const ordenados = React.useMemo(() => ordenarRanking(products, ordem), [products, ordem]);

  const limite = paginacao.recorte === recorte ? paginacao.limite : PAGINA;
  const visiveis = ordenados.slice(0, limite);

  const ordenavel = (coluna: RankingSortColumn) => ({
    onOrdenar: () => setOrdem((atual) => proximaOrdem(atual, coluna, melhores)),
    ordem: ordem.coluna === coluna ? ordem.direcao : null,
  });

  return (
    <Card className="border-border/60 p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className={cn("rounded-lg border p-1.5", BI_TONE_PILL[TOM[variant]])}>
          <Icone className="h-4 w-4" />
        </span>
        <div>
          <h2 className="text-[14.5px] font-semibold">{title}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        </div>

        {focusLabel && (
          <Badge className="gap-1 border-primary/40 bg-primary/10 text-primary" variant="outline">
            {focusLabel}
          </Badge>
        )}

        <div className="ml-auto flex items-center gap-3">
          <span className="text-xs text-muted-foreground">
            {formatInteger(products.length)} de {formatInteger(total)}
          </span>
          {/* A planilha leva a lista INTEIRA, sem o corte de cem e sem o
              recorte da tela — o pedido do dono foi a lista completa. */}
          <Button
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 text-xs"
            onClick={onExport}
            disabled={exporting || fullSize === 0}
            title={`Planilha do Excel com os ${formatInteger(fullSize)} produtos desta lista — sem o corte de ${formatInteger(total)} e sem a busca ou o card em foco`}
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? "Gerando planilha…" : `Baixar lista completa (${formatInteger(fullSize)})`}
          </Button>
        </div>
      </div>

      {products.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{emptyMessage}</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <Table className={variant === "stalled" ? "min-w-[52rem]" : "min-w-[70rem]"}>
            <RankingHeader variant={variant} parameters={parameters} ordenavel={ordenavel} />
            <TableBody>
              {visiveis.map((produto) =>
                variant === "stalled" ? (
                  <StalledRow key={produto.productId} produto={produto} parameters={parameters} />
                ) : (
                  <RankingRow
                    key={produto.productId}
                    produto={produto}
                    parameters={parameters}
                    mostrarRisco={variant === "worst"}
                  />
                ),
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {products.length > limite && (
        <div className="mt-4 flex justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPaginacao({ recorte, limite: limite + PAGINA })}
          >
            Mostrar mais {Math.min(PAGINA, products.length - limite)} de{" "}
            {formatInteger(products.length - limite)} restantes
          </Button>
        </div>
      )}
    </Card>
  );
}
