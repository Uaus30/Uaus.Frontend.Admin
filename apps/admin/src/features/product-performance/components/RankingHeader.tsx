import { TableHeader, TableRow } from "@workspace/ui";
import type { ProductPerformanceParametersDto } from "@workspace/api-client-react";
import { BiColumnHeader } from "@/components/bi-column-header";
import { componentesDaNota, formatWeight } from "../lib/performance";
import type { RankingSortColumn, SortDir } from "../lib/ranking-sort";

/** As três listas da tela. */
export type RankingVariant = "best" | "worst" | "stalled";

type RankingHeaderProps = {
  variant: RankingVariant;
  parameters: ProductPerformanceParametersDto;
  /** As props de ordenação de uma coluna, já ligadas ao estado da tabela. */
  ordenavel: (coluna: RankingSortColumn) => { onOrdenar: () => void; ordem: SortDir | null };
};

/**
 * O cabeçalho de uma lista.
 *
 * <b>Os parados têm colunas próprias</b> (04/12/2026). Nota, situação,
 * vendidos, faturamento, lucro, giro e "dura" são zero, "Parado", zero, zero,
 * zero, 0% e "sem giro" em TODAS as linhas — sete colunas repetindo a mesma
 * coisa enquanto o que decide a lista (quanto dinheiro está preso e há quanto
 * tempo) ficava espremido no meio.
 */
export function RankingHeader({ variant, parameters, ordenavel }: RankingHeaderProps) {
  if (variant === "stalled") return <CabecalhoDosParados parameters={parameters} ordenavel={ordenavel} />;

  const piores = variant === "worst";
  const conta = componentesDaNota(
    { turnover: 0, margin: 0, result: 0, consistency: 0, capital: 0, liquidity: 0 },
    parameters,
  )
    .map((componente) => `${componente.nome.toLowerCase()} (${formatWeight(componente.peso)})`)
    .join(", ");

  return (
    <TableHeader>
      <TableRow className="hover:bg-transparent">
        <BiColumnHeader
          className="w-10"
          dica="Posição pela nota — ela não muda quando você ordena por outra coluna"
        >
          #
        </BiColumnHeader>
        <BiColumnHeader {...ordenavel("produto")}>Produto</BiColumnHeader>
        <BiColumnHeader
          className="w-32 text-center"
          dica={`Média ponderada de ${conta}, cada uma medida contra a própria loja. Mede só a venda: o estoque não entra. É ela que ordena esta lista`}
          alinhamento="center"
          {...ordenavel("nota")}
        >
          Nota
        </BiColumnHeader>
        <BiColumnHeader className="w-24 text-center" dica="A nota em uma palavra">
          Situação
        </BiColumnHeader>
        {piores && (
          <BiColumnHeader
            className="text-right"
            dica="Custo do que está na prateleira, ponderado pela parte de venda da nota, mais o prejuízo já realizado"
            alinhamento="right"
            {...ordenavel("risco")}
          >
            Em risco
          </BiColumnHeader>
        )}
        <BiColumnHeader className="text-right" alinhamento="right" {...ordenavel("vendidos")}>
          Vendidos
        </BiColumnHeader>
        <BiColumnHeader className="text-right" alinhamento="right" {...ordenavel("faturamento")}>
          Faturamento
        </BiColumnHeader>
        <BiColumnHeader className="text-right">Lucro</BiColumnHeader>
        <ColunaDaMargem parameters={parameters} ordenavel={ordenavel} />
        <BiColumnHeader
          className="text-right"
          dica={`Quanto do que existia saiu no período. A loja escoou ${pct(parameters.storeSellThrough)}.`}
        >
          Giro
        </BiColumnHeader>
        <BiColumnHeader
          className="text-right"
          dica="Saldo de hoje e o custo dele"
          alinhamento="right"
          {...ordenavel("estoque")}
        >
          Estoque
        </BiColumnHeader>
        <BiColumnHeader
          className="text-right"
          dica={`Quanto o saldo dura no ritmo do período. Até ${parameters.shortCoverageDays} dias é risco de faltar; a partir de um ano é estoque demais`}
          alinhamento="right"
          {...ordenavel("dura")}
        >
          Dura
        </BiColumnHeader>
        <BiColumnHeader className="w-40">Ação sugerida</BiColumnHeader>
      </TableRow>
    </TableHeader>
  );
}

function CabecalhoDosParados({ parameters, ordenavel }: Omit<RankingHeaderProps, "variant">) {
  return (
    <TableHeader>
      <TableRow className="hover:bg-transparent">
        <BiColumnHeader
          className="w-10"
          dica="Posição pelo dinheiro preso — ela não muda quando você ordena por outra coluna"
        >
          #
        </BiColumnHeader>
        <BiColumnHeader {...ordenavel("produto")}>Produto</BiColumnHeader>
        <BiColumnHeader
          className="text-right"
          dica="Custo do saldo na prateleira, pela última entrada de estoque. É ele que ordena esta lista"
          alinhamento="right"
          {...ordenavel("custo")}
        >
          Custo parado
        </BiColumnHeader>
        <BiColumnHeader className="text-right" alinhamento="right" {...ordenavel("estoque")}>
          Estoque
        </BiColumnHeader>
        <ColunaDaMargem parameters={parameters} ordenavel={ordenavel} />
        <BiColumnHeader
          dica="Há quanto tempo saiu a última peça. Embaixo, há quanto tempo o produto está na loja"
          {...ordenavel("parado")}
        >
          Sem vender
        </BiColumnHeader>
        <BiColumnHeader className="w-40">Ação sugerida</BiColumnHeader>
      </TableRow>
    </TableHeader>
  );
}

function ColunaDaMargem({ parameters, ordenavel }: Omit<RankingHeaderProps, "variant">) {
  return (
    <BiColumnHeader
      className="text-right"
      dica={`Margem da loja no período: ${pct(parameters.storeMargin)}. Verde a partir de ${pct(parameters.healthyMarginThreshold)}, vermelho abaixo de ${pct(parameters.lowMarginThreshold)}`}
      alinhamento="right"
      {...ordenavel("margem")}
    >
      Margem
    </BiColumnHeader>
  );
}

/** Pontos percentuais em percentual inteiro: `39.78` vira "40%". */
function pct(pontos: number): string {
  return `${Math.round(pontos)}%`;
}
