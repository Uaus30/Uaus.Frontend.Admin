# Compras (`features/purchases`)

Compras a fornecedor — o **pedido**, não a nota. Registra o que foi (ou vai
ser) comprado enquanto a mercadoria não chegou, e transforma o recebimento numa
entrada de estoque. Tela `/estoque/compras`, no grupo Estoque.

Não confundir com `features/stock-entries` (`/PurchaseEntries`), que é a
ENTRADA: a nota que já chegou e mexe no estoque. A compra vem antes; o
recebimento dela é o que gera a entrada.

## Regras de negócio

- **Um produto por compra — com as VARIAÇÕES dele** (12/09/2026). Variação é
  produto (uma linha em `products` dentro do mesmo grupo), e a compra era 1:1 com
  um SKU: uma camiseta em três cores eram três compras, com fornecedor, data,
  link e fotos digitados três vezes e o total rateado de cabeça. Agora a compra
  tem uma **grade** (`purchase_items`) e o recebimento vira UMA entrada com um
  lote por variação. Produtos diferentes continuam sendo compras diferentes:
  fotos, preço sugerido e a grade são todos do grupo, e misturar dois produtos
  esvaziaria os três.
- **Comprar com variação exige o produto já cadastrado**, com as variações
  definidas. O caminho de produto novo continua existindo e continua sendo de um
  item só — quem precisa de variação cadastra o produto primeiro.
- **A grade mostra TODAS as variações do grupo**, não só as compradas: é ela que
  responde "o que existe para eu escolher". Quantidade zero é "não comprei esta"
  e a linha nem vira item ao gravar, então a grade da tela e os itens gravados
  não têm o mesmo tamanho. Produto simples não tem grade — a quantidade continua
  num campo só, que é o caso da esmagadora maioria e não podia ficar mais
  trabalhoso para atender ao caso raro.
- **A data da compra é do OPERADOR, não do sistema.** Nasce hoje e pode ser
  retroagida (nunca adiantada): o pedido costuma ser digitado depois de fechado,
  e é essa data que a listagem exibe e por onde ela ORDENA — `created_at`
  responde só "quando isto foi digitado". A data da ENTRADA é outra, perguntada
  no recebimento: comprar e receber são dias diferentes.
- **Situação: Pendente (vermelho) → A caminho (azul) → Lançado (verde).** Só
  as duas primeiras são escolhidas à mão. **Lançado nasce do recebimento** e
  torna a compra imutável — não se edita nem se exclui uma compra cuja entrada
  já existe. A volta é o **"Cancelar recebimento"** (23/10/2026, seção própria
  abaixo). A cor mora em `PurchaseStatusBadge`, e em nenhum outro lugar.
- **Pendente aceita só o essencial: fornecedor, produto (ou nome), quantidade e
  data.** É a anotação de "preciso comprar isto" — do relatório de estoque baixo
  ou de uma ideia no balcão —, antes de escolher o anúncio, negociar o preço ou
  saber o frete. Custo, link, preço sugerido e fotos entram quando existirem.
  Uma compra sem custo aparece na listagem com **traço** no total e no unitário,
  não com R$ 0,00 — zero leria como "de graça".
- **Bruto e final são exigidos ao sair de Pendente** (o final desde 09/09/2026,
  o bruto desde 24/09/2026). "A caminho" já é compra feita, e é do total final
  que sai o custo unitário da entrada; exigir o custo em Pendente obrigaria a
  inventar um número, e número inventado vira custo de lote. A regra vale no
  formulário (`purchaseCostIsRequired`, com o asterisco nos dois campos
  acompanhando a situação) e no menu "Marcar como a caminho" — o backend é a
  fonte de verdade (`PurchaseRules.EnsureTotalsInformed`). O **recebimento exige
  só o final**: compra "A caminho" de antes de 24/09/2026 pode estar sem bruto, e
  o recebimento grava o bruto igual ao custo nesse caso.
- **O final nasce igual ao bruto e o acompanha até alguém editá-lo** (24/09/2026).
  O bruto passou a ser o número que se digita primeiro; na compra sem desconto
  nem frete — a maioria — o final é o mesmo número, e digitá-lo duas vezes era
  repetir a nota. Editou o final, ele é de quem digitou: corrigir o bruto depois
  não apaga o desconto negociado, e compra reaberta com final diferente do bruto
  nasce assim. Em **custo por variação** (modo manual) vale o mesmo na fatia:
  sem desconto declarado, o bruto de cada variação acompanha o custo dela —
  senão o bruto do pedido, que ali é soma e não tem campo, ficaria em zero.
- **Recebimento de compra sem custo não acontece.** O diálogo de recebimento
  diz que a compra está sem custo e troca "Confirmar recebimento" por "Editar
  compra", que abre o formulário da mesma compra. No caminho de produto novo o
  custo é digitado na entrada, e o `mark-received` copia o total da entrada
  para a compra, que fecha com o valor real em vez de "Lançada, R$ 0".
- **A compra nova nasce com fornecedor, data, nº da nota e situação da última
  registrada** (24/09/2026, `lib/purchase-memory.ts`). Quem lança a nota de um
  fornecedor com dez itens registra dez compras, e digitava os quatro campos dez
  vezes. A memória mora no `localStorage`, **por usuário** (o computador do
  balcão é compartilhado), e é gravada a cada compra NOVA registrada — editar
  uma compra antiga não diz nada sobre a próxima. Nota apagada também é lembrada:
  o novo padrão passa a ser "sem nota". Limpar os dados do navegador volta ao
  padrão (fornecedor em branco, hoje, sem nota, Pendente). Ela atravessa dias
  de propósito, então a data lembrada pode não ser a de hoje: nesse caso a tela
  avisa, em âmbar, até alguém trocar a data. **Trocar o fornecedor tira a nota
  herdada** (19/12/2026): ela é do outro, e a compra 289 foi gravada com a nota de
  outro fornecedor assim. A nota digitada à mão fica. A reposição vinda do estoque baixo
  (`openForRestock`) continua com o preenchimento dela.
- **Nº da nota** (24/09/2026): opcional, texto livre, na primeira linha entre a
  data e a situação. Vai para a entrada de estoque no recebimento — o diálogo de
  recebimento e a entrada do cadastro de produto novo já abrem com ele, e o
  backend o usa quando o recebimento chega sem nota. O rótulo é "Nº da Nota
  Fiscal", o mesmo do diálogo de recebimento e das modais de entrada. **Uma nota é
  de um fornecedor só** (19/12/2026): a API recusa a nota que já está em compra de
  outro e diz em qual. Texto sem número ("S/N") não conta.
- **Código de barras do produto novo** (24/09/2026), opcional, acima do nome.
  Segue o campo do cadastro de produto: 13 dígitos da embalagem, ou até 11 para
  o código interno com o número dentro, e a prévia do que vai ser gravado. Código
  que **já é de um produto** vincula a compra a ele pelo mesmo caminho do campo
  "Produto já cadastrado" (`usePurchaseBarcodeLookup` → `selectProduct`), com a
  mesma pergunta quando o vínculo substituiria nome digitado ou foto; "Não
  vincular" tira o código da compra, porque ele já tem dono. Código novo fica
  gravado na compra (`purchases.product_barcode`) e é com ele que o cadastro do
  recebimento nasce. O EAN inteiro é consultado depois da pausa do bipe; o número
  curto, só ao encerrar o campo (Enter ou saída), porque "1" é também o começo de
  "123". O backend recusa compra de produto novo com código que já tem dono.
- **Enter num campo não grava a compra** (24/09/2026): o leitor termina o bipe
  com Enter, e o envio implícito do formulário gravaria a compra como produto
  novo antes de a consulta do código responder. É a regra do cadastro de produto
  (`dominio/convencoes-de-interface.md`); gravar é só o clique no botão.
- **Bipar na busca de produto escolhe o produto bipado** (26/12/2026,
  `ProductSearchPicker`, a busca compartilhada com a baixa e a Nova venda). O Enter
  do leitor chega antes da resposta, e a lista na tela ainda era a anterior: entrava
  o cadastro mais novo da loja. Agora o Enter busca na hora e só escolhe sozinho o
  produto de código **igual** ao digitado; sem um igual, mostra a lista. Seta e
  Enter numa lista já carregada continuam escolhendo a linha destacada.
- **Nome de produto é sempre em caixa alta** (09/09/2026), inclusive o nome
  livre da compra de produto novo: o campo converte ao digitar, como o editor
  de produto, e o backend grava em maiúsculas de qualquer jeito
  (`ProductDisplayName.Normalize`) — é o que a listagem mostra e o que vira o
  nome do cadastro no recebimento.
- **O produto é opcional.** A compra costuma ser de algo que ainda não está no
  cadastro: sem produto vinculado, ela guarda nome, detalhes, link e fotos —
  o pré-cadastro que o recebimento abre preenchido. Com produto vinculado, o
  nome é o do cadastro (composto, com grades) e fica travado no formulário.
- **O custo tem UM dono por compra, e ele é gravado** (`costSplitManual`). Em
  **rateio** (o padrão) o operador digita os totais do PEDIDO e a fatia de cada
  variação é derivada, proporcional à quantidade, com a **sobra do arredondamento
  no último item** — sem ela, R$ 100 em três variações viraria 33,33 × 3 = 99,99 e
  a soma da grade contradiria o total que a mesma tela mostra. Em **manual** é o
  inverso: a fatia vira campo e o total do pedido passa a ser a soma. Existe para
  a variação mais cara (o GG custa mais que o P). Nunca os dois digitados. O flag
  é gravado porque, sem ele, reabrir a compra e mexer numa quantidade
  redistribuiria em silêncio o que foi digitado à mão. A prévia é
  `lib/purchase-items.ts`; quem vale é o `PurchaseCostSplit` do backend.
- **Só os TOTAIS são digitados** (bruto e final, com desconto/acréscimo).
  Unitários e percentual são derivados — na tela por `derivePurchaseTotals`
  (prévia) e no backend pela mesma fórmula (o que vale). Nunca divergem do
  total porque nunca são gravados.
- **A faixa dos unitários mostra o custo unitário anterior** (30/12/2026, pedido
  do dono), em azul-céu, quando o produto já teve entrada: é o `costPrice`, o
  custo da última entrada, para comparar com o unitário final. Com grade, só as
  variações compradas entram, e custos diferentes viram faixa ("R$ 17,59 a
  R$ 19,00"). Some em produto novo e na compra **lançada**, onde o último custo
  já pode ser o dela. Conta em `lib/previous-cost.ts`.
- **Os dois totais aceitam CONTA:** "=17,99*2" vira R$ 35,98 ao sair do campo.
  A nota do fornecedor vem em "12 unidades a 17,99", e a conta digitada no
  próprio campo tira a calculadora do caminho e — o que importa mais — deixa o
  número conferível. Vírgula e ponto valem os dois como separador decimal. Quem
  avalia é `evaluateAmountFormula` do `@workspace/core`, escrito à mão: o texto
  vem de um formulário, e `eval` num campo de tela é injeção. Conta que não
  fecha devolve o valor anterior; não zera o campo.
- **O custo unitário da entrada é o total FINAL ÷ quantidade**, arredondado ao
  centavo. R$ 100 em 3 unidades vira lote a R$ 33,33; a compra continua
  guardando os R$ 100 exatos.
- **Departamento e categoria são obrigatórios** (13/09/2026). Com produto
  vinculado eles vêm do cadastro e ficam **travados** — quem edita a categoria de
  um produto é a tela de Produtos, e mudá-la por efeito colateral de salvar uma
  compra é o tipo de coisa que só aparece quando o item some do filtro da
  vitrine. Sem cadastro, são escolhidos aqui: é com eles que o recebimento gera o
  produto **pronto**, em vez de abrir o cadastro com dois selects em branco para
  quem está com a caixa aberta na mão. Só a categoria é gravada
  (`purchases.category_id`); o departamento sai dela, como no cadastro de
  produto, e serve para filtrar a lista de categorias.
- **O preço sugerido de venda é decidido AQUI**, olhando para o custo, com a
  margem prevista ao lado (`PricingPreview`, o mesmo bloco da entrada de
  estoque). No recebimento ele já vem preenchido e passa a valer no cadastro do
  produto; em branco (zero) o produto fica com o preço que já tem. Perguntar de
  novo no recebimento seria pedir a mesma decisão duas vezes.
- **O campo nasce preenchido com o preço do cálculo de margem** (13/09/2026;
  na REPOSIÇÃO, com o preço atual do produto desde 22/10/2026 — ver abaixo):
  informar o total final preenche o sugerido com 40% de margem sobre o custo
  unitário, arredondado para cima ao múltiplo de dez centavos. Na maioria das
  compras a sugestão é o que se pratica, e digitá-la de novo seria repetir uma
  conta que a tela já fez ao lado. **Mexeu no campo, o número é dele** — mudar o
  custo depois não o substitui, e compra reaberta com preço gravado não
  recalcula: reabrir e ver o número mudar sozinho descartaria a decisão de quem
  comprou. Abaixo do campo, o **preço atual do produto** quando há cadastro; é a
  comparação que decide se a compra muda a etiqueta. Em produto novo não existe
  preço atual, e a linha não aparece.
- **Fotos são enviadas na hora** para o catálogo de imagens (o mesmo do
  produto); a compra guarda só os ids. São quatro entradas — arquivo, colagem
  (Ctrl+V, no diálogo inteiro), URL e busca na web — e **todas passam pelo mesmo
  funil**: `optimizeImage` antes do upload. Não é economia de disco: a foto do
  site do fornecedor é PNG de vários MB, e um punhado delas estourava o que a
  hospedagem aceita. URL e busca na web passam antes pelo proxy do backend
  (CORS). No recebimento de produto novo, as mesmas imagens viram a galeria do
  cadastro sem novo upload.

## A faixa de compras (23/11/2026)

Na hora de comprar, a tela diz se o mês aguenta a compra (`PLANO-FINANCEIRO.md`, seções 2 e 7.3). A faixa do mês vem do servidor (`GET /PurchaseBudget`); a de uma compra ainda não gravada sai da mesma regra, no core (`purchaseBandFor`). Cor, ícone e frases são os de `src/lib/purchase-band.ts`, os mesmos do Painel Financeiro.

- **O que conta (K)**: compra **A caminho** ou **Lançado**, pela **data da compra**, pelo total final — o bruto, se faltar o final. **Pendente não conta**: é "preciso comprar isto"; aparece só como planejado.
- **No topo da listagem** (`PurchaseBudgetBanner`): "Novembro está verde: pode comprar R$ 439,00 no verde, R$ 1.712,00 até o vermelho", com link para o Painel. Com pendentes que têm valor: "Se fizer as pendentes (R$ 600,00), o mês vai para amarelo". Provisória (mês anterior sem fechamento no fluxo novo), diz que é e qual mês fechar. Não some no verde: o verde também é informação.
- **No editor** (`PurchaseBandLine`), quando a compra passa a valer dinheiro ou muda o quanto vale — criada já como A caminho, mudada de Pendente para A caminho, ou com o total alterado numa compra que já contava: "Esta compra mantém novembro no verde", "leva novembro para o amarelo" ou "para o vermelho", com o que sobra depois dela. Só a **diferença** entra (`purchaseBandImpact`): a compra gravada já está no K do servidor. A compra que troca de mês conta inteira no mês novo. A consulta da faixa só sai quando a compra muda K — abrir uma compra para conferir não pergunta nada ao servidor.
- **Levar ao vermelho pergunta, sem bloquear** (decisão 13): "Com esta compra, novembro não cobre os custos fixos. Comprar mesmo assim?" — o padrão da margem negativa. As duas perguntas são independentes e andam em fila: margem primeiro, faixa depois, e quem respondeu a primeira não a vê de novo. Os dois "confirmar" só agem com a própria pergunta de pé: um clique logo depois de fechar um diálogo cai nele durante a animação de saída (smoke de 22/10/2026), e sem a guarda gravaria a compra duas vezes. Reduzir o valor de uma compra no vermelho não pergunta nada.
- **"Marcar como a caminho" no menu ⋮ da linha pergunta igual** (`useStatusRedBandGuard`, revisão adversarial de 23/11/2026). É o caminho mais usado de Pendente para A caminho — o recebimento de uma Pendente fica travado até ela ser marcada —, e sem o guarda o menu gravava direto, levando o mês ao vermelho calado. O guarda busca a faixa do mês da data da compra (`getPurchaseBudget`), soma a compra inteira (Pendente valia zero em K) e, se o mês fica vermelho, abre "Comprar no vermelho?" com "Marcar mesmo assim" / "Deixar pendente". O "sim" só age com a pergunta de pé, e um clique duplo no menu não consulta nem grava duas vezes. Voltar para Pendente não consulta nada.
- **A faixa carregando, ou falhando, não trava a gravação**: sem a resposta, não há linha nem pergunta.
- **Data em mês já fechado**: a linha avisa que a compra conta no mês da data, mas não muda o fechamento — o dinheiro dela aparece como diferença de saldo. Ali não se pergunta nada.
- **Toda mutação de compra invalida a faixa** (`["PurchaseBudget"]`): registrar, editar, trocar a situação, excluir, receber e cancelar o recebimento — e o "mark-received" do cadastro de produto novo, porque a entrada gravada antes contava como entrada direta até ser ligada à compra.

## Cancelar recebimento (23/10/2026, pedido do dono)

O incidente: uma compra lançada no produto de código de barras errado, que
precisava ser recebida de novo no código certo. Desde 14/09/2026 cancelar a
ENTRADA já devolvia a compra para "A caminho", mas só pela aba Estoque do
produto — e quem precisa desfazer está olhando para a compra.

- **Onde:** item vermelho "Cancelar recebimento" no menu ⋮ da compra lançada (no
  lugar do antigo "Lançada — não pode ser alterada") e botão vermelho no rodapé
  da compra lançada, à esquerda, longe do "Fechar". O rodapé fecha a modal antes
  de abrir a confirmação — dois diálogos empilhados disputariam o foco.
- **A confirmação mostra a PRÉVIA do servidor** (`GET /Purchases/{id}/receipt-cancellation`)
  e nada além: o que sai do estoque, a nota, as outras compras que a mesma nota
  fechou e o produto que o recebimento cadastrou. Quando não dá — unidade já
  vendida ou baixada, conferência aberta —, o motivo aparece no lugar do botão.
  A tela não adivinha nada: o servidor é quem sabe se o produto nasceu no
  recebimento, e o produto criado pela tela de Produtos a compra só conhece
  pelo cabeçalho.
- **O produto criado no recebimento sai junto por padrão** (a caixa vem
  marcada). Quem cancela um recebimento de produto novo quase sempre o faz
  porque o CADASTRO saiu errado; mantê-lo deixaria a compra presa a ele, e o
  recebimento seguinte cairia de novo no mesmo produto. Desmarcar serve a quem
  errou só a quantidade ou o custo. Produto que não pode sair (venda, baixa, outra
  entrada, outra compra) vem sem caixa, com o motivo.
- **Cancelado, a compra abre em edição**, já "A caminho" — é onde se troca o
  produto errado (o X do "Produto já cadastrado") antes de receber de novo. Com o
  produto excluído, ela volta como produto novo.
- **O preço de venda que o recebimento aplicou volta ao de antes** (23/10/2026,
  pedido do dono), quando ninguém o mudou depois — a linha da variação mostra
  "Preço volta de R$ 25,00 para R$ 10,00". Quem decide é o servidor (a nota
  guarda o preço de antes desde esta data); nota mais antiga não guardou, e a
  confirmação avisa que o preço dela não volta sozinho. A reativação e a troca
  de código feitas no recebimento continuam sem volta.
- **Desistir pelo rodapé reabre a compra**: a modal fechou para a confirmação
  abrir, e o "Voltar" relê a compra e a abre de novo — a lista abre em "Não
  lançadas", sem ela.
- A prévia **nunca vem do cache** (o padrão de 30 s do admin mostraria um
  cancelamento que o servidor já recusa), **não é relida depois do cancelamento**
  (a compra já não está lançada; seria um 400 no console), e quando **falha** a
  confirmação mostra o erro no lugar do botão — inclusive quando a releitura
  depois de uma recusa falha com o dado velho ainda em mãos. O botão trava o
  duplo clique por `ref`, que vale no mesmo quadro.

Hook: `hooks/useCancelPurchaseReceipt.ts`, chamado de dentro de `usePurchases`.
Diálogo: `components/CancelReceiptDialog.tsx`. A regra do servidor está em
`Uaus.Backend.Api/Uaus.Application/Services/PurchaseReceiptCancellationService.cs`.

## Ajustes de 22/10/2026 (pedido do dono)

- **Filtro por fornecedor, lembrado** (`lib/purchase-filters.ts`). Ao lado do
  filtro de situação; o fornecedor escolhido fica no `localStorage`, por usuário
  como a memória da última compra, e sobrevive a registrar uma compra e a lançar
  um recebimento — que leva à tela do produto e desmonta esta. Fornecedor
  excluído deixa de filtrar. Filtrando, o select fica destacado, para ninguém
  procurar a compra de outro fornecedor numa lista recortada.
- **Margem em quatro faixas** — vermelho abaixo de 20%, laranja de 20% a 30%,
  amarelo-limão de 30% a 40%, verde a partir de 40% —, a mesma em toda tela
  (`marginBand` do `core` e `apps/admin/src/lib/margin-tone.ts`).
- **Sem teto de preço desde 29/11/2026** (parede Uaus+; o teto de R$ 30 valeu de
  22/10 a 29/11/2026). A sugestão de produto novo continua parando em R$ 30 — a
  da linha Máximo 30 —, e o `PricingPreview` mostra ao lado a da Uaus+, com 40%
  de margem cheia, para clicar. Na compra, preço acima de R$ 30 ganha aviso em
  linha (é sugestão); no **recebimento**, onde o preço passa a valer, o confirmar
  pergunta "É um produto da Uaus+?" — só o preço digitado: em branco mantém o
  atual. A reposição de um produto da Uaus+ nasce com o preço atual dele, sem
  baixar para R$ 30. **Margem negativa é permitida**, mas pergunta antes de
  gravar — na compra e no recebimento (onde o preço em branco é conferido pelo
  preço atual do produto), depois da pergunta de R$ 30.
- **Reposição nasce com o preço ATUAL do produto** (`lib/purchase-pricing.ts`),
  e não com a margem sobre o custo: repor não é decidir preço de novo. Variações
  com preços diferentes nascem em BRANCO — em branco, o recebimento mantém o
  preço de cada uma (`request.Price ?? compra.SuggestedPrice ?? produto.Price`, no
  backend); um preço único achataria os outros. Produto novo segue os 40%.
- **Instruções de recebimento** (`purchases.receiving_instructions`, até 1.000
  caracteres): o recado de quem comprou para quem recebe — "vender avulso",
  "atualizar o código de barras". Chama-se assim, e não "Observações", para não
  se confundir com a observação do produto. É o último campo da compra, abaixo
  das fotos, em âmbar quando preenchido; na listagem, um ícone de mensagem âmbar
  pulsa na linha e mostra o texto no tooltip (no toque, o clique alterna — e não
  abre a compra); no recebimento e no cadastro de produto novo vindo da compra,
  um quadro âmbar no alto.
- **"Código de barras mudou?" no recebimento** (`PurchaseReceiveBarcodeChanges`,
  `lib/receive-barcode.ts`): o fabricante trocou o código da embalagem. Sem
  venda, o código é só trocado no cadastro; com venda, o cadastro fica com o
  antigo (e com o estoque) como a marca `M1` (`M2`…), e as unidades desta compra
  entram numa variação nova, com o código novo e sem marca — são elas que o caixa
  vai bipar com ele. Abre sozinho quando as instruções falam de código. A mesma
  regra vale no editor de produto (ver `features/products/README.md`).

## A reposição do produto inteiro se reparte na grade (15/10/2026)

O "Comprar" da linha de grupo do relatório de estoque baixo (produto com
variações julgado pelo total) chega com `&quantidade=` — a do PRODUTO. A
compra abre pela variação que representa o grupo, e a grade, quando nasce,
reparte a quantidade (`PurchaseForm.spreadQuantity`, `lib/spread-restock.ts`):
uma unidade por vez para a variação vendável com menos saldo somado ao que já
recebeu, com empate na ordem da grade. Inativa e rascunho não recebem. Sem
isso, `montarGrade` punha tudo na variação da URL — 40 sacolas de uma estampa
só. Só na primeira montagem: o que o operador digitar depois fica.

## Marca nova na compra e no recebimento (fase 4, 21/10/2026)

Fase 4 do plano de grupo × variação aprovado pelo dono em 14/10/2026. A loja
compra a mesma peça de outro fabricante, com outro código de barras. O modelo de
"N códigos por cadastro" foi abandonado: cada código continua sendo um cadastro,
e a marca diferente vira **variação de Marca** do mesmo produto — o controle de
estoque pelo grupo (fase 2) julga o produto inteiro.

- **Na compra**, "+ Nova variação (marca)" acrescenta a linha da marca nova, com
  marca, quantidade e custo. O **código é opcional** aqui: muitas vezes só
  aparece com a caixa na mão. Só aparece em produto **simples** ou com variações
  **só de Marca** (`canAddBrand`): com Cor ou Tamanho, a variação nova teria uma
  grade só e o produto ficaria inconsistente — o backend recusa do mesmo jeito.
  Em produto simples, o campo de quantidade vira uma grade de duas linhas (o
  cadastro atual e a marca nova); tirar a marca nova volta ao campo.
- **A linha não tem cadastro.** Na tela ela tem um `productId` NEGATIVO, que é só
  a chave (`lib/new-brand.ts`): a que veio do banco usa o id do item da compra
  com o sinal trocado — é o `purchaseItemId` que o recebimento manda. A compra
  SÓ de marca nova diz o produto pelo `productGroupId`.
- **No recebimento o código é obrigatório**: bipar o da embalagem ou "Gerar
  código" (só para peça sem código; quem gera etiqueta as unidades). Se o código
  bipado já é de uma variação do mesmo produto, a recompra cai nela; de outro
  produto, o servidor recusa dizendo qual. Zero na quantidade é "não veio", e a
  marca não é cadastrada. Toda marca nova vai na conferência, inclusive com zero.
  "Gerar código" manda sobre o código anotado na compra (quem clicou viu que a
  embalagem não tem aquele), e o Enter do leitor no campo do código não lança o
  recebimento (`blockImplicitSubmit`).
- **Tirar a única marca nova** de uma compra já gravada devolve o produto ao
  cabeçalho: com dois itens o servidor grava a compra sem produto, e sem isso
  ela viraria "produto ainda não cadastrado". Em custo manual os totais voltam a
  ser a soma do que ficou.
- **Produto simples vira produto com variações.** O diálogo pede a "Marca do
  cadastro atual", que vira a primeira variação — mesmo id, estoque e vendas. Não
  pede quando toda marca nova que veio é recompra do próprio cadastro (o código
  bipado é o dele), e recusa a marca atual igual à nova.
- **O mesmo código em duas marcas novas é recusado**, na compra e no
  recebimento: a segunda cairia na primeira como recompra, e a marca dela
  sumiria sem aviso. Código bipado que já é de uma variação do produto, de
  qualquer marca, é recompra dela, e a linha da compra perde a marca digitada.
- O cadastro nasce no backend (`ProductBrandVariationService`), com o nome do
  grupo, o preço do recebimento e a grade Marca.

## Produto novo já com variações (fase 5, 21/10/2026)

Fase 5 do plano de grupo × variação (14/10/2026). Comprar com variação exigia o
produto já cadastrado — foi a parte cara cortada em 12/09/2026. Agora a compra
de produto ainda não cadastrado escolhe, em **"Variações"**, UM tipo de grade
(decisão do dono: um tipo só cobre roupa íntima por tamanho e a mesma peça de
dois fabricantes), e o campo de quantidade vira a grade, uma linha por valor.

- **A linha é a da marca nova da fase 4**: sem cadastro, com id negativo, o
  valor da grade em `newBrand` do formulário (o corpo da API o manda como
  `newValue`) e o código opcional. Por isso quantidade, custo, rateio e
  acrescentar ou tirar linha são o `usePurchaseVariations`; o que é da fase 5
  (escolher o tipo) é o `useNewProductGrid`. São ao menos duas linhas — produto
  com uma variação só não existe —, e o código de barras do cabeçalho some: é de
  cada variação. O que já estava digitado nele vai para a **primeira** variação
  (22/10/2026), e volta ao cabeçalho com "Sem variações" — antes sumia.
- **No recebimento o produto nasce na conferência** (decisão do dono), e não no
  cadastro preenchido: o "Lançar recebimento" abre o diálogo, cada variação pede
  o código (bipado ou gerado), o preço é obrigatório e não se acrescenta
  variação de outro produto. Ao confirmar, o backend cria o grupo com as
  variações que vieram — nome, categoria, detalhes e fotos da compra — e lança a
  entrada; a tela vai para o produto, na aba Estoque. Só uma que veio faz
  produto simples, com o valor no nome quando ele acrescenta informação.

## A galeria da compra É a galeria do produto (13/09/2026)

Com produto vinculado, **as fotos da modal são as do GRUPO**
(`product_group_images`), e o que é removido ou acrescentado ali é removido ou
acrescentado no produto ao salvar a compra — na mesma transação
(`PurchaseService.ReplicateImagesToGroupAsync`).

Antes eram duas listas que só se encontravam no recebimento, e a pergunta
"substituir ou unificar?" (`purchases.replace_product_images`) existia para
resolver o encontro. Com uma lista só, a pergunta some — a flag saiu do
formulário, do diálogo de recebimento e da API; a coluna fica no banco sem uso,
porque derrubá-la é script destrutivo e não há pressa.

As cinco regras que explicam o desenho:

1. **Escolher um produto carrega a galeria dele.** O que estivesse no formulário
   antes é substituído: a regra da modal é uma só — o que está ali é a galeria do
   grupo escolhido —, e o seletor de produto fica acima do campo de fotos
   justamente porque ele vem primeiro. Desvincular limpa, pelo inverso do mesmo
   motivo: deixar as fotos daria ao cadastro novo as fotos de outro item.
2. **A LEITURA vem do grupo, não de `purchase_images`.** A compra continua
   guardando os ids que ela mandou, mas `PurchaseDto.Images` devolve a galeria do
   grupo — em uma consulta em lote por página. Sem isso, editar a galeria pela
   tela de Produtos deixaria a listagem de Compras e a modal mostrando a versão
   velha, e salvar a compra devolveria essa versão velha ao produto.
3. **Lista vazia esvazia na EDIÇÃO, e não faz nada no CADASTRO.** Remover a foto
   tem que significar alguma coisa; mas compra nasce sem foto o tempo todo — a
   anotação vinda do relatório de estoque baixo é o caso comum —, e apagar a
   galeria do produto por ausência não é decisão de ninguém.
4. **A imagem nunca é apagada.** Sai só a associação: `images` é o catálogo
   compartilhado e a mesma foto pode estar em outro produto.
5. **Produto novo continua guardando só na compra.** As fotos ficam em
   `purchase_images` e viram a galeria do cadastro quando ele nascer, no
   recebimento — como sempre funcionou.

No recebimento, `PromotePurchaseImagesAsync` continua existindo para reconciliar
as compras registradas **antes** desta data, que guardaram galeria própria; com
a replicação no salvar, ele é um no-op no caso normal. Compra sem foto nenhuma
não mexe na galeria, pela mesma razão do item 3.

### O item 1 passou a PERGUNTAR (15/09/2026)

Vincular um produto a uma compra que estava como **produto novo** substitui duas
coisas que podem ter sido preenchidas à mão: o nome e as fotos. Agora, quando há
o que substituir, isso vira uma pergunta — `PurchaseProductLinkDialog`, aberta
pelo `pendingProduct` do `usePurchaseForm`. Antes, quem anotou a compra de um
item novo, subiu as fotos do anúncio do fornecedor e só depois descobriu que o
produto já tinha cadastro via o trabalho sumir sem aviso nenhum.

- **Só quando há o que perder** (`purchaseDataWouldBeReplaced`): foto anexada, ou
  nome digitado diferente do nome do produto escolhido — comparando em caixa
  alta, que é como ele é gravado. Pergunta que aparece à toa é a que ninguém lê.
- **Só no vínculo NOVO.** Trocar um produto já vinculado por outro não pergunta:
  o que está na tela é a galeria do produto ANTERIOR, não trabalho de ninguém.
- **O nome não é escolha, é aviso.** Com produto vinculado ele é sempre o do
  catálogo — o campo nem aparece na modal, e o backend regrava
  `purchases.product_name` a partir do produto em todo salvamento
  (`PurchaseService.ResolveProductAsync`). A modal informa a troca para o
  operador não procurar depois pelo nome que digitou.
- **A foto tem duas respostas legítimas**, e por isso é a única pergunta de
  verdade: "usar as fotos do produto" (o caminho de sempre) ou "manter as desta
  compra", que **substituem** a galeria do produto no salvar — consequência
  direta de a lista ser uma só. Mantendo, a galeria do grupo nem é buscada; a
  categoria continua vindo do cadastro, porque ela nunca foi escolha aqui.
- **"Não vincular"** fecha sem aplicar nada, e é para onde o Esc cai.

## O recebimento é uma CONFERÊNCIA (12/09/2026)

Em compra com variações, a grade aparece **editável** no diálogo de
recebimento: dá para ajustar quantidade, zerar a variação que não veio e
acrescentar a que veio sem estar no pedido. Existe porque caixa sortida se
registra no chute — não dá para saber as cores antes de abrir a embalagem.

A regra que mantém os dois documentos coerentes: **ajusta-se a DISTRIBUIÇÃO, não
o valor pago.** O total da compra é o que saiu do bolso e não muda por efeito
colateral de um ajuste de quantidade; a grade redistribui esse total. Enquanto a
soma não fechar, o aviso aparece e o **confirmar fica desabilitado** — deixar
passar faria a entrada e a compra contarem histórias diferentes sobre o mesmo
dinheiro, e a compra fica imutável logo em seguida. Quando o valor mudou de
verdade (faltou item e o fornecedor abateu), o botão "Usar X como total pago"
confirma o novo total, explicitamente.

Conferida a grade, a compra passa a `costSplitManual`: o operador distribuiu à
mão, e reabrir não pode re-ratear. Compra de um produto só não tem conferência —
o que foi pedido é o que chegou, e a grade seria uma tabela de uma linha para
não decidir nada.

## Os dois caminhos do "Lançar recebimento"

**Compra PENDENTE não se recebe** (13/09/2026): a opção aparece bloqueada no
menu da listagem. Pendente é a anotação de "preciso comprar isto" — o pedido
ainda não foi fechado, e é ali que o custo pode nem existir. O caminho é marcar
como a caminho primeiro, o que já exige o custo de que a entrada precisa.

1. **Produto já cadastrado (reposição).** `PurchaseReceiveDialog` pede só o
   que a compra não sabe — data da entrada e número da nota, que já vem com o da
   compra quando ela tem (24/09/2026). O preço de venda
   já vem do preço sugerido da compra (zero mantém o atual) e continua
   editável. Chama `POST /Purchases/{id}/receive`; o backend grava a entrada com
   a quantidade e o custo da compra, reconcilia as fotos da compra com a galeria
   do produto e marca como lançada, **numa transação**, usando `compra-<id>`
   como chave de idempotência: um segundo clique devolve a mesma entrada em vez
   de lançar o estoque duas vezes. Depois a tela navega para o detalhe do
   produto **já na aba Estoque**
   (`productStockTabPathname`, que escreve `?aba=estoque`), onde a entrada
   recém-gravada aparece: cair em Dados obrigaria a clicar numa aba para ver o
   efeito da ação que a pessoa acabou de confirmar.
   **Antes de navegar, os catálogos que o recebimento muda saem do cache**
   (26/12/2026, `forgetProductCatalogs`: grupos, etiquetas, galeria e imagens). Só
   invalidar não bastava: o detalhe monta o cadastro com o que estiver guardado,
   mesmo velho. O produto que ganhou variação no recebimento abria como simples, e
   o Salvar voltava com "Não é possível desabilitar variações" (05/11 e 09/12/2026).
2. **Produto novo.** Navega para `/produtos?compra=<id>`
   (`productFromPurchasePath`). `useProductDetailFromUrl` lê o parâmetro,
   busca a compra e abre o cadastro **preenchido** — nome, descrição, fotos,
   preço sugerido (sem ele, 40% sobre o custo unitário) e, desde 13/09/2026,
   **departamento e categoria** — e, desde 24/09/2026, o **código de barras** e o
   **nº da nota** digitados na compra (o código é conferido no catálogo ao abrir,
   como se fosse bipado). Sobram as variações. A aba
   Estoque então abre com a entrada da compra já pronta (fornecedor, quantidade,
   custo) e confere se ela fecha com o total pago (26/12/2026, seção 2 de
   `features/stock-entries/README.md`); ao gravar a entrada, `mark-received` fecha
   a compra vinculando produto e entrada. Ver `features/products/README.md`, seção "Cadastro a
   partir de uma compra".
   **Se o código bipado ali já for de um produto** (15/09/2026), o cadastro é
   interrompido por uma modal que manda ajustar o vínculo aqui e traz a pessoa de
   volta para `/estoque/compras?compra=<id>` — ver a seção 4.2 daquele README. O
   conserto é nesta tela porque é a COMPRA que está dizendo "produto novo"; e
   ajustada ela, o recebimento passa a ser o caminho 1, que nem abre cadastro.

## Decisões de implementação

- **O Dashboard não avisa mais das compras em aberto** (23/12/2026, pedido do
  dono). A faixa âmbar com as Pendentes e as A caminho, criada em 15/09/2026,
  saiu com o hook que a alimentava; o topo do Dashboard ficou só com o alerta de
  reposição. O que está por chegar se vê aqui, na aba "Não lançadas", que é a
  que a tela abre. O `GET /Purchases/summary` continua na API, sem consumidor.
- **Fechar com algo digitado pergunta antes** (15/09/2026). O clique no fundo
  fechava a modal e levava o formulário inteiro junto — fornecedor, quantidade,
  totais, as fotos que acabaram de subir —, sem nada explicando o que
  aconteceu. Agora os quatro caminhos de fechar (fundo, Esc, X e "Cancelar")
  passam por `requestClose`, e com `dirty` a confirmação aparece. É o mesmo
  padrão do cadastro de produto.
  - **Só gesto do operador suja o formulário.** O preenchimento automático usa o
    `setForm` cru: a grade que nasce quando as variações chegam, a categoria e a
    galeria do grupo escolhido, o departamento derivado da categoria e o preço
    pela margem. Sem essa separação, abrir uma compra e fechá-la sem digitar
    nada já perguntaria — e a pergunta que aparece à toa é a que ninguém lê.
  - Mexer na **galeria** conta: a lista da modal é a do grupo, e remover uma
    foto ali remove do produto quando a compra é salva.
  - **Compra lançada fecha direto**: ela abre em leitura e não tem o que perder.
- **A URL diz qual compra está aberta.** Clicar na linha abre a modal e
  escreve `?compra=<id>` na barra de endereços (`/estoque/compras?compra=12`);
  fechar a modal tira o parâmetro. Quem chega por esse link cai na mesma
  modal — a compra é buscada pelo id (`usePurchaseFromUrl`), porque ela pode
  estar em outra página ou fora do filtro padrão. É o que permite copiar o
  link e mandar a compra a alguém. Query string, e não segmento de rota, de
  propósito: a listagem está mesmo aberta com um detalhe pendurado, e fechar
  devolve a lista como estava. O voltar do celular fecha a modal, como em todo
  diálogo do Admin (`lib/screen-history.ts`), e com algo digitado pergunta antes.
- **A tela abre em "Não lançadas"** (Pendente e A caminho), e o filtro de
  situação tem essa opção além de "Todas as situações" e das três situações.
  A tela responde "o que ainda está por chegar"; a compra lançada já virou
  entrada e vive na aba de estoque do produto, e aqui só empurraria para baixo
  o que ainda precisa de ação. A API recebe `onlyOpen=true`
  (`purchasesStatusParams` traduz o valor do select); o filtro se soma ao de
  situação em vez de substituí-lo.
- **Cem linhas por página** (13/09/2026). A tela abre no que está por chegar —
  dezenas de linhas, não milhares —, e paginar isso esconde parte do que a pessoa
  veio olhar de uma vez. Cem é também o teto que a API aceita
  (`Math.Clamp(size, 1, 100)`), então pedir mais não traria mais; a paginação
  continua na tela para "Todas as situações", que inclui o histórico de lançadas
  e cresce sem parar.
- **As colunas de dinheiro respondem "por quanto entrou, por quanto sai e quanto
  sobra"** (Custo, Preço e Margem desde 22/10/2026, pedido do dono). O **Custo** é
  o unitário final, que o lote vai gravar — o percentual de desconto ou acréscimo
  que ficava ao lado saiu, e continua na compra. O **Preço** é o de venda contra o
  qual a margem é calculada (`purchaseSalePrice`: o sugerido na compra e, sem ele,
  o atual do produto; traço sem nenhum dos dois). A **Margem** usa as faixas de
  cor de toda tela que mostra margem. O **total final saiu** em 13/09/2026: é a soma de um pedido cujo
  tamanho varia, e R$ 1.500 ao lado de R$ 30 não diz qual compra foi melhor.
  Continua a um clique, na compra. A margem sai de `purchaseMarginPercent`: custo
  unitário contra o preço sugerido da compra e, sem ele, contra o preço que o
  produto já tem — **traço, nunca zero**, quando falta um dos dois, porque zero
  leria como "vende no custo".
- **A listagem encolhe por prioridade, não por sorte.** Abaixo de `2xl` saem
  **Custo**, **Preço**, **Margem** e **Data da compra**, e ficam produto,
  fornecedor, quantidade, situação e ações. Com todas as colunas a tabela pede mais de
  1.200px, e a área útil de um notebook Full HD a 125% de zoom — ou do monitor
  auxiliar da loja — é de ~1.140px: aparecia uma barra de rolagem horizontal e o
  que caía fora da tela era a ponta direita, ou seja, a situação e o menu de
  opções. Os quatro valores continuam a um clique, porque a linha abre a compra; a
  barra de rolagem não tinha atalho.
- **O nome do produto NÃO é link para o cadastro** (13/09/2026): clicar nele abre
  a compra, como o resto da linha. Era link, e o gesto mais natural de uma lista
  de compras fazia a única coisa que não era "ver esta compra". O cadastro do
  produto virou uma opção do menu, **no lugar de "Abrir link da compra"** — e ela
  fica desabilitada quando o produto ainda não existe, em vez de sumir, para a
  linha ter sempre o mesmo menu.
- **O nome do produto tem teto de largura (`max-w-[20rem]`).** Sem ele o
  `truncate` não vale nada: em tabela de layout automático a largura mínima da
  coluna é a do conteúdo, e texto `nowrap` mede o nome inteiro. Um nome de 63
  caracteres pedia sozinho ~600px e estourava a tabela mesmo com colunas
  escondidas. O nome completo fica no `title` e na compra.

- `usePurchases` (listagem, situação, exclusão, recebimento), `usePurchaseForm`
  (formulário e gravação), `usePurchaseImages` (as quatro entradas de foto,
  proxy, compressão e upload) e `usePurchaseVariations` (a grade) são quatro
  hooks para nenhum arquivo passar de 300 linhas; a página só compõe.
- **Três ajustes acontecem durante o RENDER, não num efeito.** A montagem da
  grade, a resolução do departamento a partir da categoria e o preenchimento do
  preço sugerido. Em todos, a condição se desfaz sozinha depois do ajuste; num
  efeito seria preciso guardar "já fiz este" para não refazer a cada render — e
  refazer apagaria o que o operador acabou de digitar.
- **A galeria e a categoria do grupo são buscadas na hora de ESCOLHER o
  produto**, com `await` direto no serviço em vez de `useQuery`: acontece uma vez,
  no gesto, e o que interessa é o estado do servidor naquele instante — cache aqui
  só serviria para devolver uma galeria que a tela de Produtos já mudou. Enquanto
  a busca corre, o salvar fica travado (`loadingGroup`): gravar antes gravaria a
  compra sem fotos e, numa edição, esvaziaria a galeria do próprio produto.
- **A listagem mostra "N variações" no lugar do código de barras** quando a
  compra tem mais de um item: o código é de UMA delas e não representa o pedido. O `usePurchaseForm` reexporta o de imagens
  inteiro, então a tela continua vendo um objeto só.
- Busca e filtro voltam para a página 1 nos próprios setters, não em efeito.
- Invalidar o prefixo `["purchases"]` alcança lista e itens; o recebimento
  invalida também `products`, porque mexe em estoque e custo do produto.

## No celular (06/10/2026)

- **Listagem:** fornecedor, quantidade e situação embaixo do nome, que quebra
  linha; o "Lançar recebimento" travado diz o motivo dentro do item.
- **Registrar e lançar recebimento:** botões presos ao pé da tela
  (`MOBILE_STICKY_FOOTER`, em `components/mobile-footer.ts`). O `bottom` do
  sticky é NEGATIVO, igual ao `p-6` do diálogo: ele conta a partir da borda
  interna do respiro, e com `bottom-0` a barra grudava 24px acima do pé.
- As grades de variação estreitam as colunas no celular e põem o estoque
  embaixo do nome; o texto do campo de busca de produto não vaza mais.
