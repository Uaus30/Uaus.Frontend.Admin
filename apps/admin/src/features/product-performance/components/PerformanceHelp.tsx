import { Flame, Gauge, ListOrdered, Sparkles } from "lucide-react";
import { cn } from "@workspace/ui";
import type { ProductPerformanceParametersDto } from "@workspace/api-client-react";
import { BiHelpDialog, BiHelpTerm } from "@/components/bi-help-dialog";
import { formatPercent } from "@/features/supplier-performance/lib/format";
import { BI_TONE_PILL } from "@/lib/bi-tone";
import { ACTION_INFO, CLASS_INFO, formatWeight } from "../lib/performance";

type PerformanceHelpProps = {
  parameters: ProductPerformanceParametersDto;
  size: number;
};

/**
 * O manual da tela de desempenho de produtos.
 *
 * Ele repete os números que a tela usou de verdade — a margem da loja, o giro da
 * loja, os cortes de nota — em vez de citar constantes escritas à mão. Um manual
 * que diz "o alvo é 25%" enquanto a tela mediu 23,17% ensina errado, e é assim
 * que a explicação envelhece sem ninguém perceber.
 */
export function PerformanceHelp({ parameters, size }: PerformanceHelpProps) {
  const faixas = (["Standout", "Steady", "Weak", "Stalled", "New"] as const).map((chave) => ({
    chave,
    info: CLASS_INFO[chave],
  }));

  const acoes = (["RaisePrice", "Restock", "Replicate", "Burn"] as const).map((chave) => ({
    chave,
    info: ACTION_INFO[chave],
  }));

  return (
    <BiHelpDialog
      screen="Desempenho de Produtos — como ler"
      summary="A curva ABC diz quanto cada produto pesa. Esta tela responde a pergunta seguinte: em quais produtos mexer, e no quê."
      sections={[
        {
          title: "O universo é maior que o da curva ABC",
          icon: ListOrdered,
          body: (
            <div className="flex flex-col gap-2">
              <p>
                Entram os produtos vendáveis que <strong className="text-foreground/85">venderam</strong> no
                período <strong className="text-foreground/85">ou</strong> que têm saldo em casa. Quem não
                vendeu e não ocupa prateleira fica de fora — não há decisão pendente sobre ele.
              </p>
              <p>
                É essa diferença que faz existir a lista dos{" "}
                <strong className="text-foreground/85">parados</strong>: na curva ABC, quem não vendeu nada
                simplesmente não aparece, porque não há o que acumular. E é justamente o produto que não
                vendeu e está na prateleira que custa dinheiro todo mês.
              </p>
              <p>
                Produto que entrou há menos de {parameters.newProductDays} dias e nunca vendeu fica fora das
                três listas: ele não teve chance, e condená-lo mandaria queimar o estoque que acabou de
                chegar.
              </p>
            </div>
          ),
        },
        {
          title: "A nota, de 0 a 100",
          icon: Gauge,
          body: (
            <div className="flex flex-col gap-2">
              <p>
                <strong className="text-foreground/85">A nota mede só a venda</strong>: três medidas, todas
                comparando o produto com a{" "}
                <strong className="text-foreground/85">própria loja no período</strong>, e não com um alvo
                inventado — é o que faz a nota separar os produtos entre si em vez de decidir, por fora, que a
                loja inteira vai bem ou vai mal.
              </p>
              <ul className="flex flex-col gap-1.5">
                <li>
                  <BiHelpTerm term={`Margem (${formatWeight(parameters.marginWeight)})`}>
                    quanto da margem média da loja ({formatPercent(parameters.storeMargin)}) o produto
                    alcança.
                  </BiHelpTerm>
                </li>
                <li>
                  <BiHelpTerm term={`Resultado (${formatWeight(parameters.resultWeight)})`}>
                    o lucro do produto contra o lucro médio por produto que vendeu. É o que impede a nota de
                    virar concurso de percentual: duas unidades com 90% de margem são R$ 6.
                  </BiHelpTerm>
                </li>
                <li>
                  <BiHelpTerm term={`Constância (${formatWeight(parameters.consistencyWeight)})`}>
                    em quantas semanas do período o produto vendeu. Vender em 60% das semanas vale nota cheia
                    — é o que diz se dá para repor por média.
                  </BiHelpTerm>
                </li>
              </ul>
              <p>
                <strong className="text-foreground/85">O estoque não entra na nota</strong> (desde
                04/12/2026). Antes giro, capital preso e liquidez pesavam quase metade dela, e um produto que
                vendia uma peça e esgotava ganhava cerca de 50 pontos só por ter zerado o saldo: em
                03/12/2026, 127 dos 352 Destaques estavam esgotados, e 113 deles tinham vendido de uma a três
                peças. O estoque continua na tela — nas colunas, no capital em risco e na lista dos parados —,
                só não decide mais quem é bom.
              </p>
              <p>
                <strong className="text-foreground/85">Quem não vendeu nada tira zero</strong> e vai para a
                lista dos parados, que é ordenada pelo dinheiro preso: entre notas zero, a nota não tem o que
                separar.
              </p>
            </div>
          ),
        },
        {
          title: "As cinco situações",
          icon: Sparkles,
          body: (
            <ul className="flex flex-col gap-1.5">
              {faixas.map(({ chave, info }) => (
                <li key={chave} className="flex items-start gap-2">
                  <span
                    className={cn(
                      "mt-0.5 inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[10.5px] font-semibold",
                      BI_TONE_PILL[info.tom],
                    )}
                  >
                    <info.icone className="h-3 w-3" />
                    {info.rotulo}
                  </span>
                  <span>{info.explicacao}</span>
                </li>
              ))}
            </ul>
          ),
        },
        {
          title: "As quatro decisões",
          icon: Flame,
          body: (
            <div className="flex flex-col gap-2">
              <p>
                Cada produto recebe <strong className="text-foreground/85">uma só</strong> ação. Quando mais
                de uma caberia, vale esta ordem: queimar vem primeiro (é o único caso com dinheiro parado
                agora), e subir o preço vem antes de repor — um produto que vai faltar e vende com margem
                apertada precisa do preço corrigido <em>antes</em> da próxima compra.
              </p>
              <ul className="flex flex-col gap-1.5">
                {acoes.map(({ chave, info }) => (
                  <li key={chave} className="flex items-start gap-2">
                    <span
                      className={cn(
                        "mt-0.5 inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[10.5px] font-semibold",
                        BI_TONE_PILL[info.tom],
                      )}
                    >
                      <info.icone className="h-3 w-3" />
                      {info.rotulo}
                    </span>
                    <span>{info.explicacao}</span>
                  </li>
                ))}
              </ul>
              <p>
                Produto <strong className="text-foreground/85">fora do controle de estoque</strong> (sazonal,
                fim de linha) nunca recebe "Repor": alguém já decidiu não comprar de novo.
              </p>
              <p>
                Clicar num dos quatro cards recorta as três tabelas para aquela decisão. A contagem do card é
                da loja inteira, e as tabelas mostram os {size} primeiros de cada lista — por isso a tabela
                pode trazer menos linhas do que o card anuncia.
              </p>
            </div>
          ),
        },
        {
          title: "A ordem das tabelas, e como trocá-la",
          icon: Flame,
          body: (
            <div className="flex flex-col gap-2">
              <p>
                Os melhores descem pela <strong className="text-foreground/85">nota</strong>, da maior para a
                menor; os piores que venderam sobem da menor para a maior; os parados descem pelo{" "}
                <strong className="text-foreground/85">custo na prateleira</strong>. A posição na coluna{" "}
                <strong className="text-foreground/85">#</strong> é sempre a de origem — ela não muda quando
                você ordena por outra coluna, e é isso que permite ver que o produto que mais ocupa prateleira
                é o 47º pior, e não o primeiro.
              </p>
              <p>
                <strong className="text-foreground/85">Clique no nome de uma coluna para reordenar</strong> —
                clicar de novo inverte o sentido. A reordenação é sobre as {size} linhas que já estão na tela,
                e não um novo pedido ao servidor: trocar o conjunto embaixo de quem está lendo responderia
                outra pergunta.
              </p>
              <p>
                <strong className="text-foreground/85">Baixar lista completa</strong> gera uma planilha do
                Excel com a lista INTEIRA — sem o corte de {size}, e sem a busca nem o card em foco. Ela vem
                da mesma origem da tela: a apuração das 19h no período padrão, o cálculo ao vivo nos outros.
              </p>
              <p>
                <strong className="text-foreground/85">Capital em risco</strong> é o custo do que está na
                prateleira ponderado pela nota de VENDA (margem, resultado, constância e giro), mais o
                prejuízo já realizado. Dos R$ 400 parados num produto que vende como nota 10, R$ 360 estão em
                risco; num nota 90, R$ 40.
              </p>
              <p>
                Produto <strong className="text-foreground/85">Destaque</strong> nunca entra na lista dos
                piores, por mais estoque que tenha. O dinheiro dele continua contado no capital em risco
                total, no cartão do topo.
              </p>
            </div>
          ),
        },
        {
          title: "Glossário das colunas",
          body: (
            <div className="flex flex-col gap-1.5">
              <BiHelpTerm term="Giro">
                quanto do que existia (vendido + saldo) saiu no período. Vendeu tudo o que tinha: 100%.
              </BiHelpTerm>
              <BiHelpTerm term="Dura">
                por quanto tempo o saldo aguenta no ritmo do período. Até {parameters.shortCoverageDays} dias
                é risco de faltar; a partir de um ano é estoque demais.
              </BiHelpTerm>
              <BiHelpTerm term="Margem">
                lucro sobre o faturamento do que foi vendido. Quem não vendeu no período não tem essa margem,
                e a coluna mostra a <strong className="text-foreground/85">de entrada</strong> — preço de hoje
                contra o custo da última entrada de estoque —, marcada com a palavra "entrada" embaixo. É ela
                que diz quanto espaço existe para descontar num produto parado. Verde a partir de{" "}
                {formatPercent(parameters.healthyMarginThreshold, 0)}, vermelho abaixo de{" "}
                {formatPercent(parameters.lowMarginThreshold, 0)} — a mesma faixa da entrada de estoque.
              </BiHelpTerm>
              <BiHelpTerm term="Em risco">
                o capital em risco da linha. Só aparece na tabela dos piores que venderam; nos parados, que
                não têm venda para ponderar, a coluna é o custo parado inteiro.
              </BiHelpTerm>
              <BiHelpTerm term="Sem vender">
                nos parados, há quanto tempo saiu a última peça — "nunca vendeu" é o produto sem nenhuma venda
                na história. Embaixo, há quanto tempo ele está na loja.
              </BiHelpTerm>
            </div>
          ),
        },
      ]}
    />
  );
}
