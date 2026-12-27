# BI › Curva ABC de Produtos (`features/product-abc`)

Aplica o Princípio de Pareto ao catálogo — **medindo, e não presumindo**.

Rota: `/bi/curva-abc` (`pages/product-abc.tsx`). A resposta traz lucro e margem
item a item.

Dados: `GET /ProductAbc` em `packages/api-client/src/hooks/product-abc.ts`.

---

## A pergunta que a tela responde

Não "quais são os 20% que fazem 80%", que é a regra presumida, mas **quantos por
cento dos produtos esta loja precisou** para chegar a 80%. Na loja, medido em 90
dias, esse número é **38%** — quase o dobro do previsto. Presumir 20 faria a tela
mentir sobre o próprio estoque, e a decisão que sai daí ("corte a cauda") seria
tomada sobre um número que ninguém verificou.

Por isso a manchete é `38/80` e não "80/20", e a régua ao lado marca onde a regra
clássica cairia.

---

## Duas classificações, não uma

Cada produto recebe classe **por faturamento** e **por lucro**. O cruzamento das
duas é a matriz — e é o que a curva sozinha não mostra: ordenada por faturamento,
a lista exibe como campeão o item que vende muito e lucra pouco, porque o número
que o classificou nunca olhou para a margem.

Fora da diagonal as duas leituras discordam:

- **acima** (fatura melhor do que lucra) — as _armadilhas de faturamento_
- **abaixo** (lucra melhor do que fatura) — as _joias escondidas_

Trocar o critério no filtro reordena a curva, mas **não muda** `revenueClass` e
`profitClass`: elas são a base da matriz, e mudar junto faria a matriz depender
do filtro em vez de descrever a loja.

---

## O gráfico não é o Pareto clássico

O gráfico de Pareto tradicional põe barras em reais e a linha acumulada em
porcentagem em **dois eixos**, e o alinhamento entre as duas escalas é arbitrário
— o desenho passa a sugerir uma relação que não está no dado.

Aqui os dois eixos são percentuais acumulados: X é a fatia do catálogo, Y é a
fatia do resultado. Um eixo só, duas séries na mesma escala, mais a diagonal de
referência (onde todo produto venderia igual). É a leitura de **Lorenz**, a mesma
de que sai o índice de concentração (**Gini**) do cabeçalho.

O Gini existe porque "80/20" é a leitura de UM ponto da curva: duas lojas podem
cruzar os 80% no mesmo lugar com caudas completamente diferentes.

---

## Os quatro achados

Nenhum cabe numa coluna da tabela — todos comparam o produto com outra coisa.

| Achado                    | O que é                                                         |
| ------------------------- | --------------------------------------------------------------- |
| Armadilhas de faturamento | classe A em faturamento, fora da classe A de lucro              |
| Joias escondidas          | fora da classe A de faturamento, classe A em lucro              |
| **Cauda que puxa cesta**  | itens da cauda que só aparecem em compras acima do ticket médio |
| Capital na cauda          | quanto do estoque está imobilizado em produtos classe C         |

O terceiro é a defesa da cauda longa e o motivo de a coluna `cesta` existir:
cortar um item que aparece em cestas 60% maiores que a média **não economiza o
que ele custa** — a cesta inteira vem junto. Sem esse número, "classe C" vira
sinônimo de "cortar", e a decisão sai errada.

---

## Onde se lê "bom ou ruim" (07/09/2026)

A tela media bem e **explicava mal**: dava para ver quanto cada produto pesa, não
se ele é bom. As cores das classes não ajudavam, e não é defeito delas — A/B/C é
escala **ordinal**, diz "mais" e "menos", nunca "melhor" e "pior". Um classe A
pode ser exatamente o item que ocupa prateleira sem pagar por ela.

O juízo mora no **cruzamento das duas classificações**, que existia só na matriz,
longe da lista. Ele virou a coluna **Leitura** da tabela, com o vocabulário de cor
do sistema (`@/lib/bi-tone`) e ícone junto:

| Leitura                   | Tom       | O que fazer                                |
| ------------------------- | --------- | ------------------------------------------ |
| Motor da loja             | verde     | não pode faltar                            |
| Lucra mais do que aparece | verde     | mais espaço na loja, mais estoque          |
| Fatura mais do que lucra  | âmbar     | rever preço ou custo antes de comprar mais |
| Coerente                  | neutro    | nada de especial                           |
| **Cauda**                 | **cinza** | ver a coluna cesta ANTES de cortar         |

A cauda não é vermelha de propósito. Pintá-la de vermelho é o empurrão para a
decisão que esta tela existe para evitar: o item de classe C que aparece em
cestas 60% maiores que a média não é erro de compra, e cortá-lo leva a cesta
inteira junto.

Junto disso: cada coluna cujo nome não se explica sozinho carrega a definição no
cabeçalho (`BiColumnHeader`), os cards A/B/C dizem **o que fazer** além de de onde
o rótulo veio, e o botão **"Como ler esta tela"** (`AbcHelp`) traz o manual com os
números que a tela mediu — não com o exemplo genérico do 80/20.

A margem passou a usar a faixa de cor da loja (`marginBand` do `packages/core`:
verde ≥ 40%, âmbar 30–40%, vermelho abaixo). Antes ela ficava verde quando o
produto era classe A de lucro, o que misturava duas informações diferentes na
mesma cor.

---

## Regras de tela

- **Período e critério vão ao servidor.** Os dois reclassificam todo mundo;
  recortar depois deixaria a classe A da tela sendo a classe A de outro recorte.
- **Célula, classe, achado e busca são locais.** Só estreitam a lista já
  classificada. Clicar de novo no mesmo alvo desfaz o recorte.
- **O achado escolhido acompanha o período e o critério** (26/12/2026). O recorte
  guarda só QUAL achado é, e os produtos saem do relatório que está na tela. Antes
  os produtos ficavam congelados no clique: trocar o período mudava o número do
  card e deixava na tabela os produtos do período anterior.
- **Prejuízo entra como zero na curva de lucro.** Um valor negativo faria o
  acumulado andar para trás, e a classe deixaria de acompanhar a ordem — um item
  pior que o anterior poderia sair com classe melhor.
- **A cor das classes é uma matiz só, em três passos.** A/B/C têm ordem: é escala
  ordinal, não identidade. Três matizes diferentes gastariam o canal de cor para
  recodificar o que o próprio rótulo já diz.
- **A curva vem amostrada em até 160 pontos.** Uma linha de 700px não ganha nada
  com mil pontos, e a resposta triplicaria; as duas pontas entram sempre.
