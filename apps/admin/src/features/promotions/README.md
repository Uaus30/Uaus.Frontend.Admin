# Módulo de Promoções (Admin)

Cadastro do preço promocional de um produto, com vigência própria. Rota
`/marketing/promocoes`, papel **Admin** (a tela expõe custo e margem item a
item, como as três telas de BI). Contrato em `PLANO-PROMOCOES.md`, na raiz do
repositório, e nos DTOs de `Uaus.Application/DTOs/Promotions`.

**Esta é a fase 1a**: cadastro e listagem. O balcão (1b), a aba Performance (2),
as artes com prompt (3) e a vitrine (4) ainda não existem.

## A regra que sustenta tudo

> **A promoção é dado; o preço promocional é DERIVADO. `products.price` nunca é
> escrito.**

Até aqui a loja fazia a relâmpago baixando o preço no cadastro e subindo de volta
depois. Duas coisas se perdiam: o "de/por" (não havia mais de onde) e a margem do
BI daquele período, que passava a mostrar o preço promocional como se fosse o
normal. Além disso, alguém precisava lembrar de restaurar.

Consequência prática: **excluir ou encerrar uma promoção não mexe no produto** —
não há o que desfazer.

## Regras de negócio

### 1. A promoção é do GRUPO, e vale para todas as variações ativas

O cartaz e a foto falam do produto, não da cor. O **percentual** respeita preços
diferentes entre variações (30% em R$ 12 e R$ 18 dá R$ 8,40 e R$ 12,60); o
**preço final** iguala todas por cima — 25 dos 894 grupos ativos tinham preços
diferentes dentro do grupo em 18/09/2026, e a prévia avisa com a faixa antes de
salvar.

### 2. Relâmpago vence Dia a Dia; duas do mesmo tipo nunca convivem

É a única precedência do domínio, e existe para o produto com preço de patamar
entrar na relâmpago de sábado **sem ninguém encerrar e recriar o Dia a Dia toda
semana**. A invariante é a constraint `ex_promotions_sem_sobreposicao`, com
`type` na chave; a checagem do serviço é a defesa primária, e é ela que devolve a
frase com a janela da promoção que colide.

Janelas que apenas se **encostam** (uma termina 11:59:59, a outra começa
12:00:00) não colidem — é o caminho "encerrar agora e emendar a próxima", que a
loja usa de verdade.

### 3. Desconto zero é válido no Dia a Dia e inválido na relâmpago

O pote de R$ 2,00 na porta já é barato de propósito: para o cliente, aquele preço
**é** promocional, ainda que nunca tenha sido mais caro. A relâmpago é o
contrário — o cartaz promete um preço, e desconto zero ali é cadastro errado.

Com preço final, a relâmpago exige um valor **menor** que o de tabela: igualar o
preço passaria pela validação de "maior que zero" e viraria cartaz prometendo o
preço de sempre.

### 4. Campo vazio não é zero

`parseAmountOrNull("")` devolve **0**, e zero é um desconto legítimo aqui. Por
isso `describeFormProblem` cobra o campo vazio **antes** de parsear: sem essa
linha, quem esquecesse de digitar salvaria uma promoção de 0% sem perceber.

### 5. A vigência é instante, e a composição não passa pelo `toISOString()`

`toISOString()` converte para UTC e, antes das 21h no Brasil, grava a promoção
começando na véspera (armadilhas 5 e 6 do `CLAUDE.md`). O dia sai de `toDateKey`
e os segundos são fixos por extremidade: `00` no início, `59` no fim — um fim às
18:00 significa "até o fim de 18:00".

A **relâmpago compõe o fim com o dia do início**. Deixar o fim sair do `endDate`
abriria a porta para uma promoção das 23h de sábado às 4h de domingo: passa pelo
teto de 24 horas e cai num dia em que a loja nem abre.

O padrão é o mesmo de `campaigns/hooks/campaignRules.ts`, repetido aqui de
propósito — são duas ocorrências, e a regra do repositório é que duas não são
duplicata. Na terceira isto sobe para o `packages/core` e campanhas migra junto.

### 6. O relógio das 18h é do site, não da vigência

A loja fecha às 18h e o site vai anunciar a contagem até lá (fase 4). A
**vigência** vai até onde o cadastro disser: se às 18h05 ainda houver fila, a
promoção continua valendo no caixa, e o preço não muda embaixo de quem já está na
loja. São dois números de propósito.

### 7. "Encerrar agora" preserva a janela

Move `validUntil` para agora em vez de desativar — desativar apagaria o período
em que a promoção realmente valeu, e a medição da fase 2 passaria a comparar
vendas contra um período que a tela não mostra. A promoção que **ainda não
começou** é desativada, porque não houve janela nenhuma.

É o primeiro passo do plano B do sábado: encerrar aqui e baixar o preço no
cadastro devolve a loja ao método antigo.

### 8. O limite é por VENDA, e o cartaz diz "por cliente"

Os dois estão certos: a loja fala com o cliente, o sistema conta o que consegue
contar. O texto de ajuda do campo diz isso com todas as letras. Quem aplica o
limite é o PDV (fase 1b) — aqui ele é só cadastro.

### 9. A prévia é calculada no SERVIDOR

`GET /Promotions/preview` devolve preço, custo, preço promocional, margem e os
avisos por variação. A conta é a mesma que vai decidir o preço no carrinho;
refazê-la na tela pouparia uma requisição e criaria a divergência clássica — a
tela prometendo um número que o balcão não pratica.

### 10. A navegação é do ROTEADOR, não do `history`

A tela deriva o que mostra de `useLocation()` do wouter, e navega por
`setLocation`. A primeira versão guardava a própria `screen` e sincronizava à
mão com `pushState` + um ouvinte de `popstate` — e faltava metade: **o wouter
navega por `pushState`, que não dispara `popstate`**. Clicar em "Promoções" no
menu estando no detalhe trocava a URL e deixava o detalhe na tela.

Salvar vai para a listagem sem deixar o formulário no histórico. Com `push`, o
voltar do navegador reabriria o formulário recém-salvo — e era isso que obrigava a
clicar duas vezes em "Voltar", porque o primeiro clique desempilhava para uma tela
igual à que estava na frente.

O "Voltar" da tela é o do navegador (23/12/2026, `lib/screen-history.ts`): devolve
à listagem ou ao produto de onde a pessoa veio pelo "Cadastrar promoção".

### 11. O horário só existe no Relâmpago

O Dia a Dia é um patamar: vale o dia inteiro. O campo some da tela, e
`buildPromotionPayload` **força** `00:00`/`23:59` — compor com o que estivesse no
formulário faria um patamar começar às 14h quando a pessoa passasse pelo tipo
Relâmpago antes de decidir, com o campo já fora da tela para ela desfazer.

### 12. A nota mede movimento; o investimento mede preço

São **duas colunas**, nunca uma. A nota responde "funcionou?" e vive na aba
Performance; o investimento responde "quanto custou?" e vive na listagem.
Fundi-los faria uma nota baixa virar ambígua — não vendeu, ou vendeu caro
demais? — e daria nota alta a uma promoção mixuruca só por ser barata.

A nota **não vem na listagem** por um motivo concreto: ela custa cinco consultas
por promoção (a régua do dia da semana, o dia-calendário, o excedente do limite,
o saldo e o histórico). Vinte linhas por página seriam cem consultas. O
investimento sai de uma consulta agrupada para a página inteira.

### 13. A nota vem sempre com a conta aberta

O velocímetro nunca aparece sozinho: ao lado dele vão os quatro componentes com
**o que foi medido, contra qual régua e quantos pontos valeu**. Sem isso não há
como recalibrar peso nenhum depois, e a nota vira um número que se aceita ou se
ignora — o oposto do que ela existe para fazer. Os pesos vão mudar depois da
primeira temporada de promoções, e a tela precisa mostrar **o que** mudar.

Três coisas o painel **declara** em vez de afirmar:

- a régua que caiu para "todos os dias" por falta de ocorrências daquele dia da
  semana (ela é mais fraca, e esconder isso a faria parecer forte);
- os componentes que saíram da conta por falta de vendas;
- o esgotamento, que é **inferência** — a loja não guarda a série do saldo, pelo
  mesmo motivo que o giro do BI é sell-through. Importa porque muda a leitura de
  tudo: uma promoção que esgotou às 15h20 não tirou nota baixa por falta de
  apelo, tirou por falta de mercadoria.

### 14. O investimento não se subtrai do lucro

`profit` do item já está líquido do desconto. Fazer "retorno − investimento"
conta o mesmo dinheiro duas vezes, exatamente como somar o cupom ao desconto
faria. O investimento é a **explicação do buraco**, não uma segunda subtração —
e por isso a escada separa na tela o que é exato do que é estimativa.

### 15. Repetir copia tudo menos a data e o banner

A relâmpago da loja é semanal, então repetir propõe a **próxima ocorrência do
mesmo dia da semana** — copiar a data original seria cadastro condenado, e
deixá-la em branco devolveria a redigitação que o atalho existe para evitar.
Hoje conta como próxima ocorrência: a loja cadastra a relâmpago no próprio
sábado de manhã.

O banner (`showOnSite`) **não** é herdado: duas relâmpagos no banner não podem se
sobrepor, e herdar a marcação faria o salvamento voltar um 400 sobre uma caixa
que a pessoa não marcou. As **artes** também não: a validade está escrita dentro
da imagem ("SOMENTE NESTE SÁBADO"), e herdá-la publicaria no grupo de WhatsApp um
cartaz com a data da semana passada.

**A hora entra na conta do "próxima ocorrência".** O dono confere a relâmpago
depois que ela acaba — é quando a aba Performance deixa de avisar que os números
são parciais. Às 19h40 de sábado, a cópia de 14h–18h caía em hoje e nascia
"Encerrada". Pelo mesmo motivo, o cadastro **novo** recusa uma relâmpago cujo
horário de hoje já passou; a **edição** não, porque corrigir a meta da promoção
que acabou é gesto legítimo.

### 16. As artes: duas por relâmpago, e o prompt se monta na hora

4:5 (feed e grupos de WhatsApp) e 9:16 (Stories), as duas opcionais e **só em
Relâmpago** — o Dia a Dia é patamar de preço, e não vira cartaz de sábado. Trocar
o tipo para Dia a Dia limpa os slots pela mesma razão que limpa o horário: campo
sem sentido que fica preenchido é campo que alguém grava sem querer.

O arquivo sobe no **salvamento**, e não na escolha: quem abre o cadastro, anexa a
arte e desiste não deixa imagem órfã no catálogo. Proporção fora de 4:5 ou 9:16 é
**aviso, não recusa** — a loja pode ter uma arte 1:1 pronta, e travar o upload por
dez pixels seria o sistema decidindo direção de arte.

O prompt é **composto na hora e nunca guardado**: regenerar é de graça, e um texto
gravado envelheceria junto com o preço — a promoção que muda de R$ 0,99 para
R$ 1,29 na sexta teria um prompt prometendo o preço de quarta. Ele sai **editável**
porque as três artes que a loja publicou divergem entre si (duas assinam "Máximo
30", uma "Uaus!"; duas trazem endereço, uma não), e um molde rígido viraria um
parágrafo que alguém reescreve à mão toda semana.

O preço do prompt vem da **prévia**, não do percentual digitado: é a mesma conta
que vale no balcão, e montá-la aqui seria a segunda implementação do preço.

### 17. O combo: o preço é da quantidade, e o modo é o tipo de desconto

"3 esmaltes Risqué ou Impala por R$ 20" (29/09/2026). O combo escolhe **vários
produtos**, e as unidades de todos somam. "A cada N itens" é o **preço do kit**
— a sobra sai a preço normal —; "a partir de N itens" é **percentual ou preço por
unidade**, e vale para todas quando a soma chega a N. Não há campo de modo: o
modo é o tipo de desconto, e o seletor "Como vale" só troca um pelo outro
(limpando o valor, que muda de natureza — "20" não pode virar 20%).

`switchPromotionType` centraliza o que cada troca de tipo limpa: banner, horário e
artes fora da relâmpago; limite e meta ao entrar no combo (o servidor recusa os
dois ali); o preço do kit ao sair dele. O produto atravessa a troca — o escolhido
vira o primeiro do combo, e o primeiro do combo vira o produto.

Na prévia, o "promocional" do kit é o kit dividido pela quantidade (R$ 6,67), e a
tela avisa que é referência: no caixa o kit fecha no centavo, em R$ 6,67, R$ 6,67
e R$ 6,66. A regra do domínio — precedência, centavo, o que fica fora do combo —
está em `Uaus.Docs/dominio/promocoes.md`.

### 18. O banner impresso: seis quadrados por folha, nada gravado (16/10/2026)

Pedido do dono: o cartaz amarelo da gôndola — faixa vermelha "PROMOÇÃO" em
Cooper Black com sombra, nome do produto e preço em Arial Black — impresso pelo
admin, colado aos vizinhos e separado por uma linha laranja fina, a guia da
tesoura. **Quadrado de 93mm, seis por folha A4 em pé** (2 × 3), desde
20/10/2026: o primeiro era comprido (95 × 135mm, quatro por folha), e na
prateleira parecia apontar o preço para o produto de baixo (relato do dono).
Oito por folha exigiriam 70mm, com o preço bem menor. O botão "Imprimir Banner" fica na
listagem e abre uma modal com as promoções **no ar e programadas** (a de sábado
é impressa na sexta; a encerrada fica de fora, porque cartaz de promoção que
acabou só é descoberto no caixa).

- **Nada vai ao banco, e não há histórico** — decisão do dono. A folha abre numa
  **aba nova** com a caixa de impressão já na frente, e fica aberta: se a
  impressora falhar, é Ctrl+P ou o botão da própria folha, sem remontar nada. A
  modal também lembra a seleção depois de fechada, pelo mesmo motivo. É o oposto
  da etiqueta de gôndola (lote gravado, reimpressão fiel), de propósito: o banner
  é descartável.
- **O nome é editável SÓ para o papel** (`PromotionBannerDialog`), como na
  etiqueta: no cartaz cabe menos texto, e o combo chega com os nomes somados por
  " + ". Campo vazio volta ao nome do cadastro. O cadastro não muda.
- **O preço é o da listagem**, não uma conta nova (`bannerPriceOf`): o
  promocional vem do servidor. O que o banner decide é a frase — "3 por" com o
  preço do kit no combo a cada N, "A partir de N un." no combo a partir de N, e
  "A partir de" quando as variações têm preços diferentes.
- **A modal fecha ANTES de a aba abrir** (`usePromotionBanner`, achado do dono
  no primeiro uso): o `print()` da aba nova congela o processo que ela divide
  com o admin, e abrindo a aba primeiro o congelamento caía no meio da animação
  de saída da modal — o `Presence` do Radix não recebia o `animationend` e a
  modal ficava presa na tela, com o X morto (o mesmo defeito do cupom do PDV).
  Fecha, espera `waitForScreenToSettle` do pacote do cupom (teto de 400 ms) e
  abre; o Chrome aceita o pop-up por 5 s depois do clique. Pop-up bloqueado
  devolve a modal. Uma impressão em voo por vez: durante a animação o botão
  ainda recebe clique, e o duplo clique abriria duas abas ou devolveria a modal
  com um aviso falso de pop-up (o segundo `window.open` volta `null`, porque o
  primeiro consome a ativação do clique).
- **Aba nova por `blob:`, não pelo iframe do cupom** (`@/lib/promotion-banner-sheet`): o
  documento nasce inteiro, com o `print()` e o botão dentro dele — a folha já
  aberta imprime de novo mesmo com o admin fechado. O que depende do admin é
  só o F5 nela: o navegador revoga a URL `blob:` quando a aba do admin recarrega
  ou fecha. O `window.open` acontece no clique, síncrono — fora dele o
  bloqueador de pop-up segura, e a modal avisa quando isso acontece.
- **A faixa vermelha toma o topo inteiro**, de borda a borda, com o amarelo só
  embaixo dela (ajuste do dono no primeiro teste), e tem altura fixa de 20mm
  (eram 22mm no banner comprido).
  O **título é editável na modal** ("Título do banner", vazio = "PROMOÇÃO"),
  um para a folha inteira: título mais longo encolhe a fonte para caber numa
  linha, e a faixa não encolhe junto — seis faixas de alturas diferentes na
  mesma folha pareceriam seis lojas.
- **O nome tem um tamanho só, 15pt, com uma ou duas linhas** (pedidos do dono,
  20/10/2026). O campo "Nome no banner" para em 44 caracteres
  (`BANNER_NAME_MAX_CHARS`), mas quem decide se o nome cabe é a LARGURA: a modal
  mede as linhas com o canvas do navegador, na fonte e no corpo do papel
  (`createBannerNameMeasure` + `bannerNameFits`), e avisa quando o nome que vai
  sair — o digitado, ou o do cadastro com o campo vazio — passa de duas linhas.
  A terceira linha some no papel. Contar caracteres não bastava (revisão de
  20/10/2026): 30 dos 1.013 nomes de produção com até 44 caracteres ocupam três
  linhas, e "FORMA REDONDA ANTIADERENTE PRETA 24CM" perderia o "24CM". A régua do
  canvas bateu com a quebra real do navegador nos 501 nomes de produção entre
  28 e 44 caracteres. Só a palavra que sozinha não cabe numa linha encolhe.
- **A frase acima do preço começa onde o preço começa** ("3 POR" alinhado à
  esquerda do número, e não centrado sobre ele), num bloco centrado no banner.
- **O preço usa o espaço da loja de até R$ 30**: no máximo dois dígitos (mesmo
  o kit do combo fica abaixo de 100), então os corpos de verdade são 140pt (um
  dígito) e 108pt (dois) — "29,90" ocupa ~82mm dos 85 úteis. Três dígitos ou
  mais têm corpos menores só por garantia.
- Conferido numa folha de amostra no navegador em 20/10/2026: nomes de uma e de
  duas linhas, um de 57 caracteres (cortado), "3 por", "A partir de" e preços de
  7,49 a 29,90.
- **A folha copia o desenho das etiquetas** (medidas em mm, vizinhos dividindo
  UMA linha de corte, paginação por `.page`), e é duplicata consciente: razões
  de mudar diferentes. Uma diferença de propósito: a grade começa no **canto
  superior esquerdo**, e não centralizada — com um ou dois banners, eles saem
  no alto do papel e a sobra fica inteira embaixo.

### 19. A listagem abre nas vigentes, e as ações moram num menu (10/12/2026)

Pedidos do dono:

- **Situação:** a listagem abre em "No ar e programadas" — a encerrada e a
  inativa saem da vista, porque com o tempo eram a maior parte da lista. "Todas
  as situações" as traz de volta, que é como se acha a promoção do sábado
  passado para repetir. O filtro é do **servidor** (`onlyCurrent` em
  `GET /Promotions`): a paginação é dele, e filtrar a página no front deixaria
  página com duas linhas e total que não bate. O antigo "Só ativas" saiu — as
  vigentes já são ativas.
- **Menu ⋮ em toda largura:** "Gerar banner", "Repetir promoção", "Encerrar
  agora" e, depois de uma linha, "Excluir". Os ícones soltos do computador só
  se explicavam pelo `title`, e um quarto não caberia sem virar adivinhação.
- **"Gerar banner"** abre o **banner de destaque** do catálogo de divulgação —
  a mesma janela do menu de Produtos — já no tipo **promocional**, cujo título
  padrão passou a ser **"SUPER PROMOÇÃO"**. Só aparece na promoção **no ar**: o
  promocional imprime o preço de agora, e a programada ainda não mudou preço
  nenhum (a janela recusaria). O banner impresso da gôndola (regra 18) continua
  com "PROMOÇÃO".

## Estrutura

- `promotion-route.ts`: os três caminhos numa entrada de rota só (`matchPath`),
  pelo mesmo motivo de `PRODUCTS_MATCH_PATH` — entradas separadas desmontariam a
  listagem ao abrir o cadastro.
- `hooks/promotionRules.ts`: regra pura — instantes, situação, validação, payload.
- `hooks/usePromotions.ts`: listagem, filtros, navegação e as duas ações de linha.
- `hooks/usePromotionEditor.ts`: formulário, prévia e gravação.
- `components/PromotionsTable.tsx`: listagem, com a confirmação nomeando o produto.
- `components/PromotionEditorScreen.tsx`: cadastro/detalhe em TELA (não modal) —
  a URL é compartilhável e a aba Performance da fase 2 precisa do espaço.
- `components/PromotionPricePanel.tsx`: o efeito no preço, ao lado do formulário.
- `components/PromotionComboFields.tsx`: os produtos, o modo, a quantidade e o valor
  do combo.
- `components/ProductGroupPicker.tsx`: busca do produto, reusando `useGetProductTable`.
- `components/PromotionSituationBadge.tsx`: cor **com** ícone e palavra, nunca só cor.
- `components/PromotionPerformanceTab.tsx`: a aba Performance — nota (relâmpago)
  ou totalizadores (dia a dia), a escada de reais, quem saiu junto e o histórico
  do produto.
- `components/PromotionScorePanel.tsx`: o velocímetro com os quatro componentes
  abertos. O medidor vem do `packages/ui` (`ScoreGauge`), compartilhado com o
  desempenho de produtos — feature não importa de feature.
- `components/PromotionInvestmentPanel.tsx`: a escada de reais, com o exato e o
  estimado separados.
- `hooks/promotionPrompt.ts`: o texto do prompt da arte — função pura, sem rede.
- `hooks/promotionArtRules.ts`: a proporção esperada de cada arte e o aviso.
- `hooks/usePromotionArtwork.ts`: escolher, tirar e subir as artes.
- `components/PromotionArtworkPanel.tsx`: os dois slots, com o botão "Prompt".
- `components/PromotionPromptDialog.tsx`: o prompt editável, com copiar e a foto
  de capa para anexar.
- `@/lib/promotion-banner-sheet.ts` e `@/lib/promotion-banner.ts`: a folha A4 dos
  banners (HTML em string, como a etiqueta), a abertura da aba de impressão e as
  regras do papel (título, nome em duas linhas, cópias). Moravam aqui até
  04/12/2026, quando a aba Promocional das Etiquetas passou a imprimir o mesmo
  banner para qualquer produto — feature não importa de feature.
- `hooks/promotionBannerRules.ts`: o que vale um banner e a frase do preço —
  função pura.
- `hooks/usePromotionBanner.ts`: a modal "Imprimir Banner" — a consulta (só com
  ela aberta), a seleção que sobrevive ao fechar e o clique que abre a aba.
- `components/PromotionBannerDialog.tsx`: a modal, componente puro.

## O que NÃO está aqui

- **Etiqueta, de/por e banner na vitrine** — fase 4.
- **Geração da imagem pela IA dentro do admin** — decisão do §13 do plano: o
  prompt é sugerido, a arte é feita fora e volta por upload.

## No celular (06/10/2026)

- **Listagem:** abaixo do `lg` fica o produto, com tipo, desconto, preço,
  vigência e situação embaixo do nome, e as ações num menu ⋮ com os nomes por
  extenso — os três ícones só se explicavam pelo `title`, que o toque não tem.
- **Editor:** o Salvar sai do topo (onde espremia o título em ~170px) e fica
  numa barra presa ao pé da tela. Na prévia de preço, o preço de antes vai para
  baixo do nome da variação, para a Margem — a decisão — ficar na vista.

## Cadastro novo com o produto escolhido (20/12/2026)

`/marketing/promocoes/nova?produto=<id>&nome=<nome>` abre o cadastro com o produto já selecionado — é o "Cadastrar promoção" do menu de ações do produto (`promotionCreateForProductPathname` / `promotionProductFromSearch`, em `promotion-route.ts`). Lido uma vez no `useState` do `usePromotionEditor`, só no cadastro novo; sem o nome na URL, o seletor se completa com o nome da prévia. Com promoção valendo, o menu abre o detalhe dela em vez disso.
