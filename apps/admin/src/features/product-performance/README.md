# BI › Desempenho de Produtos (`features/product-performance`)

Os extremos do catálogo em três listas — os melhores, os que vendem mal e os
parados — e a decisão que cada produto está pedindo.

Rota: `/bi/produtos` (`pages/product-performance.tsx`). A resposta traz custo,
lucro e margem item a item.

Dados: `packages/api-client/src/hooks/product-performance.ts`. São **dois
caminhos para o mesmo relatório**:

| Endpoint                         | Quando                   | Medido em 13/09/2026 |
| -------------------------------- | ------------------------ | -------------------- |
| `GET /ProductPerformance/ultima` | período padrão (90 dias) | ~340 ms              |
| `GET /ProductPerformance`        | qualquer outro período   | ~1.190 ms            |

O primeiro lê a **apuração diária guardada** (tirada às 19h pelo worker do
backend); o segundo calcula ao vivo. A conta é a mesma dos dois lados — a
apuração é produzida pelo mesmo serviço —, então eles **não podem divergir por
implementação, só por idade**. É por isso que a tela mostra uma tarja dizendo de
quando é a foto (`snapshotAt`) ou "ao vivo", em vez de esconder a diferença:
quem acabou de receber uma entrada precisa saber que o saldo é o de ontem às 19h
antes de mandar queimar alguma coisa.

**Só o preset de 90 dias usa a foto**, porque é a janela que o worker apura.
Trocar para 30 dias muda as réguas da loja e reclassifica todo mundo — não há
foto que sirva.

A lista **inteira** de cada tabela sai por outro par, com a mesma divisão:
`GET /ProductPerformance/ultima/lista/{Best|Worst|Stalled}` e
`GET /ProductPerformance/lista/{...}?startDate&endDate` (ver "Baixar a lista
completa", abaixo).

---

## O que ela responde que a curva ABC não responde

A curva ABC ordena por peso: **quem não vendeu não entra nela**, porque não há o
que acumular. Só que o produto que não vendeu e tem prateleira ocupada é
justamente o que custa dinheiro todo mês — medido em 07/09/2026, eram **390
produtos e R$ 9.653** parados, quase um terço do capital em estoque da loja.

Por isso o universo aqui é outro: **vendeu no período _ou_ tem saldo em casa**.
É essa diferença que faz existir uma lista dos piores.

A pergunta da tela é a seguinte à do ABC: não "quanto este produto pesa", mas
**"em qual produto eu mexo, e no quê"**.

---

## A nota mede só a venda (desde 04/12/2026)

Média ponderada de três componentes, cada um de 0 a 100, **medidos contra a
loja no período** — e não contra um alvo escrito à mão:

| Componente | Peso  | Régua                                  |
| ---------- | ----- | -------------------------------------- |
| Margem     | 35,7% | a margem média da loja                 |
| Resultado  | 35,7% | o lucro médio por produto que vendeu   |
| Constância | 28,6% | 60% das semanas do período (alvo fixo) |

Os pesos são a proporção calibrada original (25/25/20) renormalizada para somar
um; a tela mostra uma casa decimal porque, arredondados para inteiro, eles
somariam 101%. O backend ainda calcula e manda as parciais de **giro, capital e
liquidez**, com peso **zero** — a tela esconde da conta o que não pesa, para o
produto não parecer punido por elas.

**Por que o estoque saiu da nota.** Até 03/12/2026 ela tinha seis componentes,
e três deles (giro 22%, capital 16% e liquidez 12% — quase metade do peso)
olhavam o saldo. Um produto que vendia uma peça e esgotava ganhava cerca de 50
pontos só por ter zerado a prateleira: na apuração de 03/12/2026, **127 dos 352
`Destaque` estavam esgotados, e 113 deles tinham vendido de uma a três peças**.
Do outro lado, quem nunca vendeu tirava nota acima de zero por prender pouco
dinheiro — o que o dono leu como "a nota nunca é zero". O estoque continua na
tela, mas como o que é: **ação** (repor, queimar), **capital em risco** e a
**lista dos parados**, não nota.

A **constância** é a única com alvo fixo, e é deliberado: numa loja de
variedades a maior parte do catálogo vende em uma ou duas semanas do trimestre, e
a média da loja arrastaria o alvo para tão baixo que "vendeu uma vez" viraria
nota cheia. O que se quer saber é se dá para **repor por média**.

**Parado tira zero.** A nota mede venda, e não houve. Com isso ela deixou de
servir para ordenar os parados entre si — e eles ganharam lista própria.

---

## As três listas

| Lista                          | Quem entra                       | Ordem                                          |
| ------------------------------ | -------------------------------- | ---------------------------------------------- |
| **Os 100 melhores**            | vendeu no período                | nota, da maior para a menor                    |
| **Os 100 piores que venderam** | vendeu e não é `Destaque`        | nota, da menor para a maior                    |
| **Parados**                    | não vendeu no período, com saldo | custo na prateleira; nunca vendeu antes; tempo |

A separação é de 04/12/2026. Antes os parados disputavam a lista dos piores com
quem vendia mal, e a tomavam inteira: **os cem piores não tinham vendido nada**,
e um produto que vendeu duas peças com margem de 12% nunca aparecia — o caso em
que preço e exposição ainda dão jeito. Na apuração de 03/12/2026 eram **423 que
vendem mal** (R$ 10,8 mil de custo) e **401 parados** (R$ 11,3 mil, 249 deles
nunca vendidos, R$ 6,7 mil).

A tela mostra a nota com **uma casa decimal**: é ela que torna a ordem legível
entre notas vizinhas.

**Os parados têm colunas próprias** (`StalledRow`): custo parado, estoque,
margem de entrada, **sem vender** ("nunca vendeu", ou há quanto tempo saiu a
última peça, com o tempo de casa embaixo) e ação. Nota, vendidos, faturamento,
lucro, giro e "dura" seriam zero ou "sem giro" em todas as linhas.

**Capital em risco** = custo na prateleira × (100 − **nota de venda**) / 100 +
prejuízo já realizado. Só aparece na lista dos piores, onde responde **quanto**
depois que a ordem respondeu **quem**. A nota de venda ainda inclui o giro — é
a que diz se o dinheiro está saindo —, então ela não é a nota da tela.

- **Produto `Destaque` nunca entra** na lista dos piores, por mais estoque que
  tenha. O dinheiro dele continua contado no KPI de capital em risco.
- **Prejuízo entra em reais**, não como nota negativa: as parciais são de 0 a
  100 e a média precisa continuar sendo lida como percentual.

### A comparação, lado a lado

Três lados: os cem melhores, os cem piores que venderam e **todos** os parados
— este soma a lista inteira, e não as cem primeiras, porque cortar em cem
mostraria metade do dinheiro sem venda. Cada lado diz quanto do capital em
estoque prende e quanto do lucro devolve.

---

---

## Ordenar clicando na coluna

`lib/ranking-sort.ts`. Nos melhores e piores respondem ao clique **Produto, Nota,
Em risco, Vendidos, Faturamento, Margem, Estoque e Dura**; nos parados,
**Produto, Custo parado, Estoque, Margem e Sem vender**. Clicar de novo inverte.

- **A ordenação é local**, sobre as cem linhas que já chegaram classificadas.
  Pedir outra ordem ao servidor traria outras cem linhas e trocaria o conjunto
  debaixo do leitor: quem clica em "Em risco" quer o dinheiro **dos cem piores**,
  não os cem maiores capitais em risco da loja.
- **O desempate é a posição de origem.** É o que faz "Nota" na direção padrão
  devolver exatamente a ordem que o servidor numerou, inclusive entre linhas de
  mesma nota — que o servidor já desempatou por capital em risco e por nome.
- **A coluna `#` continua sendo a posição por nota**, mesmo com a tabela ordenada
  por outra coisa. É informação: um `#47` no topo da ordem por estoque diz que
  aquele produto não está entre os piores, mas é o que mais ocupa prateleira.
- **Cada valor ordena pelo número que a célula mostra.** Duas exceções, e as duas
  são leitura da própria célula: em "Dura", `esgotado` vale zero (já acabou) e
  `sem giro` vale infinito (não acaba nunca); em "Margem", quem não tem nem
  margem realizada nem de entrada mostra "—" e vai para o fim nas duas direções
  — "não se aplica" não é 0%. Em "Sem vender", **nunca vendeu** vale infinito e
  abre a lista: é o caso mais grave, não o de zero dias.

---

## Baixar a lista completa

Cada tabela tem um botão **"Baixar lista completa (N)"**, com N = o tamanho da
lista no servidor (`listSizes`), não as cem da tela. Pedido do dono em
04/12/2026, quando eram 401 parados.

- **A lista é pedida no clique** (`hooks/usePerformanceExport.ts`), e não tirada
  da memória: a tela só tem as cem primeiras.
- **Mesma origem da tela.** No período padrão sai da mesma apuração
  (`/ultima/lista`); em outro, do cálculo ao vivo com as mesmas datas. Misturar
  faria a planilha discordar da tela que a gerou.
- **Ignora a busca e o card em foco.** "Lista completa" com linhas tiradas por um
  recorte esquecido seria a planilha mentindo em silêncio.
- **A planilha** (`lib/export-performance.ts`) leva número como número e
  percentual como fração, para o Excel somar e filtrar; **margem vendida e de
  entrada em colunas separadas** (na tela a palavra "entrada" avisa, na planilha
  ela se perderia no primeiro filtro); "nunca vendeu" em coluna própria; e uma
  aba **Sobre** com lista, período, origem (apuração de que dia ou ao vivo) e a
  hora em que foi gerada.

---

## As quatro decisões, e a ordem entre elas

Cada produto recebe **uma só** ação (`ProductScoreRules.ActionOf`, no backend).
Duas sugestões na mesma linha não são recomendação, são menu. Produto **fora do
controle de estoque** (fim de linha, sazonal) nunca recebe "Repor": a loja já
decidiu não comprar de novo.

| Ação                    | Quando                                                             | O valor do card mede   |
| ----------------------- | ------------------------------------------------------------------ | ---------------------- |
| **Queimar estoque**     | prende dinheiro, gira abaixo da loja e o saldo dura mais de um ano | custo parado           |
| **Subir preço**         | nota ≥ 60 com margem abaixo de 30%                                 | lucro deixado na mesa  |
| **Repor**               | nota ≥ 60 e cobertura de até 21 dias (ou estoque zerado)           | faturamento do período |
| **Comprar semelhantes** | nota ≥ 60, margem ≥ 40% e giro acima do da loja                    | lucro já produzido     |

A ordem é escolhida. **Queimar** vem primeiro porque é o único caso com dinheiro
parado agora. **Subir o preço vem antes de repor**: um produto bom que vai faltar
_e_ vende com margem apertada precisa do preço corrigido antes da próxima compra
— repor primeiro compra mais do mesmo problema, e o preço maior ainda alivia a
falta.

"Queimar" não é só o produto parado. Um item que vendeu duas unidades em noventa
dias com R$ 800 na prateleira gira abaixo da loja e prende o mesmo dinheiro que o
parado; ficar de fora por ter vendido alguma coisa deixaria os casos caros sem
recomendação. O corte é **um ano de cobertura**: o esmalte com 92 unidades e oito
vendas leva 1.035 dias para acabar, tem nota 65 (margem e lucro ótimos) e sairia
como "manter" sem essa regra.

---

## Produto novo não é julgado

Quem entrou há menos de 21 dias e nunca vendeu fica **fora das três listas** —
condená-lo mandaria queimar o estoque que acabou de chegar. O KPI diz quantos
são, para a exclusão não ser silenciosa.

"Há quantos dias está na loja" é a **mais antiga** entre a data de cadastro e a
primeira entrada de lote. As duas sozinhas erram para o mesmo lado: a reimportação
de 31/08/2026 carimbou 281 produtos com a mesma data de lote, e só por ela o
catálogo inteiro pareceria ter nascido naquele dia.

---

## Regras de tela

- **O período vai ao servidor.** Ele muda as réguas da loja e, com elas, a nota
  de todo mundo. Recortar depois deixaria a nota da tela sendo a nota de outro
  período.
- **Busca, ação em foco e ordenação são locais.** Só estreitam ou reordenam as
  três listas já pontuadas. Clicar de novo no mesmo card desfaz.
- **As três tabelas ordenam separado.** O estado da ordenação vive em
  `ProductRankingTable`, e não no hook da tela: olhar os piores por estoque não
  tem por que mexer na lista dos melhores, que está respondendo outra pergunta na
  mesma rolagem.
- **O recorte por ação usa a ação gravada na linha**, e não uma lista de ids
  devolvida junto com o card. Os dois caminhos dariam o mesmo resultado hoje e
  divergiriam no dia em que a regra mudasse de um lado só — o card dizendo "23
  produtos" e a tabela mostrando 19.
- **Os cards contam a loja inteira; as tabelas mostram os cem primeiros.** Por
  isso a tabela pode trazer menos linhas do que o card anuncia, e o manual da
  tela avisa isso.
- **Venda cancelada não conta.** Ela não tirou nada da prateleira, e contá-la
  faria um produto parado parecer que girou — o erro que a tela existe para não
  cometer.
- **Cor sempre com ícone ou texto.** A paleta é a comum das telas de BI
  (`@/lib/bi-tone`); o vocabulário está em
  `Uaus.Docs/dominio/convencoes-de-interface.md`.
