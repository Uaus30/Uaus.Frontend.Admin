# Início (`/inicio`)

A tela em que o admin abre, desde 05/10/2026: uma grade de botões que leva
direto às telas do dia a dia. Pedido do dono, pensando no **celular** — no
telefone a barra lateral fica escondida atrás do botão do topo, e as telas mais
usadas moravam dois toques fundo, dentro de um grupo do menu. Desde 23/12/2026,
há a caixa **"Sugestão inteligente"**, recolhida numa linha — **abaixo da grade** desde
30/12/2026 (no topo ela poluía a tela e não estava sendo usada).

## Quem manda para cá

O caminho mora em `home-route.ts` (`HOME_PATH`), e quatro lugares o usam:

- a raiz `/` (`App.tsx`);
- o destino padrão do login, quando não há `?redirect=` (`useLoginFeature`);
- o botão da 404 (`pages/not-found.tsx`);
- o "Início" da tela de erro (`components/ErrorBoundary.tsx`).

Até 05/10/2026 os quatro levavam ao Dashboard. O Dashboard continua no menu,
logo abaixo do Início, e é o primeiro botão da grade.

## Os botões

A lista é `shortcuts.ts`, na ordem da grade. Rótulo **curto** ("Lucros",
"Estoque"), que é o nome que o dono usa e cabe em duas colunas de celular; a
descrição de uma linha desfaz a dúvida sobre qual tela ele abre.

Os botões andam em **pares de assunto**, um par por linha no celular — a ordem
é a que o dono pediu (05/10/2026):

| Linha     | Esquerda                              | Direita                                       |
| --------- | ------------------------------------- | --------------------------------------------- |
| Resultado | Dashboard (`/dashboard`)              | Lucros (`/bi/o-que-trouxe-lucro`)             |
| Cadastro  | Produtos (`/produtos`)                | Carteira (`/financeiro/painel`)               |
| Reposição | Estoque (`/relatorios/estoque-baixo`) | Compras (`/estoque/compras`)                  |
| Saída     | Vendas (`/vendas`)                    | Catálogos (`/marketing/catalogo` — o gerador) |
| Rotina    | Promoções (`/marketing/promocoes`)    | Tarefas (`/tarefas`)                          |
| Em campo  | Pesquisas (`/marketing/pesquisas`)    | Conferência (`/estoque/conferencia`)          |

Por isso a grade só tem número **par** de colunas — duas, e quatro a partir do
`lg`. Com três, os pares se separariam (Lucros numa linha, Dashboard na outra).
Botão novo entra com o seu par; um sozinho empurraria a linha de baixo inteira
uma casa e misturaria os assuntos.

Botão novo é uma entrada em `shortcuts.ts` e uma linha no teste, que confere a
lista inteira por igualdade estrita, que ela tem número par de botões e que
**todo destino é uma rota visível do `routes.ts`** — renomear uma rota sem
mexer aqui reprova o teste em vez de deixar um botão levando à 404.

## A caixa "Sugestão inteligente"

Pedido do dono (23/12/2026): uma caixa laranja, animada e feliz, com sugestões
como "coloque o produto X em promoção para recuperar o valor investido". Mostra uma
ideia por vez, com o produto (link e foto), os números que a justificam e o botão que
leva para onde ela se faz. Chamava-se "Ideia inteligente…" até 25/12/2026.

**Nasce recolhida** (pedido do dono, 25/12/2026): uma linha com o nome e uma lâmpada que
pulsa em brilho e tamanho; o toque abre, outro toque recolhe. Recolhida ela **não consulta nada**: a busca só sai
quando a pessoa abre. O estado é o da tela (`useScreenState`): pelo menu ela abre
recolhida, e pelo voltar, como a pessoa a deixou. A linha de abrir fica no mesmo lugar
nos dois estados, e as setas moram no pé da caixa, para não espremer o nome no celular.

**Quem decide o quê.** O servidor (`GET /StoreTips`, regras em `StoreTipRules` no
backend) escolhe até oito ideias do dia, de tipos diferentes, e manda tipo e
números. A frase é daqui: `store-tip-text.ts`, uma função pura. Tipo que esta
versão não conhece é **pulado** — a API publica antes do front, e o app instalado
pode ficar dias numa versão velha.

| Tipo              | A ideia                                  | O botão leva a            |
| ----------------- | ---------------------------------------- | ------------------------- |
| `StoppedSelling`  | vendia bem e parou: confira a prateleira | conferência do produto    |
| `PlaceTogether`   | dois que saem juntos: deixe perto        | produto                   |
| `MoveShelf`       | parado há 31 a 60 dias: troque de lugar  | produto                   |
| `Promotion`       | parado há mais de 60 dias: promoção      | cadastro com o produto    |
| `Advertise`       | vende pouco, com margem: divulgue        | produto                   |
| `NewArrival`      | novidade sem a primeira venda            | catálogo com o produto    |
| `RestockChampion` | campeão de lucro acabando: reponha       | pedido de compra começado |

**A troca** (`useTipRotation`): começa numa ideia sorteada, troca a cada dez
segundos, espera com o mouse ou o foco no cartão e para de vez quando a pessoa
escolhe à mão (setas). Para quem pediu menos movimento ao
aparelho, não troca sozinha nem anima.

**"Já fiz" e "Pular"** (`useStoreTipAnswer`, pedido do dono, 23/12/2026). A resposta
fica no servidor (`POST /StoreTips/events`): a ideia some em todos os aparelhos, por
30 dias no primeiro e 7 no segundo, e outra entra no lugar. O prazo que o aviso diz
vem na resposta, não está escrito aqui. A caixa comemora por pouco mais de um
segundo enquanto a lista nova chega, e o aviso traz **Desfazer**. A resposta vale para
a ideia, não para o produto: feito o "troque de lugar", a promoção ainda pode aparecer
quando for a vez dela.

**O histórico de uso** (pedido do dono, 23/12/2026). Além das respostas, o clique no
botão de ação também é registrado (`trackAction`), sempre com os números que estavam na
tela. É para medir depois se as ideias são usadas e se deram resultado. Se esse registro
falhar, a tela não diz nada: a pessoa já está indo para outro lugar.

**Aberta, a página não pula.** As ideias ficam todas montadas, empilhadas na mesma célula:
a altura do cartão é a da mais comprida. Carregando, sem ideia e sem rede ocupam o
mesmo cartão, com altura mínima. Só a ideia da vez baixa foto.

**O desenho muda pela largura da caixa**, não da janela (`@container`): o menu lateral
aberto tira 230px dela.

**Sem mascote.** A primeira versão tinha uma lâmpada sorridente que "falava" as ideias.
O dono tirou no mesmo dia: a caixa fica menor e com menos cara de IA. Por isso os textos
também não falam em primeira pessoa. A lâmpada de hoje é só o ícone ao lado do nome.

**As animações** (`tip-*` no `index.css`) são CSS, só `transform` e `opacity`. O
framer-motion ficou de fora: a primeira tela do celular não deve baixar uma
biblioteca de animação para piscar umas estrelinhas.

## Decisões

- **Os botões não esperam dado.** É a primeira tela depois do login, e no 4G uma
  consulta antes da grade atrasaria o primeiro toque. A única consulta é a da
  caixa de sugestões, e só depois que a pessoa a abre. Número (faturamento, reposição) é do
  Dashboard, a um toque daqui. A tela também é o destino do "Início" da tela de
  erro: por isso a caixa tem um `ErrorBoundary` só dela e, se quebrar, some e
  deixa os botões.
- **O cartão inteiro é o link.** Botão dentro do cartão deixaria área morta
  entre o ícone e o texto. Duas colunas no celular dão alvos de mais de 140px de
  lado num aparelho de 360px.
- **Uma cor por botão** (pedido do dono, 24/10/2026; até ali eram todos
  neutros, com o laranja da marca no ícone). Com dez botões iguais, achar um era
  ler os rótulos; com cor, o olho vai direto. A cor está no quadrado do ícone,
  no brilho do canto e na borda ao passar o mouse; o texto continua neutro.
  - A paleta (`tones.ts`) **não usa verde, âmbar, vermelho nem cinza**, nem os
    vizinhos que se confundem com eles: cada um já diz um estado no sistema
    (`Uaus.Docs/dominio/convencoes-de-interface.md`), e atalho não é estado — um
    "Estoque" âmbar leria como alerta.
  - Ela está em **ordem de matiz**, e dois botões que se tocam (lado a lado ou
    um embaixo do outro, nas duas e nas quatro colunas) nunca recebem cores
    vizinhas nela — azul ao lado de índigo se confunde de relance.
  - Com o 11º e o 12º botão (Pesquisas e Conferência, 11/12/2026) as dez cores
    permitidas acabaram. A cor passou a poder repetir, só entre telas do mesmo
    assunto e nunca em botões que se tocam: Pesquisas é índigo como Catálogos
    (marketing), Conferência é rosa como Compras (reposição). Botão novo sem par
    de assunto pede outra solução (outro sinal no cartão, ou abrir mão de uma
    cor de estado), não uma cor a mais.
  - Trocar a cor de um botão é trocar o `tone` em `shortcuts.ts`. O teste
    (`home-tones.test.tsx`) reprova repetição fora dos pares de assunto, cor de
    estado e vizinhos parecidos.
- **Polígonos atrás dos botões** (24/10/2026), a mesma malha da tela de entrada
  do Prisma (`components/PolygonBackground.tsx`), em laranja, violeta e
  azul-céu. Fica **fixa na janela**: presa à página, cobria só a altura dos
  botões e deixava a metade de baixo vazia no desktop. É enfeite, então não pode
  custar o primeiro toque: pausa com a aba oculta, fica parada se o aparelho pede
  menos movimento, tem de 26 a 70 pontos conforme a área, anda pelo relógio com
  teto de 60 quadros por segundo (numa tela de 120 Hz o original desenhava o
  dobro) e, sem canvas ou sem `ResizeObserver`, desenha o que der em vez de
  derrubar a tela. Os cartões são translúcidos (`bg-card/80`) mas **sem
  `backdrop-blur`**: o desfoque seria refeito a cada quadro, nos doze cartões.
