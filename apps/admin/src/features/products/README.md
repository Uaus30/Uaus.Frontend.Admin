# Módulo de Produtos (`features/products`)

Este módulo gerencia a visualização, filtragem, criação, edição e controle de histórico de produtos e suas variações. Ele é projetado seguindo princípios **AI-First** para garantir desacoplamento estrito entre UI (Aparência) e Business Logic (Regras e Chamadas de API).

---

## 📂 Estrutura de Arquivos

- `components/ProductTable.tsx`: Renderiza a listagem de produtos com paginação e edição rápida inline de PREÇO. A célula de estoque é somente leitura desde 31/08/2026 — estoque nasce de lote, e o lançamento (com custo e fornecedor) está a um clique no menu Estoque da linha.
- `components/ProductTableFilters.tsx`: Filtros da tabela (busca por texto, select de Departamento, select de Categoria e select de Status com ordenação alfabética).
- `components/detail/ProductDetailScreen.tsx`: Tela de detalhe do produto, em três abas — orquestra o formulário, as confirmações e o salvar. Substituiu a modal de edição.
- `components/detail/ProductGeneralTab.tsx`: Aba **Dados** (obrigatórios + código de barras + imagens + variações).
- `components/detail/ProductStockTab.tsx`: Aba **Estoque** (histórico de entradas do produto e lançamento simplificado).
- `components/detail/ProductSalesTab.tsx` e `hooks/useProductSales.ts`: Aba **Vendas** (as saídas do produto, uma linha por item de venda, com o olho que abre a venda inteira). Ver seção 4.9.
- `components/detail/ProductEditorDialogs.tsx`: Confirmação de exclusão de variação, fora do formulário.
- `components/detail/ProductWebImageSearch.tsx`: Liga a busca de imagem na web à galeria do produto em edição.
- `components/detail/ProductNotesAlert.tsx`: Card âmbar no topo da aba **Dados**, visível só quando o grupo tem Observações preenchida. Ver seção 4.6.
- `components/editor/`: Os grupos de campos que as abas montam — `ProductBasicInfo` (obrigatórios), `ProductPricing` (preço e status do produto simples), `ProductOptionalFields` (o bloco **Mais campos** da aba Dados, com Observações — seção 4.6 — e a última compra abaixo do estoque mínimo — seção 4.11), `ProductImageGallery` e `ProductVariationsManager`.
- `components/ProductHistoryModal.tsx`: Modal com a linha do tempo do histórico de auditoria (criação, edições e remoção).
- A regra do código de barras mora em `@workspace/core` (`packages/core/src/barcode.ts`) e o desenho das barras em `@/lib/barcode-svg` — ver itens 4.4 e 4.5.
- `hooks/editor/useBarcodeLookup.ts`: Reconhece, enquanto o código é bipado ou digitado, que ele já pertence a um produto — e carrega esse produto na tela. Ver seção 4.2.
- `hooks/editor/usePurchaseProductConflict.ts` e `components/detail/PurchaseProductConflictDialog.tsx`: o mesmo achado num cadastro vindo de compra, onde ele PARA o cadastro e leva de volta à tela de Compras. Ver seção 4.2.
- `lib/validateProductForm.ts`: Validação de preenchimento antes de gravar; devolve o mapa de erros e o primeiro campo a focar.
- `lib/pasteProductImages.ts`: Coleta e comprime as imagens coladas com Ctrl+V.
- `lib/variationNames.ts`: Nome exibido da variação (o mesmo que o backend compõe), a chave que reconhece combinação repetida e as opções do seletor da aba Estoque.
- `product-detail-route.ts`: A rota do detalhe (`/produtos/<grupo>/detalhes`), o padrão que a listagem e ela compartilham no `<Switch>` e o parser do caminho.
- `hooks/useProductDetailFromUrl.ts`: Abertura de quem chega por link — a rota, o `?id=` antigo e o `?editar=` do PDV.
- `lib/variationGrades.ts`: As grades em si — ordem, reconstrução a partir das variações, colunas de um produto já cadastrado e troca do tipo da grade.
- `components/detail/VariationGradesModal.tsx`: A modal de variações — escolhe o TIPO da grade (Cor, Estampa, Marca, Sabor, Tamanho), nunca os valores.
- `components/detail/VariationColumnsForm.tsx`: O formulário dentro dela: marca e desmarca coluna. Com a tabela vazia, confirmar cria a primeira linha — o próprio produto.
- `components/CurrencyInput.tsx`: Componente de entrada controlada formatado para moeda brasileira (R$).
- `components/ProductImagesSection.tsx`: As fotos do produto na aba Dados — capa grande e duas menores, no máximo 3 (seção 4.10): acrescentar, arrastar para reordenar e remover.
- `components/ProductImageSearchModal.tsx`: Modal para consulta, seleção, otimização e importação de imagens da internet.
- `components/ProductVariationsSection.tsx`: Tabela interativa para gerenciar variações do produto (SKUs), preços individuais e associação com grades.
- `components/VariationGradeHeader.tsx`: Cabeçalho da coluna de grade, com a troca do tipo para todas as linhas.
- `hooks/useProductTable.ts`: Gerencia o carregamento de dados da listagem, controle de paginação, busca e filtros (departamento, categoria, status — todos por padrão), e a mutation da edição rápida de preço.
- `hooks/mapProductTableRow.ts`: Traduz a linha que o servidor devolve para a linha que a tela usa.
- `hooks/useProductEditor.ts`: Centraliza o estado do formulário de criação/edição, as colunas de grade das variações, validações e persistência no banco.
- `types.ts`: Tipagens TypeScript estritas que modelam os dados de formulários, imagens locais e variações.

---

## ⚙️ Regras de Negócio Importantes

### Preço promocional na listagem e no detalhe (05/10/2026)

Com promoção valendo, a listagem mostra o promocional no lugar do preço, o de
tabela riscado acima ("De") e o selo do tipo embaixo; no combo, o preço normal
com o resumo da oferta no selo. A regra é a do `@workspace/core` (`shelfPrice`),
a lista vem de `useShelfPrice` (`@/hooks/use-shelf-price`) — uma consulta para a
tela inteira — e `useProductTable` anexa `shelf` a cada linha e variação.

- **A edição rápida continua editando o preço de TABELA** (`ProductPriceCell`):
  com promoção, o campo vai para a linha do "De", menor e riscado. O promocional é
  derivado dele; gravar o promocional ali baixaria o preço para sempre.
- **A edição rápida recusa zero** (26/12/2026, `updateProductPrice`): apagar o
  campo e sair gravava R$ 0,00, e o produto saía de graça no balcão e no site.
  Agora avisa "Informe um preço maior que zero." e a célula volta ao preço de
  antes.
- **No detalhe**, o campo continua o preço de tabela e um aviso abaixo dele
  (`ProductPromotionNotice`) diz o que o caixa cobra hoje — sem ele, quem abre o
  cadastro no sábado "corrige" o preço achando que a etiqueta está errada.

### 0. A listagem é UMA requisição — e precisa continuar sendo

A página da tabela vem pronta de `GET /Products/table` (hook `useGetProductTable`, no `packages/api-client`): grupo, categoria, departamento, produto representante, etiquetas e imagens numa resposta só. A ordenação padrão é por **ID decrescente** (mais recentes primeiro), e a tela abre com **todos os status** (pedido do dono, 19/12/2026; até ali abria em Ativo). Com o esgotado virando "Sem estoque" sozinho, o filtro antigo esconderia da listagem cada produto que acabasse. Todos os selects de filtro (Departamento, Categoria e Status) exibem as opções em ordem alfabética.

Antes do item 4.1 a tela montava a mesma linha em **cascata de quatro níveis**, cada um esperando o anterior terminar:

1. `/ProductGroups` paginado — a página de grupos;
2. `/Products?productGroupId=` — **uma requisição por grupo**;
3. `/ProductTags?productId=` e `/ProductImages?productId=` — **duas por produto**;
4. `/Images/{id}` — **uma por imagem distinta**.

Mais os três catálogos completos (departamentos, categorias, etiquetas), baixados inteiros só para escrever dois nomes por linha. Contando por leitura do código, com 20 grupos por página:

| Cenário                                  | Antes                       | Depois |
| ---------------------------------------- | --------------------------- | ------ |
| 20 grupos simples, 1 imagem cada         | 5 + 20 + 40 + 20 = **85**   | **2**  |
| 20 grupos com 3 variações, 1 imagem cada | 5 + 20 + 120 + 60 = **205** | **2**  |
| Idas e voltas em série antes da 1ª linha | **4**                       | **1**  |

(as duas de hoje são a página da tabela e o catálogo de status, que é compartilhado e fica 5 min em cache)

Como cada endpoint filtrava por **um id de cada vez**, não havia conserto possível só no navegador — daí o endereço agregado no backend. `useProductTable.test.tsx` conta as chamadas de `fetch` de verdade e falha se a cascata voltar: uma cascata reintroduzida não quebra nada visível, a tela só volta a levar segundos para abrir.

**Quem representa a linha.** A tabela lista GRUPOS e mostra o produto de **maior id** do grupo. Não é escolha estética: é o que o front já exibia (`/Products?productGroupId=` vem ordenado por id decrescente e ele pegava o primeiro). Trocar o critério mudaria a variação exibida — e o preço editado inline — em toda linha de grupo com variações.

**O ESTOQUE da linha é a soma do grupo, não o do representante (12/09/2026).** O resto da linha continua sendo do representante — preço e status não se somam, e é isso que o rótulo "VARIAÇÕES" avisa. O estoque soma porque a pergunta "quanto tenho deste produto?" é do grupo: como o representante é o de maior id, logo depois de converter um produto simples em produto com variações ele é a variação recém-criada e zerada, e a listagem dizia **0 un** de um grupo com três unidades (relato de produção, grupo 168).

**A linha ABRE e mostra as variações (12/09/2026).** O rótulo "VARIAÇÕES", que já existia como aviso nas colunas de preço e estoque, virou botão: clicando, entra embaixo da linha uma tabela recuada — somente leitura, sem menu de ações — com nome composto, departamento, preço, estoque e status de cada variação (`ProductTableVariations`). Categoria e etiquetas ficaram de fora a pedido do dono: a categoria é do grupo e repetiria a linha de cima, e a etiqueta quase nunca distingue uma variação da outra.

As variações vêm **na mesma resposta** de `GET /Products/table`, e abrir não vai ao servidor: o agregado já carregava todos os produtos do grupo para eleger o representante — ele só descartava o resto. Uma requisição por linha aberta seria a cascata de volta. O catálogo cabe: o grupo com mais variações da loja tem oito, e a média é 1,2 (medido em produção).

**Nome do grupo × nome do produto.** A linha exibe `name` (do grupo) e guarda `productName` (do produto) à parte. A edição rápida de preço faz `PUT /Products` e tem que devolver `productName`; mandar o nome exibido renomeia o produto silenciosamente, com registro no histórico, e o nome errado vaza para o cupom e para o PDV.

**Invalidação.** A tabela é uma query só, sob `["products","table", params]`. Quem salva, exclui ou reordena invalida `RESOURCE_KEYS.products` — o prefixo do recurso alcança a tabela. Invalidar a chave errada não quebra nada: compila, roda, e a célula mostra o valor antigo depois de salvar.

**Virtualização: avaliada e descartada.** O seletor oferece 20 (padrão), 50 e 100 linhas por página. Só o último passa da faixa em que virtualizar compensa, e cada linha carrega menu de contexto, dropdown e hover card em portal — que virtualização quebra de formas difíceis de perceber. Sem a cascata, o custo de uma linha voltou a ser só render. Se o seletor um dia oferecer 500, refaça a conta.

### 1. Produto Simples vs. Produto com Variações

- **Produto Simples**: Possui preço, estoque e status definidos no próprio produto principal.
- **Produto com Variações**: O produto principal funciona apenas como um "Grupo de Produtos" (`ProductGroup`). O preço, estoque, código de barras e imagens são definidos individualmente em cada variação (SKU). É necessário ter pelo menos 2 variações cadastradas para salvar.

### 2. Grades: fixas, e definidas dentro do produto (30/08/2026)

Havia um **catálogo global** de grades, com CRUD próprio em `/grades`: para
cadastrar um produto com duas cores era preciso antes criar a grade "Cor",
associá-la à categoria e cadastrar as opções. Ninguém pagou esse preço — o banco
de dev tinha **8 grades e 99 opções cadastradas e ZERO produtos ligados a
elas**. As variações existiam mesmo assim, com a grade escrita à mão no nome
(`CHICLETE BUBBALOO [uva]`): 159 dos 162 produtos com variação.

Hoje:

- **Os tipos são fixos**: Cor, Estampa, Marca, Sabor e Tamanho (`GRADE_TYPE` no
  api-client, espelhando o enum `GradeType` do backend). Não há tela de cadastro
  de grade — o CRUD, os endpoints `/Grades` e as quatro tabelas do banco foram
  removidos.
- **"Modelo" saiu em 14/10/2026** (decisão do dono): modelo diferente é outro
  produto, com cadastro próprio. O código 3 virou **Marca** — na importação a
  grade "Modelo" guardava o rótulo de fabricante ("ORIGINAL", "CÓPIA") —, e
  sabor e estampa ganharam código próprio (o script
  `2026-10-14_variacoes_grades_marca_sabor_estampa.sql` moveu os valores).
  Marca é o que distingue a mesma peça de duas fábricas, cada uma com o código
  de barras da sua embalagem.
- **A ordem das opções é alfabética** na modal e no cabeçalho da coluna
  (`GRADE_TYPES_ALPHABETICAL`). A ordem do NOME composto é outra e fixa
  (`variationGrades.ts`): Cor, Tamanho, Sabor, Estampa e Marca.
- **Excluir a variação que deixa o produto com uma só o transforma em produto
  simples** (14/10/2026): o servidor tira a grade e põe o valor no nome ("BOLA
  [AZUL]" vira "BOLA AZUL"), e a tela reabre o produto pelo servidor
  (`onBecameSimple`). Antes o grupo ficava "com variações" e uma variação, e o
  editor — que exige duas — recusava qualquer salvamento.
- **Os valores pertencem ao produto.** "Cor" pode ter duas opções aqui e cinco
  no produto vizinho, sem que os dois disputem um cadastro comum. É o que o
  desenho antigo não permitia sem criar uma grade por combinação.
- **A modal `VariationGradesModal`** marca só o **tipo** da grade. Não há campo
  de valores: a coluna entra em branco e o valor de cada
  variação é digitado na tabela (`aplicarGradesNasLinhas`).
- **A tabela nasce com o próprio produto** (12/09/2026). Confirmando a modal num
  produto que ainda não tem variação, a primeira linha é o produto da tela — com
  o `id` dele, para o salvar ATUALIZAR esse produto em vez de criar um irmão e
  deixar o original como variação sem grade no mesmo grupo. As demais linhas
  entram pelo "Acrescentar variação".
- **Reabrir a modal mostra o que o produto já tem.** As grades são reconstruídas
  das próprias variações (`gradesDasVariacoes`), e não de estado guardado à
  parte — o formulário é remontado por `key` a cada abertura.
- **Combinação repetida é bloqueada no salvamento** (`chaveDaCombinacao`, que
  ignora ordem e caixa). O NOME deixou de servir de critério: ele é o mesmo em
  todas as variações. A validação de preenchimento também exige valor em toda
  grade que o grupo usa, pintando a célula `grade-<tipo>-<key>` da linha — o
  nome da variação NÃO é validado, porque é derivado e a coluna é somente
  leitura.

#### A galeria abre nos DOIS ramos (12/09/2026)

`openDetail` carrega as fotos **fora** do `if (hasVariations)`. Dentro do ramo
com variações havia um `setImages([])`, resto de quando a foto pertencia ao SKU
e a galeria da tela era a do produto simples. Ele fazia duas coisas, e só uma
aparecia:

1. **A tela de detalhe abria sem foto** em todo produto com variação — a
   listagem mostrava, porque lê o catálogo do grupo.
2. **O primeiro Salvar apagava a galeria do grupo.** O
   `PUT /ProductGroupImages/{id}` grava a lista INTEIRA: lista vazia é ordem de
   apagar. Sem erro, sem aviso, e a vitrine perdia a capa.

O produto que chega no `openDetail` já traz as fotos do grupo (o
`buildProductCollections` resolve `images` por `productGroupId`), de qualquer
variação — são as mesmas. O teste de regressão está em `useProductEditor.test.tsx`
e cobre as duas metades: a galeria aberta e o `syncProductGroupImages` chamado
com a foto que já existia, em vez de `[]`.

#### O estoque de um produto que ganhou variações (12/09/2026)

O produto simples que vira variação **leva o estoque junto** — ele continua sendo
o mesmo produto, com o mesmo id e os mesmos lotes. Só que o saldo fica todo na
variação mais antiga, e as novas nascem zeradas. Duas telas escondiam isso e
faziam parecer que o estoque tinha sumido (relato do grupo 168, em produção):

- **A tabela de variações não mostrava saldo.** Agora tem uma coluna
  **ESTOQUE, somente leitura**: estoque é a SOMA DOS LOTES do produto
  (`stock_lots`), mexida por entrada, venda, baixa e contagem — número digitado
  ali seria apagado no próximo recálculo do backend, sem erro nenhum. Linha
  ainda não salva mostra travessão, não "0 un": ela não existe no banco.
- **O seletor da aba Estoque abria na variação errada.** Ele listava em ordem
  ALFABÉTICA, com o nome do produto repetido em cada opção
  ("CUECA INFANTIL CORES [G, SLIP..." — cortado no fim). Hoje `opcoesDeVariacao`
  entrega por **id crescente**, com rótulo só da configuração ("G, SLIP"), e a
  aba abre na **mais antiga** — a que carrega o estoque. A mesma ordem vale para
  a tabela da aba Dados: o servidor ordena os produtos por NOME, que é igual em
  todas as variações, então quem ordena por id é a tela.

A listagem de produtos continua mostrando o saldo do produto **representante**
(o de maior id) na linha do grupo, com o rótulo "VARIAÇÕES" — o que, logo depois
de uma conversão, é justamente a variação zerada. Somar o grupo ali está na fila.

#### A modal não cruza grades — e por que o cartesiano saiu (12/09/2026)

A modal já foi um gerador de **matriz cartesiana**: recebia os valores de cada
grade, um por linha, cruzava tudo e criava uma variação por combinação. Em
produto com variação gravada isso foi desligado em 01/09/2026 (cruzar em produto
com venda é destrutivo), e o resto saiu em 12/09/2026, por dois motivos:

1. **Em produto simples salvo, o cruzamento nunca chegava à tela.** A tabela de
   um produto sem variação está VAZIA — ele mora no `productEditor`, não nos
   drafts —, então a modal caía no caminho do cartesiano, gerava a matriz, e a
   query `products-by-group` (habilitada no mesmo instante pelo `hasVariations`)
   devolvia o mesmo produto sem valor de grade nenhum. O efeito que hidrata a
   tabela sobrescrevia o que a modal tinha acabado de aplicar: sobrava **uma
   linha só, sem coluna de grade**, com o que foi digitado descartado. É o
   relato do produto 897 em produção. A guarda está no `applyGrades` do
   `useProductEditor`: a linha criada aqui É o produto do grupo, então o grupo
   já conta como carregado (`loadedGroupId`).
2. **Duas modais no mesmo botão.** Qual delas aparecia dependia de o produto já
   ter variação gravada — coisa que não aparece na tela.

Cruzar grades em produto com venda era destrutivo por natureza:

1. **A combinação que saía do cruzamento era apagada no servidor NA HORA**,
   antes de qualquer Salvar.
2. **A combinação que entra obriga a chutar** qual variação fica com qual valor
   novo — "Cor: AZUL, VERMELHO" em três tamanhos não tem resposta certa sobre
   qual item vira azul, e o item tem código de barras e venda.
3. **O cartesiano não poupa digitação**: as combinações novas nascem sem preço e
   sem código de barras de qualquer jeito.

A coluna em branco mora nas próprias variações, como valor vazio, e não num
estado à parte: é assim que ela existe para a tabela e para a validação (o
`gradesDasVariacoes` mantém grade sem valor, e o salvamento cobra o
preenchimento de toda grade do grupo — a coluna nova sai vermelha até ser
preenchida, de propósito). Guardada à parte, precisaria ser limpa à mão em cada
caminho que fecha a tela. Por isso também o campo da tabela grava **valor
vazio** em vez de remover a grade da variação: removendo, a coluna sumiria no
instante em que a última célula fosse limpa. Valor vazio some sozinho no
salvar — o `SyncVariationValuesAsync` do backend ignora valor em branco.

#### Trocar o TIPO da grade é feito na coluna (01/09/2026)

O título de cada coluna de grade é um seletor: "Modelo" vira "Cor" ou "Tamanho"
para todas as linhas de uma vez (`trocarTipoDeGrade`, `VariationGradeHeader`).
A importação do sistema anterior trouxe centenas de produtos com a grade
"Modelo" onde o valor é cor ou tamanho, e pela modal não havia como corrigir:
desmarcar "Modelo" e marcar "Cor" apaga a coluna com os valores dentro, e as
centenas de variações teriam que ser redigitadas uma a uma. Trocando na coluna, a variação continua
a mesma — muda só o nome da grade, e a gravação acontece no Salvar como
qualquer outra edição da tabela.

O tipo já usado por outra coluna sai desabilitado: duas grades do mesmo tipo na
mesma variação não têm representação em `ProductVariationValues`, que tem uma
linha por grade. O backend acompanha sem migração — o `SyncVariationValuesAsync`
remove a grade que não veio no pedido e insere a que entrou.

#### O nome da variação não é editável

Toda variação grava em `products.name` o **nome do grupo**. O que a distingue
são os valores de grade, e o colchete é montado **na leitura**, nunca gravado —
`ProductDisplayName.Compose`, no backend. A tela mostra o mesmo formato
(`nomeExibidoDaVariacao`) para que a tabela de variações exiba hoje o nome que a
venda vai exibir amanhã.

A consequência é grande e vale saber: **todo caminho de leitura que mostra nome
de produto precisa compor** — são catorze serviços no backend, do cupom ao
inventário. Um caminho esquecido não gera erro; ele mostra três linhas idênticas
e ninguém entende por quê. Quem escrever uma leitura nova de produto usa o
`IProductVariationNameResolver`.

Os 159 cadastros antigos, que têm o colchete dentro do próprio nome, continuam
como estão: sem valores de grade não há o que compor, e o nome volta intacto.

### 2.05. A rota do detalhe (01/09/2026)

O detalhe do produto responde em `/produtos/<id do grupo>/detalhes`. O id é o do
**grupo**, que é o que a tela edita.

**A listagem e o detalhe dividem UMA entrada de rota.** O `<Switch>` do
`App.tsx` dá `key={route.path}` a cada `<Route>`; duas entradas seriam dois
elementos com chaves diferentes, e ir para o detalhe **desmontaria a página** —
voltar dele devolveria a pessoa a uma listagem recém-nascida, sem o filtro, a
busca e a página em que ela estava. Por isso a rota declara `matchPath`
(`/produtos/:id?/:secao?`, em `product-detail-route.ts`): um `<Route>` só
responde pelos dois caminhos. O menu continua apontando para `/produtos`, porque
quem o monta lê o `path`. O `products-route.test.tsx` conta as montagens
justamente para isso não regredir em silêncio.

**Quem manda no que aparece continua sendo o estado** (`editor.detailOpen`), não
a rota. A rota é o espelho: o `useProductDetailHistory` empurra, substitui e
devolve entradas conforme a tela abre e fecha, e o `useProductDetailFromUrl` é o
caminho de volta, para quem CHEGA por link.

#### As três formas de URL que abrem o detalhe

| URL                          | Quem manda                            | Como resolve                     |
| ---------------------------- | ------------------------------------- | -------------------------------- |
| `/produtos/<grupo>/detalhes` | a própria tela, link copiado da barra | direto                           |
| `?id=<grupo>`                | favorito e aba de antes da rota       | direto, e a URL vira a canônica  |
| `?busca=&editar=<produto>`   | PDV e Etiquetas                       | `getProductById` resolve o grupo |

O `?editar=` existe porque quem chama conhece o id do **produto**: o
`ProductPdvSearchDto` que o PDV e as Etiquetas usam não traz `productGroupId`.
Enquanto o backend não expuser esse campo, o link continua assim — e não é
prejuízo, porque a resolução é uma requisição só.

#### Dois defeitos que a rota resolveu

1. **O piscar.** Quem colava o link via a listagem inteira aparecer e ser
   substituída um instante depois. A página não sabia que a URL prometia um
   detalhe; agora o `useProductDetailFromUrl` devolve `resolvendo` e ela desenha
   o carregando no lugar da listagem.
2. **A espera serializada.** A busca do produto ficava atrás das SETE queries de
   catálogo, e as pesadas da lista (`getAllImages`, `getAllProductImages`) não
   têm nada a ver com descobrir qual produto abrir. Agora ela sai na montagem,
   junto com elas; só o `buildProductCollections` espera.

Junto, o `?editar=` deixou de resolver pela LISTAGEM. Ele procurava a linha na
página 1 filtrada pelo nome do grupo: termo que não trouxesse o produto para
aquela página fazia o link falhar com um toast. Resolvido no servidor, o filtro
não participa mais da abertura — o `busca` ficou só para a listagem já aparecer
filtrada quando a pessoa fechar o detalhe.

### 2.1. O salvar é UMA transação (01/09/2026)

O botão Salvar grava grupo + produtos/variações numa chamada só
(`POST /ProductGroups/save-with-products`, `saveProductGroupWithProducts` no
api-client): ou o cadastro inteiro entra, ou nada muda. Antes eram N upserts em
série — um código de barras duplicado na terceira variação deixava grupo e duas
variações salvos, com estado parcial invisível até a próxima abertura. Etiquetas
e imagens continuam como sincronizações à parte (imagem passa por upload, fora
de transação de banco): uma falha ali deixa o catálogo íntegro, só a associação
fica para refazer.

### 3. Associação de Imagens e Etiquetas (Tags)

- **A galeria é do GRUPO, não da variação** (12/09/2026). Uma só na aba Dados,
  com ou sem variações; a primeira foto é a **capa** que a vitrine, o PDV, a
  listagem e a etiqueta mostram. Antes cada SKU tinha a sua, e a capa do grupo
  saía do _representante_ (o produto de maior id) — regra impossível de prever
  ao cadastrar. O catálogo mostrou que a galeria por SKU nunca foi usada: 707
  produtos com foto e 707 associações, **uma foto por produto**, sem ordenação e
  sem principal escolhida.
- Ordenação por drag-and-drop; a primeira é a capa.
- **Etiquetas continuam por variação** (`syncProductTags`, uma chamada por SKU);
  a galeria vai numa chamada só, `syncProductGroupImages`, com a lista final de
  ids na ordem da tela. Era um CRUD em série (`/ProductImages`) até 12/09/2026 —
  um DELETE por foto removida, um POST por nova e um PUT por reordenada —, e uma
  falha no meio deixava a galeria pela metade, com outra capa na vitrine.

### 4. A tela de detalhe e suas três abas (30/08/2026)

O cadastro era uma **modal** sobre a lista. Virou tela, com abas, porque a modal
cobrava dois pedágios no fluxo mais comum da loja — cadastrar o produto e lançar
o que chegou dele:

- os campos opcionais (**Descrição**, **Etiquetas**, **Estoque mínimo/atual** e
  **Visibilidade**) ficavam atrás de um botão de olho que nada na tela
  anunciava. Quem não conhecia o ícone nunca marcava "exibir no site", e o
  produto não aparecia na loja sem ninguém entender por quê;
- o estoque ficava a uma navegação de distância (a listagem de entradas, com
  `?productId=`), que tirava a pessoa de dentro do cadastro.

As abas separam por **frequência de uso**, não por assunto:

| Aba           | O que tem                                                                                                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dados**     | Código de barras, nome, departamento, categoria, último custo e estoque atual (só leitura), preço, status, **Mais campos** (os opcionais, seção 4.11), as fotos (seção 4.10) e as variações. |
| **Estoque**   | Histórico de entradas do produto e o lançamento simplificado. Ver abaixo.                                                                                                                    |
| **Vendas**    | As saídas: cada venda que levou o produto, da mais recente para a mais antiga, com o olho que abre a venda inteira. Seção 4.9.                                                               |
| **Histórico** | O histórico completo do grupo — o mesmo da modal do menu da listagem (`ProductHistoryTimeline`).                                                                                             |

Regras que valem a pena conhecer antes de mexer:

- **A troca é de RENDERIZAÇÃO, não de rota.** `pages/products.tsx` mostra a
  tela no lugar da listagem quando `editor.detailOpen` está ligado. A lista fica
  montada por trás com filtro, página e busca intactos, e voltar devolve a
  pessoa exatamente onde ela estava. Uma rota `/produtos/:id` remontaria a
  listagem do zero a cada volta e obrigaria a reescrever o link direto do PDV
  (seção 5) sem devolver nada em troca.
- **O `<form>` envolve as três abas.** O salvar do cabeçalho vale de qualquer
  aba, e trocar de aba com alteração pendente não perde nada. As modais são
  portais do Radix e ficam **fora** do form — o lançamento de estoque tem
  `<form>` próprio, e aninhar os dois seria HTML inválido.
- **Salvar e Avançar, no topo e no rodapé.** São duas intenções diferentes:
  terminar o cadastro e continuar nele.
  - `Salvar` grava e **continua na tela** (decisão do dono, 23/09/2026 — de
    06/09 até ali, voltava para a listagem). Quem salva quase sempre segue no
    mesmo cadastro: uma entrada, a foto, o histórico. Voltar é o botão de
    voltar.
  - `Avançar` grava e troca de aba — de Dados para Estoque, e das outras de
    volta para Dados (`PROXIMA_ABA` em `ProductDetailScreen`): o par
    "cadastrar o item e lançar o que chegou dele".
  - Os botões se repetem no rodapé (`ProductDetailActions`) porque a aba Dados
    de um produto com variações é longa. Os dois "Salvar" são `type="submit"`
    do mesmo form.
- **Enter num campo NÃO grava** (23/09/2026, `impedirEnvioPeloEnter` em
  `ProductDetailScreen`). O leitor de código de barras termina o bip com um
  Enter, e o envio implícito do navegador transformava o bip em Salvar. No
  cadastro vindo de compra, o produto nascia sem a entrada de estoque, que só se
  lança pelo Avançar. O bloqueio vale para todo campo do form, porque o bip cai
  onde estiver o foco. Não vale para a modal de entrada da aba Estoque: ela é
  portal, tem `<form>` próprio e o Enter dela continua enviando.
- **No campo de dinheiro, o Enter entrega o valor antes do envio** (26/12/2026,
  `CurrencyInput`). O Enter envia o formulário sem tirar o cursor do campo, e o
  valor só saía dali no blur: a entrada de estoque confirmada com Enter gravava o
  preço ANTERIOR. Numa conta (`=17,99*2`), o primeiro Enter só resolve e mostra o
  resultado; o segundo envia.
- **O ponto do campo de dinheiro é lido como no resto do sistema** (26/12/2026):
  "1.500" é mil e quinhentos e "10.50" é dez e cinquenta. O `CurrencyInput` e a
  célula de preço trocavam o ponto por vírgula enquanto se digitava, e "1.500"
  gravava R$ 1,50. O campo guarda o que foi digitado (`sanitizeAmountText`), e quem
  decide é o `parseAmount` do core. O `CurrencyInput` não arredonda ("0.125" é
  doze centavos e meio), porque custo por unidade tem três casas. Dentro da CONTA
  o ponto sozinho continua decimal: `=1.500*2` dá R$ 3,00.
- **O salvar só manda o "Exibir no site" e a galeria quando a pessoa mexeu
  neles NESTA tela** (23/09/2026). A lupa da listagem, ou outra aba, pode ter
  ligado o site ou posto uma foto depois que este cadastro abriu; mandados com o
  valor antigo, os dois desfaziam a mudança em silêncio. O ponto de partida
  (`savedBaseline`, em `useProductEditor`) é o que o servidor tinha na abertura
  e é refeito a cada salvar. Omitido, o servidor mantém o interruptor; sem a
  chamada, a galeria fica como está. Mexer na galeria numa tela velha ainda
  grava a lista dela inteira: é a última gravação que vale.
- **O salvar também não regrava o preço em que ninguém mexeu** (26/12/2026,
  `lib/serverPrice.ts`). A entrada de estoque, o recebimento e outro aparelho
  mudam o preço com esta tela aberta, e o salvar o devolvia ao de quando ela
  abriu: em 17/09/2026 um produto voltou de R$ 5,00 para R$ 4,90 cinco segundos
  depois da entrada, e saiu assim numa venda. O formulário guarda o último preço
  vindo do servidor (`savedPrice`); enquanto o campo for igual a ele, o envio leva
  `keepPrice: true`, que pede ao servidor para manter o gravado. O `price` vai
  sempre junto: a API sem o `keepPrice` gravaria zero se ele faltasse.
  - A aba Estoque avisa o preço e o saldo frescos (`onFreshProduct` →
    `syncFreshProduct`), e o campo os acompanha. Preço digitado e ainda não salvo
    fica: é intenção, não cópia velha.
  - Cadastro e variação novos não têm `savedPrice`: o preço é o digitado.
- **"Último custo" e "Estoque atual" ficam acima de preço e status** no produto
  simples, só para leitura (`ProductCostAndStock`). Vêm do servidor, e não do
  formulário: a aba Estoque e a contagem mudam os dois com a tela aberta. Sem
  entrada de estoque, os dois mostram "-", e não zero.
- **Abaixo do preço, a margem sobre o último custo** (23/09/2026,
  `ProductMarginHint`). Recalcula a cada tecla: o `CurrencyInput` só entrega o
  valor no blur ou no Enter, e o `onDraftChange` dele informa o que está sendo digitado.
  Faixa e cor são as de toda tela que mostra margem (`marginBand` do core e
  `marginToneClass`). O custo vem da mesma consulta do "Último custo"
  (`useProductForEntry`), numa requisição só. **No cadastro novo vindo de uma
  compra**, enquanto a entrada não é lançada, a base é o custo unitário da
  compra (o mesmo com que a entrada vem preenchida), e o rótulo diz "sobre o
  custo da compra #N", porque o "Último custo" logo acima ainda mostra "-"
  (`resolveMarginBase`). Sem custo nenhum maior que zero, não aparece.
- **Cadastro novo trava as abas até o primeiro salvamento.** Sem id não há lote
  para lançar, venda, nota nem histórico; a aba Estoque abriria só para dizer
  "salve primeiro". Os opcionais, em "Mais campos" da aba Dados, já valem no
  cadastro novo — o salvar os grava junto. O `Avançar` da aba Dados salva e já cai em
  Estoque, que é o fluxo de quem acabou de receber mercadoria nova. O
  `handleSubmit` devolve `boolean` para o Avançar só trocar de aba depois de o
  servidor confirmar.
- **Validação reprovada traz a aba Dados para a frente.** Todo campo obrigatório
  mora lá; focar um elemento de aba fechada não faz nada, e o salvar pareceria
  simplesmente não responder.

#### O que a tela empresta do navegador (30/08/2026)

Sem rota própria, a tela pede emprestados três comportamentos de página, todos
fiados entre `pages/products.tsx` e dois hooks:

- **`?id=` na barra de endereços** (`hooks/useProductDetailHistory.ts`): abrir
  o detalhe empurra uma entrada de histórico com `/produtos?id=<grupo>`, e o id
  que nasce de um primeiro salvar entra por `replaceState`.
- **O "Voltar" da tela e o do aparelho são o mesmo passo** (mesmo hook, desde
  23/12/2026): o navegador volta uma entrada e o `popstate` fecha o detalhe. Quem
  abriu pela listagem volta para ela; quem veio de Anomalias, do ranking de lucro
  ou do recebimento de uma compra volta para LÁ. Sem tela anterior (link colado,
  aba nova), o botão mostra a listagem.
- **Com alterações não salvas, o voltar pergunta antes**, venha a pessoa de onde
  vier (`screenHistory.guardScreen`). Antes, quem chegava por link perdia o que
  digitou, porque o voltar saía da página sem passar pela confirmação.
- **`?id=` reabre o produto** (`hooks/useProductDetailFromUrl.ts`): recarregar
  a página ou compartilhar o link cai direto no detalhe — o hook busca o grupo
  no servidor (`/Products?productGroupId=`, primeiro resultado = representante)
  e abre. Não confundir com o `?editar=` do PDV (seção 5): aquele abre pela
  linha da tabela porque precisa do filtro para paginar; este busca direto,
  porque o id já é conhecido.
- **Guarda de alterações não salvas**: todo setter ENVIADO à tela passa por um
  embrulho no `useProductEditor` que marca `isDirty` (o carregamento e o salvar
  usam os setters crus, e `markClean` limpa a marca). Com a marca ligada,
  recarregar/fechar a aba dispara `beforeunload` e Cancelar/voltar abrem o
  `ProductDetailDiscardDialog`.
- **Nomes**: o estado do editor se chama `detailOpen`/`openDetail` desde a
  migração para tela — era `modalOpen`/`openModal`, herança da modal antiga.

#### A aba Estoque, em detalhe

- **É o único lugar do admin que vê entradas** desde 13/09/2026, quando a
  listagem `/estoque/entradas` e o item de menu "Entradas" saíram. A entrada é de
  UM produto desde 31/08/2026, e a listagem geral cobrava uma busca por produto
  para chegar no que interessa. Ver `features/stock-entries/README.md`.
- O item **Estoque** do menu da listagem, que abria o detalhe já nesta aba,
  saiu em 23/09/2026 (pedido do dono). A aba continua abrindo direto pelo link
  do recebimento de compra (`?aba=estoque`).
- A **contagem física** saiu daqui em 23/09/2026 e **voltou em 20/10/2026** como
  o botão **Corrigir estoque**, ao lado de "Registrar Entrada"
  (`components/detail/ProductStockCountButton.tsx`, fase 3 do plano de grupo ×
  variação). É a mesma contagem do menu da linha (seção 7), na variação que a
  aba está mostrando, e relê o saldo a cada abertura. O atalho do PDV para o
  produto sem estoque chega aqui com `?aba=estoque&variacao=<id>&corrigir=1` e
  abre a contagem sozinho, uma vez, e só se a variação pedida for do grupo.
- Lista as **notas** que trouxeram o produto (`GET /PurchaseEntries?productId=`),
  da mais recente para a mais antiga. A ordenação é do backend (data de entrada
  decrescente e, no empate, id decrescente) — a tela não reordena nada.
- A entrada que veio de uma compra leva o link **"Compra #N"** embaixo da data
  (19/12/2026), em nova aba. Antes ele só existia dentro do olho. Entrada lançada
  direto no produto, sobra de contagem e as importadas do Mais PDV não têm compra.
- A coluna de valor é o total da **nota inteira**, não o deste produto: a
  listagem de notas não quebra por item. Quantidade e custo deste produto saem
  nos detalhes, pelo **olho** da linha — que abre o espelho da nota e, com o lote
  ainda intacto, o botão de **cancelar a entrada**. Consumido o lote, o botão dá
  lugar à explicação de por que não dá mais e aponta o "Corrigir estoque".
- **Produto novo não tem aba de estoque útil**: sem id gravado não há lote para
  lançar, e a aba explica isso em vez de abrir um formulário que falharia.
- **Grupo com variações ganha um seletor de variação**, porque estoque é do SKU,
  não do grupo. A modal antiga mandava sempre a variação ativa para a listagem de
  entradas — na prática, a primeira da lista.
- O lançamento em si mora na feature de entradas
  (`features/stock-entries/hooks/useProductStockEntries.ts`), junto das regras de
  data e validação que ele compartilha com a nota completa.

#### 4.2. Código de barras já cadastrado carrega o produto existente

Bipar, digitar ou colar no campo de código de barras um código que **já
pertence a outro produto**, durante um cadastro NOVO, carrega esse produto na
tela e emite um toast âmbar de aviso.

Antes disso o operador só descobria a duplicata ao salvar: preenchia nome,
departamento, categoria, preço e foto, clicava em Salvar e recebia o
`Já existe um produto cadastrado com este código de barras!` do backend
(`EnsureBarcodeIsAvailableAsync`) — com o cadastro certo em algum lugar da lista
e o trabalho todo para refazer. O caso é comum porque bipar é justamente o
primeiro gesto de quem vai cadastrar: é assim que se descobre se o item já
existe.

O que vale a pena saber antes de mexer:

- **Só em cadastro novo.** Na edição o operador já escolheu o produto; trocá-lo
  no meio da digitação jogaria fora o que ele preencheu. Duplicata na edição
  continua sendo recusada pelo backend ao salvar.
- **Só termo todo numérico, com 8 dígitos ou mais.** É a regra do backend:
  `GET /Products?search=` decide entre buscar por código e buscar por NOME
  olhando se o termo é numérico (`IsBarcodeSearch`). Mandar "COPO" carregaria um
  produto que ninguém pediu. O 8 é o EAN-8, o menor código de verdade.
- **A comparação é de IGUALDADE, não de semelhança.** O backend filtra por
  `Contains`, então buscar `78912345678` também traz o EAN-13 que o contém.
  Quem decide é a comparação exata no cliente.
- **Espera 400ms antes de consultar.** O leitor de código não "bipa": ele digita
  caractere por caractere em milissegundos, e sem a espera um EAN-13 dispararia
  treze consultas — doze delas por prefixos que não são código de ninguém.
- **A consulta é reação a um evento, não efeito.** Num efeito, além do
  `setState` síncrono que o lint recusa, seria preciso guardar "já carreguei
  este" para não reabrir o mesmo produto a cada render.
- **Erro de rede é silencioso de propósito.** A busca é conveniência; o backend
  continua recusando código repetido ao salvar, e quem está apenas digitando não
  deve receber aviso de servidor fora do ar.

#### O cadastro vindo de uma COMPRA não troca de assunto — ele para (15/09/2026)

No caminho de recebimento de produto novo (`?compra=<id>`, seção 4.3), o achado
**não** carrega o produto na tela: ele abre o `PurchaseProductConflictDialog`,
que nomeia o produto existente e leva a pessoa de volta para
`/estoque/compras?compra=<id>` com a modal daquela compra aberta
(`usePurchaseProductConflict`).

Carregar o produto ali resolveria o cadastro e deixaria a COMPRA para trás. Ela
continua registrada como produto novo, com nome e fotos próprios; o recebimento
seguiria em frente descartando os dois em silêncio, e o vínculo entre compra e
produto teria saído de um bipe, não da escolha de alguém. Seguir sem bipar é
pior ainda: nasce o **segundo cadastro do mesmo item**, com o estoque dividido
entre os dois, duas etiquetas e duas linhas na vitrine.

Três detalhes que valem a pena conhecer:

- **É âmbar, não vermelho.** Nada foi perdido nem está sendo excluído — o
  cadastro é interrompido ANTES da duplicata. Vermelho gastaria a cor que no
  admin significa "resolva agora, isto é destrutivo".
- **Tem duas saídas**, porque há dois motivos para o código já ter dono: o item é
  mesmo o que está cadastrado (e a compra é que precisa mudar), ou o bipe pegou a
  caixa errada. "Corrigir o código" fica na tela e **limpa o campo** — deixar o
  código duplicado ali só adiaria a recusa para o salvar, e o leitor de código
  ACRESCENTA ao que já está no campo.
- **A navegação não fecha a tela antes.** Ela desmonta a página inteira; fechar no
  mesmo tick mostraria a listagem por um instante, no meio do caminho.

### 4.3. Cadastro a partir de uma compra (`/produtos?compra=<id>`, 05/09/2026)

O "Lançar recebimento" de uma compra de produto NOVO (`features/purchases`)
abre esta tela com `?compra=<id da compra>`. `useProductDetailFromUrl` lê o
parâmetro, busca a compra e chama `openDetailFromPurchase`, que abre o cadastro
**em branco e preenchido**: nome e descrição da compra, as fotos dela (as
mesmas imagens do catálogo, sem novo upload — o salvar só cria a associação), o
preço sugerido a 40% sobre o custo unitário FINAL (`suggestedPrice`, a mesma
regra da entrada) e, desde 13/09/2026, **departamento e categoria**. Desde
24/09/2026 vem também o **código de barras** digitado na compra — e, como ele
chega sem ninguém digitar, `openDetailFromPurchase` dispara a mesma consulta do
bipe: se outro cadastro ficou com o código entre a compra e o recebimento, o
achado cai na modal de conflito da seção 4.2 antes do salvar, e não na recusa
genérica do backend. Sobram as variações.

A categoria vem de `purchase.categoryId`, que virou campo obrigatório da compra
de produto novo justamente para isto: quem escolhe está olhando para o anúncio do
fornecedor, e não com a caixa aberta na mão. O **departamento** não viaja na
compra — sai da categoria pelo catálogo (`categories.departmentId`), como em todo
lugar que mostra os dois selects.

O que a compra sabe fica no `purchaseContext` do editor enquanto a tela está
aberta, e é ele que fecha o ciclo:

1. salvo o produto (Salvar ou Avançar), a aba Estoque recebe `entryPrefill` —
   fornecedor, quantidade, custo unitário, o total pago (`paidTotal`, desde
   26/12/2026) e, desde 24/09/2026, o nº da nota da compra — e a modal de lançamento
   **abre sozinha** assim que o produto carrega (`useProductStockEntries`,
   ajuste durante o render, uma vez por compra). Com o total pago, a modal confere
   se a entrada fecha com a compra e pergunta quando não fecha (seção 2 de
   `features/stock-entries/README.md`);
2. gravada a entrada, `onEntrySaved` chama `completePurchaseReceipt`, que faz o
   `POST /Purchases/{id}/mark-received` com o produto e a entrada: a compra
   passa a Lançado. Se essa chamada falhar, a ENTRADA já está gravada e o toast
   diz para fechar a compra pela tela de Compras — não se desfaz estoque por
   causa de um vínculo.

Fechar a tela (`resetForm`) descarta o contexto: um cadastro aberto depois pela
lista não pode herdar a entrada de um pedido que não é dele. Em grupo com
variações, a entrada vai para a variação escolhida na aba Estoque.

### 4.4. A prévia e a etiqueta escolhem o formato pelo dígito verificador (07/09/2026)

> **A prévia e a etiqueta de 80mm saíram do cadastro em 04/10/2026** (seção 4.10).
> A regra abaixo continua valendo para a tela Etiquetas, que desenha os lotes
> congelados de `product_label_batch_items`.

A simbologia sai de `resolveBarcodeFormat` (hoje em `@workspace/core`): **EAN-13 ou
EAN-8 quando o dígito verificador fecha, CODE128 em todo o resto** — inclusive
para código de 13 dígitos com verificador errado.

Antes o formato vinha do comprimento (`length === 8 ? "EAN8" : "EAN13"`). Para
um EAN-13 com verificador que não fecha, a jsbarcode lança
`InvalidInputException`, a `react-barcode` engole o erro no `console.error` e
sobra um `<svg>` vazio — que, sem conteúdo, ocupa os 300x150 padrão do SVG. É
o **retângulo branco** que aparecia no lugar da prévia (produto #883,
`7896665551252`, cujo verificador deveria ser 3). A etiqueta de 80mm tinha o
mesmo defeito: imprimia nome e preço, sem barras.

Não é caso de laboratório: a importação do sistema antigo trouxe 28 códigos
assim só no banco de dev, quase todos da faixa interna `2…`, e o operador
sempre pode digitar um dígito errado.

Duas decisões que andavam juntas, e que **foram invertidas em 21/09/2026**
(ver 4.5): naquela época a tela só mudava a EXIBIÇÃO, então sintetizar um código
interno imprimiria uma etiqueta com um número que o PDV não encontraria ao bipar.
Hoje o código é **gravado**, e por isso o cadastro pode — e deve — recusar o que
não é EAN-13.

O `resolveBarcodeFormat` sobreviveu à inversão porque
`product_label_batch_items` **congela** o código impresso: reimprimir um lote de
antes da padronização ainda desenha códigos com verificador torto, e sem o
CODE128 a folha inteira sairia sem barras.

### 4.5. O catálogo inteiro é EAN-13 — e o cadastro recusa o que não for (21/09/2026)

Todo produto é gravado com 13 dígitos cujo verificador fecha. A regra mora em
`@workspace/core` (`packages/core/src/barcode.ts`), espelhada no backend por
`Uaus.Domain/Common/Helpers/Ean13.cs`; as duas precisam concordar dígito a
dígito, senão a prévia promete um código que a API não grava.

| Digitado                         | Resultado                                                 |
| -------------------------------- | --------------------------------------------------------- |
| vazio                            | `22` + sequence do banco + verificador                    |
| 13 dígitos, verificador fecha    | gravado como veio (código da embalagem)                   |
| 1 a 11 dígitos                   | `2` + zeros + número + verificador                        |
| 13 dígitos com verificador torto | **recusado**, dizendo qual seria o dígito certo           |
| 12 dígitos                       | **recusado** — quase sempre é EAN-13 que perdeu um dígito |
| 14+ dígitos, ou qualquer letra   | **recusado**                                              |

**O que mudou na tela:** a prévia desenha o código que **vai ser gravado**, não
o rascunho digitado. Campo vazio não desenha nada — a sequence vive no banco, e
inventar um número aqui mostraria um código diferente do que a API guardaria,
que era o defeito do `buildDisplayBarcode`: a etiqueta de 80mm saía com
`2000000000206` enquanto o banco tinha `0020`, e **o PDV não achava o produto**
(a busca é `Barcode.Contains(termo)` contra o valor gravado). Eram 71 produtos
nessa situação.

**Por que 12 dígitos é recusado em vez de virar código interno:** o miolo tem 11
posições, então 12 dígitos não cabem. A versão anterior truncava em silêncio e
gerava um código sem relação com o que a pessoa digitou.

**Onde cada coisa mora agora:** a regra é de domínio e foi para `packages/core`;
o desenho do SVG toca o DOM e foi para `@/lib/barcode-svg`, que `products` e
`gondola-labels` consomem sem uma feature importar da outra. O
`lib/barcode.ts` desta feature deixou de existir.

#### A etiqueta de 80mm desenha as barras aqui, não no documento de impressão (07/09/2026)

> Histórico: a etiqueta de 80mm do cadastro (`lib/barcodeLabel.ts`) foi removida
> em 04/10/2026. O motivo do SVG local vale para a tela Etiquetas.

`buildBarcodeLabelHtml` (`lib/barcodeLabel.ts`) recebe o SVG **já pronto**, de
`buildBarcodeSvg`, e escreve o markup no documento do iframe.

Antes o documento carregava a jsbarcode de `cdn.jsdelivr.net` e só chamava
`print()` no `onload`. Duas consequências, e a segunda é a que dói: com a
internet da loja fora do ar, o script não chega e a etiqueta sai **com nome e
preço e sem barras** — papel colado no produto que o caixa não consegue bipar, e
o defeito só aparece depois de impresso. As etiquetas de gôndola já usavam a
biblioteca local por esse motivo; esta ficou para trás.

A montagem do HTML está separada da impressão (`buildBarcodeLabelHtml` recebe o
gerador de barras por parâmetro) porque `window.print()` não tem teste — o que
dá para asseverar é o papel: que o SVG entrou, que não há `<script src=`, e que
sem barras ainda sai nome e preço.

### 4.6. Observações: campo de uso interno, com alerta na aba Dados (21/09/2026)

Campo de texto livre do **grupo** (`ProductGroupForm.notes`), na aba
**Opcionais**, para o que a equipe precisa anotar e não tem outro lugar para
ir — por que o preço está diferente do padrão, um combinado com o fornecedor,
uma pendência de troca.

**Por que não é a Descrição.** Description já existe e é **pública**: compõe o
`SearchText` (o que a busca do admin, do PDV e da vitrine acham) e aparece na
vitrine quando o grupo tem `showOnSite`. Um campo de uso interno precisava
nascer separado — Notes não entra na busca e **não existe** nos DTOs de
storefront nem do PDV, então a garantia de "nunca aparece lá" não depende de
nenhum filtro que alguém possa esquecer: o campo simplesmente não está no
contrato que alimenta essas duas telas.

**Preenchida, ela aparece duas vezes — de propósito.** Uma vez no formulário
(`ProductOptionalFields`, aba Opcionais, onde se digita) e outra num card
âmbar no topo da aba **Dados** (`ProductNotesAlert`), acima de todos os
campos. Uma observação que só aparece para quem pensa em abrir Opcionais é
uma observação que ninguém lê no dia a dia — o alerta existe para aparecer
onde o olho já está assim que o cadastro abre. Vazia, nenhum dos dois lugares
mostra nada: um card permanente em 90% dos cadastros sem observação vira
ruído.

**Âmbar mais forte, e não uma quinta cor.** O vocabulário deste repositório é
fixo — verde/âmbar/vermelho/cinza, `Uaus.Docs/dominio/convencoes-de-
interface.md` — e "observação interna" não é negativo nem bloqueado, então
não é vermelho. É "atenção, tem algo para saber antes de mexer": o mesmo
âmbar do resto do sistema (`ProductConferenceBanner` usa o mesmo par
borda/fundo), só que mais saturado que o de costume — pedido explícito do
dono, para separar "existe uma observação" de "existe uma observação que
muda a decisão".

### 4.7. A primeira foto pergunta se o produto vai ao site (23/09/2026)

Foto nova não liga o **Exibir no site** sozinha, e o interruptor mora na aba
Opcionais, longe da galeria. Em 06/09/2026 uma sessão subiu 175 fotos à mão e os
cadastros ficaram fora do site: dos 128 prontos e ocultos medidos em produção em
22/09/2026, 126 tinham foto daquela sessão.

Quando a galeria de um cadastro **salvo** passa de zero para uma foto com o
"Exibir no site" desligado, a tela pergunta (`FirstPhotoSiteDialog`). "Exibir no
site" liga o interruptor no formulário, e ele vai ao ar no próximo Salvar, junto
com a foto. A regra está em `hooks/editor/useFirstPhotoSitePrompt.ts`:

- pergunta só na **primeira** foto do cadastro aberto — "Agora não" vale até
  fechar a tela;
- não pergunta se o cadastro abriu com foto, nem quando a foto é trocada (tirar
  e pôr outra passa por zero, mas não é a primeira);
- não pergunta quando alguém desliga o interruptor depois de pôr a foto, nem se
  depois tira e repõe a foto: ali a escolha já foi feita;
- cadastro novo não pergunta, porque já nasce com o interruptor ligado.

**A lupa da listagem também pergunta** (seção 6; decisão do dono, 23/09/2026).
Lá a foto é gravada direto no servidor, então o "sim" também vai direto: liga só o
"Exibir no site" pela rota própria (`setProductGroupShowOnSite`), com linha no
histórico. O `PUT /ProductGroups` regravaria o grupo inteiro com a cópia que a
linha tem na memória. A regra — cadastro sem foto, fora do site e com alguma
variação Ativa ou "Sem estoque" (sem ela a vitrine não mostra o grupo, e o aviso "publicado no
site" mentiria) — mora em `hooks/useListFirstPhotoSitePrompt.ts`. O "sim" invalida
também o catálogo de grupos (`CATALOG_KEYS.productGroups`): é dele que o detalhe
aberto por link lê o interruptor, e velho ele faria o próximo Salvar tirar o
produto do site.

**O cadastro novo que veio de uma compra não salva com o estoque congelado**
(`ProductDetailScreen.salvar`). Ele só termina com a entrada, que a conferência
recusa: salvo agora, o produto nasceria sem estoque e a compra, ainda sem
vínculo, mandaria criar o cadastro de novo depois do encerramento.

O ajuste é feito durante a renderização, comparando com a anterior, e não num
efeito: `setState` síncrono em efeito é a cascata que o lint recusa.

### 4.8. A entrada que reativa não pode ser desfeita pelo Salvar (23/09/2026)

**"Ativo" e "Sem estoque" seguem o saldo sozinhos desde 19/12/2026** (decisão do
dono): zerou, vira "Sem estoque"; entrou mercadoria, volta a Ativo. Quem decide é
o servidor, inclusive no Salvar — escolher um dos dois à mão não muda nada, e a
linha embaixo do campo Status diz isso. Rascunho e Inativo continuam sendo de quem
cadastra. Produto novo com status Ativo nasce "Sem estoque", até a primeira
entrada. O aviso "Produto reativado" (`ProductReactivationDialog`) ficou só para
quem estava **Inativo**: repor o esgotado é rotina, e a modal a cada recebimento
ensinaria a fechá-la sem ler.

Entrada de estoque em produto Inativo ou "Sem estoque" o devolve a Ativo no
servidor (regra de `Uaus.Docs/dominio/estoque-e-compras.md`). O editor carrega o
status na abertura, e sem cuidado o próximo Salvar gravaria o status velho por
cima da reativação — em silêncio, com linha no histórico.

`useReactivatedStatusSync` escuta o aviso global de reativação
(`src/lib/product-reactivation.ts`) e troca para Ativo o status da variação
aberta **que ainda espelha o de antes da entrada**. Se a pessoa mudou o status à
mão e não salvou, a escolha dela fica. A troca usa os setters crus: o servidor
já está assim, e a tela não pode perguntar "descartar alterações?" por causa
dela.

### 4.9. Aba Vendas: as saídas do produto (30/09/2026)

Pedido do dono: "visualizar as saídas do produto e quanto saiu". A aba Estoque
já respondia isso para as entradas; a de Vendas responde para as saídas, no
mesmo desenho — uma tabela enxuta e um olho por linha.

- **Uma linha por item de venda**, não por venda: é o item que tem quantidade e
  preço deste produto. Colunas: data e hora **da venda**, quantidade, o preço
  praticado (com o de tabela riscado quando houve desconto no item, como na
  modal) e o **total da venda inteira** ("Valor venda", laranja e negrito como
  na tela de Vendas) — é o que mostra se o produto puxa venda grande ou sai
  sozinho (pedido do dono, 30/09/2026). O número da venda aparece ao lado da
  data.
- **Ordem do backend** (`GET /SaleItems/by-product/{productId}`, data da venda
  decrescente e, no empate, id do item decrescente). A venda retroativa ou
  migrada cai no dia em que vendeu, não no topo — é a ordenação funcionando.
- **Venda cancelada aparece marcada, não some.** O estoque dela voltou, então ela
  não é saída; mas escondê-la faria alguém procurar a venda que "sumiu". Quem
  soma o que saiu desconta as marcadas.
- **A variação é a mesma da aba Estoque** (`stockProductId`): é ela que sai na
  venda. O seletor de variação se repete na aba, e trocar de variação volta para
  a página 1 — a página 3 de uma variação com trinta vendas não existe na irmã
  com cinco.
- **O olho abre a mesma modal da tela de Vendas** (`SaleDetailsModal`, da feature
  `sales`), agora só com o id: ela busca a venda inteira em `GET /Sales/{id}` e
  mostra o carregamento até chegar. Sem a cadeia do cupom montada, o botão de
  reimprimir não aparece aqui.
- Montada só quando a aba é aberta: é uma consulta a mais por produto, e a
  maioria das aberturas do cadastro não passa por ela.

### 4.10. Fotos: capa grande e duas menores, no máximo 3 (04/10/2026)

- **A prévia do código de barras e o botão de imprimir saíram** do cadastro e da
  tabela de variações (pedido do dono: "se mostrou inútil na prática"). O campo
  continua, com os avisos de código inválido, interno e gerado. A etiqueta se
  imprime na tela Etiquetas, que não mudou.
- **No lugar, as fotos** (`ProductImagesSection`, coluna da direita da aba Dados;
  no celular, depois dos campos): a capa grande e duas menores embaixo. Os três
  lugares estão sempre na tela — o vazio é o botão de acrescentar —, porque 118
  vendáveis ainda não têm foto (produção, 04/10/2026). Arrastar uma foto sobre
  outra troca a ordem; a do primeiro lugar é a capa.
- **Limite de 3 fotos por produto**, novidade desta data (`MAX_PRODUCT_IMAGES`,
  em `@/lib/product-images`, o mesmo teto do backend). Arquivo, colagem e busca
  na web passam pelo mesmo funil (`applyGalleryUpdate` em `useProductEditor`):
  as primeiras ficam e um aviso diz quantas ficaram de fora. A busca na web
  trava com três. Galeria antiga com mais é cortada nas três primeiras ao abrir,
  e o salvar seguinte grava só elas.
- A tela de Compras, que também grava a galeria, recusa a quarta foto antes de
  baixar ou enviar (`usePurchaseImages`).

### 4.11. Os opcionais voltaram para a aba Dados, em "Mais campos" (04/10/2026)

- A aba **Opcionais** saiu. Os campos (descrição, tags, estoque mínimo,
  visibilidade, controle de estoque e observações) ficam atrás do botão **Mais
  campos**, logo abaixo de preço e status, ocultos por padrão. O motivo é do
  dono: mexer no estoque mínimo e no controle exigia trocar de aba.
- Fechar só esconde (`hidden`), não desmonta: o que foi digitado continua no
  formulário e o salvar leva junto.
- O **"Estoque atual"** que havia nos opcionais saiu — era o mesmo número do
  campo da aba Dados.
- **Abaixo do estoque mínimo, a última compra** ("Última compra: 3 un em
  12/09/2026"), como a margem abaixo do preço: é a última entrada do tipo
  Compra, não cancelada (`ProductDto.lastPurchaseQuantity`/`lastPurchaseDate`,
  só no `GET /Products/{id}`), da mesma consulta do "Último custo". Só no
  produto simples — no grupo com variações o mínimo daqui não vale.
- **"Controlar estoque por variação"** (15/10/2026,
  `components/editor/StockPerVariationField.tsx`), só no produto com
  variações, desligado por padrão. Desligado, o relatório de estoque baixo, o
  alerta, a previsão, a rotina de desempenho, o "Comprar!" da listagem e a
  reposição do BI olham o produto INTEIRO, com saldo e venda somados; ligado,
  cada variação é julgada sozinha (roupa íntima). O ranking de campeões soma o
  produto nos dois casos. Venda, compra e contagem continuam por variação. Como o "Exibir no site", o salvar só
  manda o interruptor quando a pessoa mexeu nele nesta tela (`savedBaseline`).
  O valor chega pela linha da listagem (`ProductTableRowDto.stockPerVariation`)
  ou pelo `ProductGroupDto` na rota direta.
- **Total do produto na aba Estoque** (15/10/2026): com variações, "Total do
  produto: N un. somando as X variações" abaixo do estoque da variação aberta
  — é o número que o controle pelo grupo julga. A variação aberta entra pela
  leitura fresca (uma entrada lançada ali já conta).

### 5. Link direto do PDV (`/produtos?busca=<grupo>&editar=<id>`)

O botão de lápis do balcão do PDV abre esta tela em outra aba já na edição do produto. São dois parâmetros porque a tela faz duas coisas distintas:

- **`busca`** traz o produto para a página. A listagem é paginada e filtra por **grupo de produto** (`/Products/table?search=`, que casa com nome e descrição do GRUPO), então o termo tem que ser o nome do grupo — código de barras pertence ao produto filho e não casa com grupo nenhum. O endereço mudou no item 4.1; o critério de filtro foi mantido de propósito, porque mudá-lo mudaria a composição das páginas e o total do rodapé.
- **`editar`** escolhe a linha e é consumido pelo `hooks/useProductDeepLink.ts`.

Regras que valem a pena conhecer antes de mexer:

- Quando o id não aparece na lista mas o filtro trouxe **uma única linha**, é essa linha que abre. A tabela mostra um produto _representante_ por grupo, e o produto pedido pode ser uma variação que não é o representante — a tela de detalhe edita o grupo inteiro de qualquer forma.
- Filtro sem resultado emite toast em vez de não fazer nada: a aba do navegador abriria numa lista e nada explicaria por que o detalhe não veio.
- O `editar` sai da barra de endereços assim que é consumido. O link é instrução de uma vez só; sem isso, fechar o detalhe e recarregar reabriria tudo.
- Sem sessão, o guard de rota carimba o caminho em `/login?redirect=...` e o login devolve a pessoa aqui (ver `src/lib/destino-login.ts`).

### 6. Busca de Imagens na Internet

- **Pela Listagem**: Um ícone de lupa na imagem do produto abre o modal de pesquisa. Ao escolher uma imagem da internet, ela é baixada via proxy autenticado, otimizada localmente no frontend pelo motor de compressão e definida como a foto principal (índice 0) do produto, sem deletar as imagens existentes.
- **Pela Tela de Detalhe**: Habilita o botão "Buscar na Web" somente após o nome do produto ser preenchido. A imagem selecionada é baixada via proxy, otimizada e adicionada como uma imagem temporária na galeria do produto.
- **Quando a original não baixa, entra a miniatura** (30/12/2026): parte dos sites recusa o servidor (403) e nenhum cabeçalho muda isso — 21 de 181 fotos medidas, 15 delas de um mesmo site. `downloadWebImageAsFile` (`services/images.service.ts`) pede então a miniatura do resultado, que baixou nas 21, e a tela avisa "Foto em tamanho menor" (cerca de 474 px). Vale aqui e na tela de Compras. Parâmetros de tamanho na miniatura do Bing **não** trazem foto maior: só acrescentam borda branca.
- **O motivo da recusa fica na tela de Logs**, origem `[GET] /Images/proxy`, com o endereço nos detalhes. Falha de gateway ou de rede, que a API não vê, é registrada pelo próprio admin.

### 7. "Corrigir estoque" pelo menu da linha (23/09/2026)

Pedido do dono para a **correção pontual**: o item "Corrigir estoque" do menu da
linha (três pontos e clique direito) abre a contagem física sem abrir o
cadastro. Chamou-se "Contagem de estoque" até o mesmo dia, e foi o único lugar
da contagem até 20/10/2026, quando o "Corrigir estoque" voltou também à aba
Estoque do detalhe (ver a aba Estoque, acima). Usa o
endpoint `POST /InventoryCounts/products/{id}/stock-count`, o `useStockCount` e
a `StockCountModal`; o estado mora em `hooks/useProductListStockCount.ts`.

- **A contagem manda o saldo que a modal mostrou** (`expectedStock`), e o
  servidor recusa se o de agora for outro: duas contagens do mesmo SKU, ou o
  reenvio de uma resposta perdida, lançavam a diferença duas vezes. Recusada, a
  modal relê o produto e mostra o saldo novo.

- **A contagem é do SKU, e a linha é um GRUPO.** Produto simples conta a própria
  linha; grupo com uma variação vai direto para ela; com duas ou mais, a modal
  pede a variação e fica travada até a escolha. Não há padrão de propósito:
  contar na variação errada lança sobra numa e falta noutra, e o erro só aparece
  na próxima contagem das duas. Trocar de variação apaga o número digitado.
- **O saldo é o do servidor, relido a cada abertura** (`product-for-entry`, a
  mesma consulta da aba Estoque), e não o da linha nem o do cache. A prévia é a
  promessa do documento: com um saldo velho ela diria "falta" e o servidor
  gravaria uma sobra — reativando um produto Inativo. Abrir e trocar de
  variação invalidam a consulta, e a modal só libera quando a leitura termina.
  Leitura que falha mostra o motivo e "Tentar de novo". A lista de variações
  mostra só o nome, para a modal não exibir dois saldos do mesmo SKU.
- **Trocar de variação apaga o número contado, o fornecedor e o custo** — são
  de outro lote. A justificativa fica.
- **A listagem continua abrindo com uma requisição** (seção 0): os fornecedores,
  que só servem à sobra, são pedidos quando a modal abre.
- **A justificativa é obrigatória com sobra ou falta** (20/10/2026, plano de
  14/10/2026): o Registrar trava sem ela, e o servidor recusa do mesmo jeito.
  Contagem igual ao sistema não grava nada e não a pede. O texto automático de
  antes ("Contagem de estoque pela listagem de produtos.") saiu.
- O menu não tem mais o item **Estoque** (23/09/2026): a entrada é pela aba
  Estoque do detalhe.
- Grupo sem produto nenhum (linha com id 0) não oferece o item: não há SKU.

### 7.1. Banners de destaque pelo menu da linha (04/11/2026)

Pedido do dono: divulgar à parte UM produto, no formato do catálogo. O menu da
linha (três pontos e clique direito) ganhou um bloco, entre linhas para o
"Excluir" não ficar colado a ele (`lib/spotlightBannerOptions.ts`):

- **"Banner de novidade"** — sempre, por padrão, também para produto antigo
  (decisão do dono).
- **"Banner promocional"** — só com promoção no preço que a linha já mostra
  (`shelf`: relâmpago, Dia a Dia ou combo).
- **"Banner de reposição"** — só com a marca `isRecentRestock` da tabela: lote
  de compra nos últimos 7 dias num produto que não é novidade. A conta é do
  servidor (`GroupStockDates`), a mesma do banner, numa consulta para a página.

O item abre a janela do catálogo (`SpotlightDialog`), que já gera no tipo
escolhido e confere tudo de novo no servidor — a promoção pode ter acabado
entre a listagem e o toque. Quem desenha é a feature do catálogo; a página
(`pages/products.tsx`) liga as duas, e o menu só avisa o tipo pedido. Regras do
banner em `features/marketing-catalog/README.md`, "Banner de destaque".

### 8. Busca pela câmera e a listagem no celular (30/09/2026)

- **Câmera ao lado da busca** (`ProductTableFilters`): o código lido vai para a
  caixa de pesquisa e o diálogo fecha. O diálogo e o motor são os mesmos da
  tela de Etiquetas (`BarcodeScannerDialog` e `lib/barcode-scanner.ts`, no
  `@workspace/ui`). **A leitura limpa os outros filtros** — pedido do dono: com
  o produto na mão, "nenhum produto" porque ele está inativo ou noutra categoria
  é a resposta errada.
- **Celular e tablet** (abaixo de `lg` desde 06/10/2026; era `md`): a tabela
  fica com Imagem, Nome e Ações, e as outras colunas somem — a convenção
  "esconder coluna, nunca rolar" da base. O essencial delas vem embaixo do nome:
  preço (só leitura; a edição rápida fica no computador e no detalhe), estoque,
  situação quando não é Ativo e o botão Variações (uma pílula de 28px). No `md`
  a barra lateral já aparece, e as nove colunas voltavam a rolar de lado. O
  resumo existe no DOM em toda largura (só some por CSS): teste que procura o
  preço, o estoque ou o botão Variações acha um a mais — e a lista de variações
  aberta também vem duas vezes (lista empilhada e tabela).

### 8.1. O detalhe no celular (06/10/2026)

O dono mexe pelo celular em preço, nome, foto, correção de estoque e variações.

- **Filtros:** abaixo de `sm`, os três selects ficam atrás do botão "Filtros
  (n)", que conta os escolhidos.
- **Barra presa ao pé da tela** com Cancelar, Salvar e Avançar, abaixo de `sm`;
  os botões do topo somem ali. Continua o mesmo `<form>`: o Salvar é `submit` e
  o Enter do leitor segue barrado.
- **Variações em cartões** abaixo de `lg` (`ProductVariationCards`), com os
  campos de `VariationFields` — os mesmos da tabela. A troca é por JS
  (`useNarrowerThan`), e não por CSS, porque os campos têm `id` e a validação
  foca o campo com erro pelo `id`: com as duas formas no DOM o foco cairia na
  escondida. O tipo da grade se troca no seletor acima dos cartões.
- **Fotos:** a estrela leva a foto para o primeiro lugar (a capa) — o arrasto é
  só de mouse.
- **Abas Estoque e Vendas** e o detalhe da entrada: colunas escondidas com
  resumo embaixo da data (ou do nome), e o olho com 40px.

### 9. A coluna de estoque: vermelho no mínimo, "Comprar!" e "Comprado" (04/10/2026)

- **Vermelho só para o produto controlado no mínimo que vale para ele** (o
  próprio ou o padrão da loja), **ou esgotado**. Era "menos de 10", que pintava
  961 dos 1.176 vendáveis. A regra é do backend (`StockControlRules.AtMinimumStock`)
  e chega pronta em `atMinimumStock`; a tela não recalcula.
- **"Comprar!"** pulsando (`animate-restock-glow`, parada com
  `prefers-reduced-motion`) quando o produto está no relatório de estoque baixo
  (`needsRestock`). Pode vir sem o vermelho: o relatório inclui quem ainda tem
  saldo, mas não dura 30 dias.
- **"Comprado"** em verde com compra **A caminho** (`purchaseInTransit`;
  Pendente não conta), e prevalece sobre "Comprar!" (`lib/stockSignal.ts`). Na
  linha do grupo, o servidor só marca "Comprado" se nenhuma variação pedir compra
  sem ter uma a caminho.
- A mesma célula (`ProductStockCell`) serve à linha, à lista de variações e ao
  resumo do celular. Backend anterior às marcas: nada é destacado.
- **Produto com variações julgado pelo total** (15/10/2026, "Controlar estoque
  por variação" desligado): o vermelho e o "Comprar!" são do produto e ficam só
  na linha — as variações abertas não repetem a marca, porque nenhuma cor
  sozinha é o que precisa de compra. A compra a caminho de qualquer cor dá
  "Comprado" à linha. A regra é do backend (`StockControlUnits`).

### Código com venda não se troca NO MESMO cadastro (fase 4, 21/10/2026; revisto em 22/10/2026)

É o código que o caixa bipou e que está nos cupons e nas etiquetas: trocado no
mesmo cadastro, a peça na prateleira deixaria de ser achada no PDV. Até
21/10/2026 o campo ficava travado. **Desde 22/10/2026 (decisão do dono) a troca
é aceita assim**: o cadastro com venda fica com o código ANTIGO — e com o
estoque, os lotes e as vendas — como a variação de Marca **`M1`** (`M2`, `M3`…
nas trocas seguintes; até 22/10/2026 era `MARCA ANTERIOR 1`, e o dono pediu algo
neutro, porque a marca sai no cupom e no site), e o código novo nasce numa
variação nova do mesmo produto, **sem marca** (o dono
a preenche nas variações, se quiser). Produto simples passa a ter variações. O
estoque mínimo vai para a variação nova, que é a que se repõe dali em diante.

- O campo fica editável, com o aviso por extenso no produto simples e no `title`
  de cada variação (`hasSales` do `ProductDto`).
- Quem separa é o backend (`ProductBrandVariationService.ChangeBarcodeAsync`): o
  `PUT` grava o cadastro com o código antigo e devolve `barcodeSplit`. A tela
  recarrega as variações do grupo (`useProductEditor.reloadAfterBarcodeSplit`) e
  seleciona a nova; a ordem — buscar a lista ANTES de liberar a hidratação da
  tabela — está explicada no JSDoc.
- Só em produto simples ou com variações só de Marca; com Cor ou Tamanho, a API
  recusa dizendo por quê. Duas variações sem marca não existem: a segunda troca
  pede uma marca para a primeira antes.
- **A Marca pode ficar em branco** nas variações (`validateProductForm`,
  `useProductSubmit`): as outras grades continuam obrigatórias, e o valor vazio
  não vai no corpo (a API recusa valor de grade vazio).
- O mesmo vale no recebimento da compra ("Código de barras mudou?", ver
  `features/purchases/README.md`), onde as unidades que chegaram vão para a
  variação do código novo.

### Preço acima de R$ 30 (Uaus+) e margem negativa

De 22/10 a 29/11/2026 a loja teve teto de R$ 30: o salvar e a API recusavam
acima disso. Em 29/11/2026 o dono tirou o teto para a parede **Uaus+** (peças de
até ~R$ 200). Agora o salvar só **pergunta** "É um produto da Uaus+?" quando um
preço passa de R$ 30 (`aboveCoreLineItems`, listando o produto ou as variações
acima) — é trava contra erro de digitação (29,90 virando 299,00), não contra o
preço. O texto lembra de marcar a etiqueta pública "Uaus+", que põe a fita no
site (`apps/admin/src/lib/uaus-plus.ts`). A API aceita.

Preço ABAIXO do custo — margem negativa — é permitido, mas o salvar pergunta
antes (`belowCostItems`). As duas perguntas vêm nesta ordem, cada uma uma vez só;
vindo do Avançar, confirmado, segue de aba. O cadastro vindo de uma compra também mostra as **instruções de
recebimento** dela, em âmbar, no alto da tela.

## Menu de ações no detalhe e promoção (20/12/2026)

O cabeçalho do detalhe tem o mesmo menu ⋮ da listagem (`detail/ProductDetailMenu`): Corrigir estoque (abre a contagem da aba Estoque), Histórico (aba Histórico), promoção, banners de destaque e Excluir com confirmação; cadastro novo não tem o menu. "Cadastrar promoção" / "Editar promoção" depende da promoção que vale AGORA (`useProductGroupPromotion`, a mesma resolução da listagem — `activePromotionId` na linha), e leva à tela de Promoções; com alterações por salvar o detalhe avisa em vez de sair. A etiqueta "Em promoção" com o preço promocional fica ao lado do ID (`ProductPromotionBadge`).
