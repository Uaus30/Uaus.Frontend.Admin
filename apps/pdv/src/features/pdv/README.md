# Feature PDV (ponto de venda)

A tela de balcão: busca de produto, carrinho, checkout com N formas de pagamento, histórico do turno, baixa de estoque e operação offline. `pages/pdv.tsx` só compõe — ela não faz query, mutation nem conta. Tudo que decide alguma coisa mora aqui.

A referência do modo offline (IndexedDB, fila, snapshot) é `apps/pdv/docs/offline.md`; este README cobre o que a tela faz com isso.

## Estrutura de Arquivos

### Hooks

- `hooks/use-pdv-operator.ts`: operador autenticado (`/me`) e o desvio para o login. Sem `retry` — um 401 vira redirecionamento na hora, não três tentativas com o operador olhando para um spinner.
- `hooks/use-pdv-payment-methods.ts`: formas de pagamento em uso, mesclando a API com a cópia da base local, mais o mapa `id → nome` que os cupons de vendas antigas usam.
- `hooks/use-pdv-counter.ts`: o balcão. Busca, entrada no carrinho, foco do leitor de código de barras, pausar e retomar venda.
- `hooks/use-product-search.ts`: estado da busca de produtos, disparo por digitação e leitura de código de barras. Usado pelo balcão **e** pelo diálogo de baixa.
- `hooks/use-stock-correction-return.ts`: a volta do "Corrigir estoque" — relê o saldo dos produtos anotados quando o PDV fica visível de novo (seção 10.2).
- `hooks/use-debounced-value.ts`: o par de parâmetros de toda busca digitada do PDV (`400ms` / `3 caracteres`) e o debounce genérico.
- `hooks/use-sale-checkout.ts`: confirmação do pagamento — validações, gravação (API ou fila) e o cupom, entregue à tela de encerramento. É onde o CRUD de Cupom entra (ver "Ponto de extensão" abaixo).
- `hooks/use-sale-closing.ts`, `hooks/use-type-ahead.ts`: a tela de encerramento da venda e o repasse do que se digita com ela aberta (regra 20).
- `hooks/use-sale-history-actions.ts`: cancelar, reimprimir e reabrir para edição uma venda já registrada.
- `hooks/use-sales-report.ts`: relatório consolidado do turno.
- `hooks/use-pdv-session-actions.ts`: abrir caixa, pedir o fechamento e sair do PDV.
- `hooks/use-stock-write-off-draft.ts`: rascunho da baixa de estoque do menu (motivo, itens, observação).
- `hooks/use-cart-write-off.ts`: a baixa pelo carrinho (regra 23). As duas baixas gravam por `hooks/use-write-off-submit.ts`, com os mesmos avisos.
- `hooks/use-offline-queue.ts`: as duas filas locais (vendas e baixas) e as ações do painel offline.
- `hooks/use-pdv-dialogs.ts`, `hooks/use-receipt-printer.ts`: estado dos modais e impressão que não derruba a venda.
- `hooks/use-receipt-share.ts`, `hooks/use-receipt-image.ts`, `hooks/use-receipt-share-actions.ts`: o comprovante compartilhado como imagem — o pedido, a imagem desenhada e o que cada botão faz (regra 18).

### Lib (funções puras, com teste)

- `lib/build-sale-payload.ts`: carrinho + checkout → payload da venda. Desconto separado do preço, taxa pela parcela ativa.
- `lib/build-sale-receipt.ts`: venda gravada + carrinho → `ReceiptData`.
- `lib/format-queue-time.ts`: data curta do painel offline.
- `lib/stock-correction.ts` e `lib/stock-correction-action.tsx`: o atalho "Corrigir estoque" — anotação dos produtos, disponibilidade e o botão dos avisos (seção 10.2).
- `lib/cart-write-off.ts`: o carrinho agrupado por produto para a baixa, e o aviso do que fica de fora (regra 23).
- `lib/receipt-image-share.ts`: as saídas da imagem do comprovante (folha de compartilhar, copiar, baixar) e a ordem dos botões por aparelho (regra 18).

### Componentes

`components/pdv-header.tsx` e `pdv-main-menu.tsx` (cabeçalho e menu sanduíche), `pdv-search-panel.tsx` (coluna esquerda), `pdv-cart-panel.tsx` + `pdv-cart-item.tsx` (coluna direita), `pdv-dialogs.tsx` (todos os modais), `preferences-dialog.tsx`, `confirm-discard-dialog.tsx`, `write-off-items-list.tsx`, `offline-queue-rows.tsx`, `offline-status-cards.tsx`.

## Regras de Negócio

### Preço promocional já na busca (05/10/2026)

A linha da busca mostra o preço com a promoção, como o carrinho vai cobrar:
relâmpago e Dia a Dia com o de tabela riscado acima e o selo do tipo (com o
limite por cliente); combo com o preço normal e o resumo no selo
(`PdvSearchResultPrice`). A regra de anúncio é a do `@workspace/core`, com a
mesma conta de unidade e a mesma precedência do carrinho; a lista e o relógio são
os da venda em curso, quando há uma (`useSearchResultPrice`) — senão a busca
anunciaria um preço e o carrinho cobraria outro na virada de uma relâmpago.

### 1. A venda tem dois caminhos, e o cupom não sabe qual foi

Com conexão, a venda vai inteira para a API numa requisição atômica e sai com número definitivo. Sem conexão, entra na fila local e o cupom sai com número provisório (`OFF-n`), carimbado como pendente de sincronização. **Os dois caminhos debitam o estoque local**, então a venda seguinte já enxerga o saldo certo.

Uma reedição regrava a venda existente e **exige** conexão: não há como atualizar na fila uma venda que só existe no servidor.

**Sair da edição sem salvar** (23/12/2026): "Sair da edição" fica ao lado de "Editando #N" (`editing-sale-status.tsx`), inclusive com o carrinho vazio e na busca do celular em pé; o DESCARTAR EDIÇÃO da engrenagem faz o mesmo. A venda continua registrada como estava. Cancelar pelo histórico a venda que está em edição encerra a edição junto: o servidor recusa regravar venda cancelada, e o caixa ficava preso, sem salvar nem sair.

Os três resultados possíveis são normalizados em `SavedSale` (`types.ts`) antes de qualquer coisa depender deles. Sem isso, cada ramo (aviso, cupom, histórico) se ramificava de novo.

### 2. Chave de idempotência é do checkout, não da tentativa

`saleClientReference` nasce no primeiro clique em "Confirmar" e é reutilizada em toda retentativa daquele mesmo checkout. Se o POST chegou ao servidor mas a resposta voltou como erro (um 504 de proxy), o reenvio com a MESMA chave é reconhecido pelo índice único de `ClientReference` — com chave nova a cada clique, o servidor gravaria uma segunda venda idêntica. Ela só é liberada quando a venda confirma, é descartada ou é pausada. A baixa de estoque usa exatamente a mesma mecânica, com a chave presa ao rascunho.

### 3. Desconto viaja separado do preço

No payload, `unitPrice` é o que o cliente pagou e `discount` é o abatimento por unidade; `unitPrice + discount` reconstrói o preço de tabela **do momento da venda**. É disso que dependem o relatório de descontos e qualquer auditoria de cupom.

A mesma regra explica a reedição: ao reabrir uma venda, o preço de tabela vem da própria venda, e não do cadastro de hoje — usar o preço atual reescreveria o histórico (mudar o preço no admin alteraria retroativamente o desconto de uma venda antiga).

Há três caminhos para descontar (diálogo de desconto da venda, preço digitado na linha do carrinho, remoção do desconto) e todos passam por `computeDiscount` do `@workspace/core`. Preço acima do de tabela é recusado: gravaria desconto negativo.

### 4. Taxa de parcelamento sai da parcela ativa

A taxa é calculada no PDV sobre o percentual da parcela **ativa** daquela forma de pagamento. Parcela inativa — ou forma que veio da base local sem aquela parcela — vale zero, nunca a taxa de outra parcela.

O pagamento do checkout é inicializado **uma vez** por abertura. Sem esse guard, qualquer refetch de `/PaymentMethods` em segundo plano (foco na janela, reconexão invalidando o cache) trocava a identidade do array e a seleção do operador — cartão, parcelas, divisão, valor recebido — era silenciosamente substituída pela primeira forma da lista.

**Com uma forma só, o valor dela é o total de agora** (26/12/2026, `hooks/use-checkout.ts`): é derivado, e não guardado na abertura. O total muda com o pagamento já aberto — o prêmio do cartão fidelidade, o cupom pelo F4, o vale-troca, o cliente trocado —, e o valor da abertura ficava velho: o "Confirmar Pagamento" travava sem dizer por quê, e o troco saía sobre o total antigo. A forma, as parcelas e o valor recebido continuam os escolhidos. Dividir o pagamento parte do total de agora; dali em diante valem os valores digitados, e a tela mostra o que falta ou sobra.

### 5. Movimento pendente trava o turno

Fechamento de caixa e saída do PDV consultam a soma de **vendas e baixas** que o servidor ainda não conhece. Fechar com fila pendente contaria uma gaveta que o servidor não conhece; sair deixaria movimento preso neste navegador — e o logout limpa o cadastro local, então o operador seguinte nem saberia da pendência. Antes de recusar o fechamento, o PDV tenta sincronizar: na maioria das vezes a fila sobe e o operador segue direto.

Descartar um movimento recusado **não devolve estoque local**: a recusa já devolveu o saldo quando o movimento saiu do ar, e devolver de novo inflaria a base local.

### 6. Sem caixa aberto, sem venda — quando a loja usa caixa

`resolveCashRegisterMode` (em `lib/cash-register-mode.ts`) traduz a configuração da empresa nas perguntas que a tela faz. Com controle de caixa, a tela fica bloqueada pelo diálogo de abertura e a venda exige `cashRegisterSessionId`. A **baixa de estoque nunca exige sessão**: é movimento de estoque, não de dinheiro — quem resolve o turno dela é o servidor.

### 6.1. A conferência de estoque não pausa mais o balcão (10/12/2026)

De 23/09 a 10/12/2026, a conferência de estoque aberta congelava o estoque e o
PDV ficava impedido de vender. A conferência passou a ser contínua — um produto
por vez, no admin, com a loja vendendo —, e o congelamento saiu: não há mais
faixa, consulta de status nem FINALIZAR travado por ela. O "Corrigir estoque" do
balcão continua abrindo a contagem da variação no admin, e essa contagem também
deixa o produto em dia na conferência.

### 7. O cursor pertence ao campo de busca

O caixa é operado com leitor de código de barras, que digita no campo focado. Todo caminho que encerra uma venda devolve o cursor para a busca; nenhum caminho o refoca no meio de uma venda, porque isso roubava o cursor de quem estava editando a quantidade ou o preço de um item. Uma leitura de código de barras (termo que casa exatamente com **um** produto) não passa pela lista de resultados: o produto vai direto ao destino e o campo é limpo.

**Botão do balcão não fica com o cursor** (26/12/2026, `keepScannerFocus` em `src/lib/scanner-focus.ts`). Com o cursor no botão, os números do bipe seguinte se perdiam e o Enter do leitor acionava o botão de novo: depois de um clique no "+" do carrinho, o produto anterior ganhava uma unidade e o bipado não entrava na venda. O clique age e devolve o cursor ao campo marcado com `data-scanner-field` — a busca do balcão ou, dentro de um diálogo, o campo de produto dele. Botão novo no balcão leva o `onMouseDown={keepScannerFocus}`. No celular nenhum campo é marcado: lá não há leitor de mão, e focar a busca abriria o teclado por cima da tela.

### 8. Busca: 400ms e 3 caracteres, em toda a tela

Eram três debounces copiados com números diferentes (600ms/3 no balcão e na baixa, 400ms/2 no consumidor). O par único está documentado em `hooks/use-debounced-value.ts`: 400ms ainda absorve a rajada do leitor (que emite o código inteiro em menos de 100ms) sem meio segundo de tela parada; 3 caracteres evitam disparar no meio de qualquer palavra e voltar com o teto de 20 resultados.

Como a digitação já dispara sozinha, **não há botão de buscar**. O formulário continua ali por causa do Enter, que é a única saída para um termo com menos de 3 caracteres. **Esc limpa o campo**, igual ao "x" — o balcão trabalha sem tirar a mão do teclado.

### 9. Busca sem resultado não é erro

"Não encontrei" aparece dentro da lista de resultados, no lugar do primeiro item, e **não** vira toast. O aviso pipocava a cada termo digitado pela metade (o debounce dispara com 3 caracteres) e gastava o mesmo toast vermelho que carrega "estoque insuficiente" — o operador aprendia a dispensar vermelho sem ler. Offline o texto ganha uma segunda linha sobre a base local: ali "não encontrei" quase sempre quer dizer "o catálogo não foi baixado", e essa diferença decide se ele procura outro termo ou vai atrás do snapshot.

Por isso `useProductSearch` expõe `notFound` separado de `results`: antes da primeira busca a lista também está vazia, e a tela precisa distinguir "ainda não procurei" de "procurei e não existe".

### 10. Produto zerado vai para o fim da lista

`lib/product-search.ts` ordena os dois caminhos da busca (API e base local) deixando estoque zero por último, com ordenação estável para não embaralhar a relevância que a API devolveu. Zerado não pode ser vendido nem baixado; no topo, com o teto de 20 resultados, ele empurrava para fora da tela o item que o operador consegue usar. Continua aparecendo — sumir com ele faria o operador concluir que o cadastro foi apagado.

### 10.2. "Corrigir estoque": do balcão para a aba Estoque do admin (20/10/2026)

Fase 3 do plano de grupo × variação (14/10/2026). Quando o caixa recusa por **"Produto sem estoque"** ou **"Estoque insuficiente"** e a mercadoria está na mão do cliente, o erro é do sistema, e o operador não tinha saída ali. O caixa nunca vende consumindo o lote de outra variação: o dono recusou isso como "gambiarra, brecha para bug" (14/10/2026). A saída é o atalho **Corrigir estoque**, que abre o produto no admin, em nova aba, na aba Estoque da própria variação e com a contagem já aberta (`adminStockCorrectionUrl`, em `src/lib/admin-links.ts`).

- **Onde aparece:** na linha "Sem estoque" da busca (ícone com a dica "Corrigir estoque" no balcão; botão com o texto "Corrigir" no celular, onde o toque não mostra dica), no aviso vermelho do bipe e do "+" do carrinho (`lib/stock-correction-action.tsx`) e no aviso da câmera do celular, que cobre o toast (`ScanFeedback.action`, em `packages/ui`). No celular o atalho aparece a pedido do dono (20/10/2026), mesmo abrindo o navegador por cima do app — o lápis de editar continua escondido lá.
- **Quando não aparece:** sem internet ou sem saber onde o admin está (`canCorrectStock`). O admin não abriria, e a sobra da contagem vira lote com custo no servidor.
- **A volta:** o atalho anota o produto (`lib/stock-correction.ts`, por 30 minutos), no `localStorage` do aparelho — no celular o sistema pode encerrar o app instalado enquanto a pessoa está no admin, e só em memória a anotação sumia junto. Quando o PDV volta a ficar visível (`visibilitychange` ou `focus`), quando ele abre e quando a internet volta, `hooks/use-stock-correction-return.ts` relê o saldo pela busca do balcão e o põe na linha do carrinho (`refreshAvailableStock`; na reedição de venda, somado às unidades que a própria venda levou na linha, `editReservedQuantity`), na base local (`refreshLocalStock`, descontando os débitos da fila que o servidor ainda não conhece) e na lista da busca (`applyStock`, sem buscar de novo — rebuscar poderia cair no caminho do bipe e pôr o produto sozinho no carrinho). Produto que voltou com saldo sai da anotação e ganha o aviso "Estoque atualizado"; o que segue zerado fica para a próxima volta.

### 10.1. A foto amplia na busca e no carrinho, pelo mesmo componente

`PdvCartItemImage` nasceu no carrinho e desde 05/09/2026 também é a miniatura da lista de resultados (`PdvSearchPanel`), abrindo a ampliação para a direita. Escolher entre "...CONICA" e "...RETA" por um quadrado de 48px era chute, e a ampliação já existia a um painel de distância. Na lista o clique da foto é segurado por um `stopPropagation`: sem ele, tocar para conferir a variação adicionaria o item ao carrinho.

### 11. A tela espera a configuração da loja, não só o operador

`pages/pdv.tsx` só monta o balcão depois que **as três** respostas chegaram: operador, configuração da loja e sessão de caixa. Faltava a do meio, e a falta explicava um bug de foco intermitente que ninguém conseguia reproduzir.

A corrida era esta: enquanto `/CompanySettings` não responde, o padrão em uso é "loja **sem** controle de caixa" (`lib/cash-register-mode.ts`), e com esse padrão a consulta de sessão nasce desligada — logo `loadingSession` é falso. Como `/me` responde primeiro, a tela era liberada. Quando a resposta de verdade chegava dizendo que a loja usa caixa, a consulta ligava, `loadingSession` ia de falso para **verdadeiro** e o `return` do spinner desmontava o PDV inteiro.

Ele voltava com um `<input>` novo, sem cursor. Quem tinha acabado de clicar no campo de busca precisava clicar de novo, e nada devolvia o foco: o efeito que refoca depende de `sessionId` mudar (regra 7), e ele já tinha mudado — a cópia local da sessão responde antes da API, então `sessionId` era preenchido com o campo ainda inexistente e o `focus()` caiu numa ref nula. Era intermitente porque dependia das duas corridas ao mesmo tempo: o operador clicar naquela fresta, e o IndexedDB ganhar da rede.

Esperar pela configuração fecha a janela — quando ela chega, a consulta de sessão liga com o spinner ainda na tela. Por isso `useCompanySettings` expõe `isLoading`: é a diferença entre "a loja não usa caixa" e "ainda não sei se usa", e só quem decide layout precisa dela. Falha ao ler a cópia local **encerra** a espera; do contrário um IndexedDB bloqueado prenderia o PDV no spinner.

### 12. Forma de pagamento na ordem de cadastro

O checkout lista as formas por ID crescente. Sem ordenar, a lista herdava a ordem de quem respondeu (paginação da API num caminho, chave do IndexedDB no outro) e as formas trocavam de lugar ao cair a conexão — e o operador clica por posição. Por ID, o que a loja usa desde sempre fica no topo.

### 13. Cupom abaixo da compra mínima fica suspenso, e não vai na venda

Desde 01/10/2026 o cupom pode ter compra mínima. Abaixo dela o cupom **continua no carrinho e abate zero**, com a linha amarela "faltam R$ X" (`couponShortfall`, em `stores/pdv-cart.ts`). Ele não sai sozinho, para o operador não redigitar o código depois de bipar o resto. Se a venda for finalizada assim, `buildSalePayload` e `buildSaleReceipt` o deixam de fora: mandar o cupom faria o servidor recusar a venda inteira com o cliente no balcão. A base é a mesma do abatimento — subtotal menos o desconto da venda —, e é a que o servidor confere.

### 14. Cliente da venda: botão no carrinho, F2, busca pelo número e cadastro rápido

Desde 01/10/2026 (programa de fidelidade) o cliente se identifica **no carrinho**, pelo botão Cliente ou pelo F2 — não só no checkout, porque o programa precisa dele antes de fechar. O diálogo (`customer-dialog.tsx`) busca pelo número que o cliente disser: telefone até sem DDD, CPF com ou sem máscara, ou o nome. A regra é a do servidor (`parseCustomerSearch` no `@workspace/core`, `CustomerService.ApplySearch` no backend), e a busca sem internet (`filterCustomers`) segue a mesma. Quando o número aponta um cliente só, sem dúvida (telefone ou CPF exatos, ou o telefone que termina com o número dito sem DDD — `isUnambiguousMatch`), o diálogo escolhe sozinho e fecha.

Não achou: o cadastro rápido nasce com o que foi digitado (`prefillFromSearch`). Desde 06/12/2026 são **quatro campos à vista**: nome, telefone, sexo e faixa de idade — nome, sexo e faixa obrigatórios, e o telefone pode dar lugar ao CPF. Sexo e faixa passaram a obrigatórios porque o relatório "Perfil dos clientes" compara quem se cadastra com quem só compra; o nascimento, quando informado, já dá a faixa. O resto (CPF, cidade, como conheceu, nascimento, observações) fica em **"Mais dados"**, recolhido — abre sozinho quando o CPF veio da busca ou quando um erro mora lá dentro. O que está preenchido fica verde. Confere com as mesmas regras do servidor (`checkCustomerIdentity`) antes de mandar.

- **Com internet**, `POST /Customers` na hora e a venda sai com o ID. Telefone ou CPF que já é de outro cliente volta 409 com quem é, e o diálogo oferece "Usar este cliente".
- **Sem internet** (ou servidor fora, 5xx), o cadastro vai **junto com a venda** (`newCustomer` no `PdvConsumer`, no payload e na fila). O servidor acha quem tem aquele telefone ou CPF, ou cria, quando a venda sobe. O operador não espera a rede para atender.

A **reedição** de uma venda carrega o cliente DELA (`consumerFromSale`), e nunca o que estava no carrinho: com o botão Cliente funcionando de carrinho vazio, a Maria escolhida antes de abrir a reedição iria parar na venda do João.

O checkout mostra o cliente escolhido (com Trocar e Tirar) ou o mesmo botão; o "CPF na nota" avulso continua lá, e não participa do programa. **No carrinho, o botão Cliente mora na engrenagem** ("CLIENTE (F2)", ou "TROCAR CLIENTE" depois de identificado; o F2 continua), e o cliente aparece numa linha só com o cartão fidelidade (regra 15). Os números de clientes ficam no **Desempenho**, e não no carrinho (pedido do dono, 01/10/2026: a tela do caixa é HD): desde 06/12/2026, um bloco verde "Clientes · Neste turno" (ou "Hoje", sem controle de caixa) com as primeiras compras, as vendas com cliente identificado, as vendas sem cadastro com perfil anotado e os vales de volta entregues (`countIdentifiedSales`, `customer-goals-card.tsx`). Venda cancelada não conta em nenhum deles. A marca de vale e o perfil anotado releem a lista do período (`invalidatePeriodSales`).

### 15. Cartão fidelidade no balcão (01/10/2026)

Com o cliente identificado, internet e o programa ligado, o PDV busca o cartão dele (`GET /Loyalty/customers/{id}`, `useCustomerLoyaltyQuery`) e mostra o programa no carrinho, na linha do cliente descrita logo abaixo: **azul** quando falta valor para o carimbo, **dourado** quando a compra vai ganhar o carimbo, **verde** com o prêmio aplicado. O mínimo conta a compra antes do prêmio (subtotal menos o desconto manual e menos o cupom pelo código — a mesma base do servidor, total mais o prêmio): a compra que troca os R$ 5 também carimba.

**No carrinho, cliente e cartão são uma linha só** (`pdv-cart-customer-compact.tsx`), com o primeiro nome: dourado "Wagner vai ganhar 1 carimbo" (ou "Wagner vai completar o cartão!", quando o carimbo desta compra fecha o cartão), azul "Wagner: faltam R$ X para o carimbo", ou só o nome (com "7/10") antes do primeiro item; o verde "Prêmio R$ 5,00 · Guardar"; o extrato e o X que tira o cliente. Sem cliente, a linha não existe. O monitor do caixa da loja é HD: medido em 1366×768 em 01/10/2026, o cliente com o contador e as três caixas do programa tiravam 151px da lista de itens — com cliente e prêmio, ela caía de 377px para 226px, uns dois itens à vista. A conta do programa mora em `useLoyaltyCard`.

- **O prêmio entra sozinho** (`useLoyaltySync`, montado em `PdvDialogs`): o primeiro trocável (o que vence antes) vira o cupom da venda, com `loyaltyRewardId`, e vai pelo canal "cartão" (`channel: 2`). Abaixo da compra mínima do prêmio, ele fica suspenso como qualquer cupom com mínimo (regra 13). "Guardar para a próxima" tira o prêmio desta venda; "Usar o prêmio" devolve. Cupom pelo código já aplicado fica — um cupom por venda. Trocar ou tirar o cliente tira o prêmio do cliente anterior. A reedição não aplica prêmio.
- **Sem internet não há cartão**: o card não aparece, e o carimbo entra quando a venda subir. O prêmio aplicado antes de a internet cair vai na fila com o canal e o prêmio; o servidor o reserva ou, se outro caixa já o trocou, grava a divergência sem recusar a venda paga.
- **Depois da venda com cliente**, o cartão digital aparece na tela de encerramento (`sale-closing-loyalty.tsx`, regra 20): as casas do trecho até o próximo prêmio (`cardSlots`, que segue o `nextRewardAt` do servidor: abaixo do meio com o prêmio do meio já liberado — um ajuste tirou carimbo —, o trecho vai até o último), as carimbadas em estrela dourada e a ganha agora brilhando (`LoyaltyStampSlots`, do `@workspace/ui`, o mesmo cartão do extrato, desde 07/12/2026). Na compra que completa o cartão são **dois carimbos de uma vez** — o último do cartão que fechou e o extra do novo —, e o cartão digital desenha os dois trechos (`describeLoyaltyResult`). Depois, o prêmio liberado e a pergunta "Já carimbou o cartão de papel? É o 8º carimbo." (ou, no cartão completo, "Recolheu o cartão completo e entregou um novo com 1 carimbo?"), com o botão "Carimbei"/"Entreguei" que só fica verde — lembrete, nada é gravado.
- **Nenhuma venda imprime sozinha** desde 06/12/2026 (regra 20). Com o cartão, o comprovante leva o saldo por padrão (caixa marcada na tela de encerramento).
- **Extrato** (`loyalty-statement-dialog.tsx`), pelo ícone no cliente do carrinho ou pelo botão "Extrato" da tela de encerramento: o cartão inteiro em estrelas, que aparecem uma a uma (sem o pulo para quem pediu ao sistema menos animação), o que falta para o prêmio, os prêmios em selo (verde trocado, âmbar disponível, apagado vencido; o prêmio trocado também ganha o selo verde na casa dele) e o histórico com +N/−N, o motivo, a venda e quem ajustou — o mesmo extrato do admin (07/12/2026). A impressão na impressora do caixa (`printLoyaltyStatement`) não mudou.
- O cupom associado ao programa ligado, digitado pelo código, é recusado pelo servidor: ele só vale como prêmio. Com o programa desligado, ele vale pelo código como qualquer cupom.

### 16. Um carrinho só: o compacto (07/10/2026)

Até 07/10/2026 as Preferências ofereciam dois rodapés: o estendido, com desconto, cupom, pausar, cancelar e o botão Cliente sempre à vista (e as três caixas do programa de fidelidade), e o compacto, com tudo isso atrás da engrenagem. O estendido saiu a pedido do dono, junto com o PDV no celular: a altura que as três faixas de botões custavam é a que falta na lista de itens, e no celular deitado ela é a mais curta de todas. Terminal que estava no estendido abre no compacto; a chave `pdv-cart-layout` que ficou no navegador não é mais lida.

### 17. O PDV no celular: três formas de tela (07/10/2026)

Para a contingência — queda de luz e de internet, venda fora de hora — o PDV roda no celular com o mesmo login do caixa. `usePdvScreen` (`src/hooks/use-pdv-screen.ts`) decide a forma pelo tamanho da janela, e troca a cada giro:

- **Balcão** (`desk`): o que sempre foi. O monitor do caixa (1366×768) e o tablet continuam aqui.
- **Celular deitado** (`phone-landscape`, altura até 500px) — a forma preferida do dono. Continua em duas colunas, porque largura há; falta altura (~390px). Cabeçalho de 48px numa linha só (caixa, espera, offline, tela cheia e menu; operador e calculadora vão para o menu), busca de 44px, carrinho sem a faixa "Resumo da Venda" e linhas compactas.
- **Celular em pé** (`phone-portrait`, largura até 767px): uma coluna. A busca e o carrinho são vistas separadas (`usePhoneCartView`), e a barra do pé (`PdvPhoneCartBar`) mostra itens e total e leva ao carrinho. Bipar não troca de vista: o operador adiciona vários itens seguidos, e o pulso do contador, com uma vibração curta, confirma cada um. Carrinho que esvazia (venda finalizada, pausada ou cancelada) volta para a busca.

Uma forma por vez no DOM, nunca as duas: o campo de busca é um só (`searchInputRef`), e é para ele que o cursor volta. No celular, os botões da linha do carrinho têm o tamanho do dedo e o preço tem letra de 16px (abaixo disso o iPhone amplia a tela ao tocar). O manifesto deixou de travar o app instalado deitado (`orientation: "any"`).

**A câmera é o leitor de mão do celular.** Ao lado da busca, só no celular e só com câmera utilizável (`canUseCamera`: HTTPS e permissão), ela abre o `BarcodeScannerDialog` do `@workspace/ui` — o mesmo leitor das Etiquetas e de Produtos do admin. `useCameraScan` procura o código lido pela mesma busca do balcão (servidor ou base local: sem internet a câmera continua achando o produto) e só põe no carrinho o produto de código **exato e único**, como o leitor de mão; o resto vira aviso embaixo do vídeo. A câmera fica aberta entre um produto e outro — passa-se a compra inteira, como no balcão. O `.wasm` do leitor (o iPhone não tem leitor nativo) está no cache do service worker.

**No celular o cursor não volta sozinho para a busca** (`autoFocus` de `usePdvCounter`): sem leitor de mão para recebê-lo, focar o campo só abria o teclado virtual por cima da tela no fim de cada venda. Escolher um produto da lista fecha o teclado. A regra 7 continua valendo no balcão. Campos de dinheiro abrem o teclado numérico (`inputMode="decimal"`), e todo campo tem no mínimo 16px no celular (`index.css`).

### 18. Compartilhar: o comprovante como imagem, pelo WhatsApp (07/10/2026; imagem em 06/12/2026)

Decisão do dono: no celular não há impressora, e o comprovante sai **só pelo WhatsApp**. A reimpressão do histórico passa por `useReceiptPrinter`, e é lá que a escolha acontece: no balcão imprime como sempre; no celular abre o `ReceiptShareDialog`. Na tela de encerramento (regra 20) o "Compartilhar" abre o mesmo diálogo, no balcão e no celular — que lá nem mostra "Imprimir". Nada é mandado sozinho: nem toda venda quer comprovante, mas na entrega (o cliente não está ali) ele é o único que o cliente recebe. O extrato da fidelidade e o relatório do caixa não passam por ali e continuam indo para a impressora — são do balcão.

**O comprovante vai como imagem** (pedido do dono, 06/12/2026: "como se fosse um cupom bem formatado", no modelo da InfinitePay, com letra fácil de ler, ícones, a logo e textura de fundo; em 07/12/2026, o papel ganhou o alto e o pé serrilhados, como a bobina destacada). A imagem é desenhada no próprio aparelho, sem internet (`renderReceiptImage` do `@workspace/receipt`), e o diálogo mostra a prévia antes de mandar. Os botões dependem do aparelho (`planShareActions`):

- **Celular:** "Enviar imagem" abre a folha de compartilhar do sistema com o arquivo; o operador escolhe o WhatsApp e o contato. Desistir da folha não é erro.
- **Computador:** "Copiar e abrir o WhatsApp" copia a imagem e abre a conversa do cliente; o operador cola (Ctrl+V). A cópia vem antes de abrir a conversa: com a aba nova na frente, o navegador recusa a área de transferência. O link do WhatsApp não carrega imagem, por isso não há envio direto.
- **Sempre:** "Baixar imagem" e "Enviar como texto" — o texto antigo (`buildReceiptText`), que também é a saída quando a imagem não monta.

Com o telefone do cliente da venda, a conversa abre direto com ele (`wa.me/55…`, `lib/whatsapp.ts`); sem telefone ou com número sem DDD, o WhatsApp pergunta o contato — mandar para um número incompleto seria mandar para outra pessoa. Sem internet o WhatsApp abre do mesmo jeito e envia quando a conexão voltar.

**O checkout no celular** tem o total e o "Confirmar Pagamento" numa barra presa ao pé (`CheckoutDialog` com `compact`): deitado, o diálogo tem ~370px, e o confirmar ficava depois do troco, só rolando. O valor recebido não ganha foco sozinho, para o teclado não cobrir as formas de pagamento antes da escolha.

### 19. O celular de contingência avisa quando está com o caixa de outro dia (07/10/2026)

A cópia local da sessão de caixa não tem validade. Um celular que não abriu o PDV com internet desde ontem, sem internet hoje, vende na sessão de ontem — que o computador pode já ter fechado — e cada venda dele é recusada quando a fila sobe, com preço e estoque de ontem. Sem internet, se a sessão em uso veio da cópia local e é de outro dia, ou a base local foi baixada em outro dia, o topo mostra o aviso vermelho com a data (`StaleLocalDataBanner`, regra em `lib/stale-local-data.ts`). Decisão do dono: **só avisar**, sem bloquear a venda. No celular deitado a faixa fica numa linha de 28px, com texto curto, como a do offline: as duas aparecem juntas, e com duas linhas comiam a lista do carrinho e cortavam o FINALIZAR num Android de 360px de altura. A hora da API vem sem fuso e já é a de Brasília, então o dia da sessão é o que está escrito; o da base, gravado pelo PDV com fuso, é o dia do aparelho.

O fechamento de caixa lembra de subir a fila do celular antes de fechar: ele confere só a fila do aparelho em que é feito. O roteiro de operação do celular de contingência está na base de conhecimento (`operacao/pdv-no-celular.md`).

### 20. Tela de encerramento da venda (06/12/2026)

Pedido do dono: toda venda termina numa tela só (`sale-closing-dialog.tsx`, estado em `useSaleClosing`), com ou sem cliente. Ela substituiu o aviso verde que sumia, a impressão automática e o cartão digital avulso (`loyalty-result-dialog.tsx`, apagado).

- **O que mostra:** "Venda #N finalizada" (ou "atualizada", na reedição; "registrada sem internet", com o número `OFF-n`), o total e o **troco em letra grande e verde**, o "Obrigado, Maria! Até a próxima ♥" para o cliente identificado (primeiro nome, sem gritar em maiúsculas — `greetingName`) e o cartão fidelidade (regra 15).
- **Comprovante só quando pedido.** A impressão automática saiu: a caixa do navegador cobria a tela e gastava bobina com quem não queria papel. No balcão, "Imprimir" e "Compartilhar"; no celular, só "Compartilhar" (decisão do dono, 06/12/2026). "Compartilhar" abre a imagem do comprovante por cima desta tela (regra 18), que continua embaixo. CPF na nota sem cadastro não é cliente do programa: não agradece pelo nome nem mostra cartão.
- **"Nova venda" vem focado:** Enter, Esc ou o clique fora fecham, e o cursor volta para a busca (regra 7).
- **O próximo cliente não espera.** O que o leitor bipa com a tela aberta fecha a tela e vai para a busca com o Enter do leitor (`useTypeAhead`); o produto entra no carrinho como sempre. Digitar um nome e parar (700 ms) também vai para a busca, sem disparar a busca na hora. Sem isso o primeiro bipe da venda seguinte caía no botão e se perdia.
- O estado guarda a última venda depois de fechar, para a tela não ficar vazia na animação de saída; a chave `seq` remonta o conteúdo, para o "Carimbei" de uma venda não vazar para a seguinte.

### 21. Lembretes do balcão: o cartão fidelidade e o vale de volta (06/12/2026)

Pedido do dono: o operador esquecia de oferecer o cartão fidelidade e de entregar o vale de R$ 5 da campanha. Os lembretes vêm de `GET /Pdv/reminders` (`usePdvReminders`, relido a cada 5 min e guardado no `localStorage` para valer sem internet): o programa ligado e o mínimo do carimbo, e o vale da campanha que está valendo (valor e compra mínima, cadastrados no admin em Campanhas).

- **No carrinho** (`pdv-cart-reminder.tsx`, só no balcão): um cartão pequeno no pé da coluna da busca — o carrinho não tem altura sobrando — que aparece quando a compra passa do mínimo do carimbo ("Ofereça o cartão fidelidade", com o botão do F2) e cresce quando passa do mínimo do vale ("Esta compra dá R$ 5,00 de desconto para 2027" — o ano é o do início do cupom do vale, e só aparece quando é um ano à frente; senão, "para a próxima compra"; `voucherReminderText` em `lib/cart-reminders.ts`). Embaixo, e não por cima da lista, para não cobrir o último produto encontrado. Anima cerca de 1 s quando aparece e quando cresce, e fica parado; com "reduzir movimento" no sistema, não anima.
- **O cartão sai com o cliente identificado** (a linha dourada do carrinho assume); **o vale fica**, porque ele não pede cadastro (decisão do dono, 06/12/2026).
- **O FINALIZAR pergunta** (pedido do dono, 10/12/2026: o operador continuava esquecendo de oferecer): quando o lembrete oferece o cartão — a mesma conta, em `useCartReminder` —, o FINALIZAR abre "Quer participar do cartão fidelidade?" (`loyalty-offer-dialog.tsx`, estado em `useLoyaltyOffer`) em vez do pagamento. O topo dourado com estrelinhas, o cartão novo da 1ª casa (esta compra, brilhando) até a do primeiro prêmio, com o presente, e "Com 5 carimbos, ganha R$ 5,00 de desconto" — o prêmio da configuração, que vem nos lembretes (`stampsPerCard`, `firstRewardAt`, `firstRewardType`, `firstRewardValue`; `describeLoyaltyOffer`). Sem esses campos (a cópia do aparelho de antes de 10/12/2026) a pergunta aparece sem o cartão. **Sim** abre a busca de cliente (com o "Cadastrar novo cliente"), e a venda segue para o pagamento quando ela fecha com o cliente identificado — também o cadastrado sem internet; fechada sem cliente, volta para a venda e o próximo FINALIZAR pergunta de novo. **Não** segue para o pagamento, e a mesma venda não pergunta outra vez (voltar do pagamento para tirar um item não repete a pergunta); a próxima venda pergunta — também a retomada das vendas em espera, mesmo no "Pausar a atual e continuar", que troca o carrinho sem passar por vazio na tela (por isso o "Não" zera pela assinatura do store). Esc, X ou clique fora voltam para a venda. O foco abre na própria pergunta, e não no "Sim": o leitor termina cada bipe com um Enter, que aceitaria a oferta sozinho; o Tab leva ao "Sim". Aparece também no celular, onde o cartão do pé da busca não cabe.
- **O mínimo do vale é lembrete, não trava:** abaixo dele a tela só não lembra, e o operador entrega se quiser. O carimbo conta a compra antes do prêmio (`loyaltyStampBase`); o vale, o total pago.
- **Na tela de encerramento** (`sale-closing-voucher.tsx`): o cartão verde com confete, a imagem do vale com borda dourada em cima (07/12/2026, pedido do dono; só na tela — nunca no comprovante), "Entregue o vale de R$ 5,00" e, embaixo, quando e com que compra ele vale ("Para usar de 01/01 a 28/02/2027" e "Na próxima compra a partir de R$ 30,00") — o prazo e o mínimo do cupom que a campanha aponta como o que resgata o vale (`redeemFrom`, `redeemUntil` e `redeemMinimumPurchase` do `GET /Pdv/reminders`; frase em `describeVoucherRedemption`, do core). Sem cupom apontado, ou com ele inativo, vencido ou esgotado, diz só "Na próxima compra": melhor não prometer prazo que o cupom vai recusar. E "Entreguei o vale", que grava a marca na venda (`PUT /Pdv/sales/{id}/voucher-handout`; um segundo toque desfaz com `DELETE`), para o relatório contar vales que saíram contra os que voltaram. Na venda que ficou na fila sem internet não há o que gravar: o cartão lembra igual e diz que a entrega não fica registrada.
- Reedição de venda não lembra de nada nem ganha vale: a venda já aconteceu. O fim da campanha é conferido de novo no aparelho (`voucherFor`), porque o lembrete guardado sem internet pode ser de ontem.

### 22. Primeira compra e perfil anotado (06/12/2026)

A meta de dezembro é de **clientes novos**, e a venda sem cadastro — a maior parte — não dizia nada de quem comprou.

- **"É sua primeira compra aqui?"** no pagamento (`first-purchase-question.tsx`): dois botões, "Primeira compra" e "Já comprou aqui", e o "Confirmar Pagamento" espera a resposta — pergunta opcional vira pergunta que ninguém faz. Só aparece onde o servidor não sabe responder (`asksFirstPurchase`): venda sem cliente e cliente cadastrado agora no caixa (`registeredNow`). No cliente de cadastro antigo o PDV manda nulo e o servidor olha o histórico (primeira venda não cancelada dele). Reedição não pergunta. Trocar o cliente no meio do caminho mantém a resposta: a pergunta é sobre quem está no balcão. A modal do pagamento tem a largura em `rem` (`checkout-dialog.tsx`), e não em px: com 680px fixos e a fonte do PDV em 110% (A+), "Primeira compra" quebrava em duas linhas (09/12/2026).
- **"Quem comprou?"** na tela de encerramento da venda sem cliente (`sale-closing-profile.tsx`): o operador marca de olho sexo e idade aparente (até 17, 18–34, 35–59, 60+). Grava sozinho quando os dois estão marcados (`PUT /Pdv/sales/{id}/observed-profile`), e tocar noutro chip corrige. É opcional: "Nova venda" fecha a tela com ou sem a marca. Venda com cliente usa o perfil do cadastro; reedição não pergunta.
- **Sem internet**, o perfil é gravado na venda que está na fila (`saveQueuedSaleProfile`) e sobe com ela. Se ela já subiu no meio do caminho, a tela diz que o perfil ficou de fora — não grava a linha de novo, que faria a venda subir duas vezes.
- Se a API ainda não tiver a rota (o front publicado antes do back), o PUT falha e a tela diz "Não deu para gravar o perfil" — a venda já está gravada, e nada trava.
- **Toque errado se corrige depois, pelo Histórico** (23/12/2026, pedido do dono): cada venda mostra as respostas gravadas com um lápis, e tocar ali abre "Corrigir respostas" (`BuyerAnswersDialog`, `useBuyerAnswers`) com elas já marcadas. Vale para a venda de qualquer operador e de qualquer dia, porque não mexe em dinheiro nem em estoque; por isso a linha fica fora do menu ⋮, que trava nesses casos. Na cancelada não aparece. "Primeira compra" troca, mas não desmarca; sexo e idade desmarcam, sempre os dois. O formulário (`BuyerAnswersForm`, no `@workspace/ui`), a regra (`buyer-answers.ts`, no `@workspace/core`) e a rota (`PATCH /Sales/{id}/buyer-answers`) são os mesmos do admin.

### 23. Baixa pelo carrinho (06/12/2026)

O operador bipou o produto e só no pagamento lembra que não é venda — o copo que quebrou, o brinde, o produto para uso da loja. Antes ele cancelava a venda, abria a Baixa de Estoque no menu e bipava tudo de novo. Agora o pagamento tem o link discreto "Não é venda? Registrar como baixa", que **troca a tela** (`CartWriteOffDialog`): os itens do carrinho, o motivo, a observação e o "Confirmar baixa" em azul — cor que nenhum botão do pagamento usa (o laranja da marca e o âmbar ficariam perto demais), para ninguém confirmar uma achando que é a outra. O link fica no cabeçalho do pagamento: no fim das formas de pagamento, no caixa HD, ele só aparecia depois de rolar. O aviso fixo diz "não entra no caixa nem gera comprovante". Decisões do dono:

- **Nenhum motivo vem marcado** (Consumo, Perda ou Doação) e o confirmar espera a escolha. Com Consumo pré-marcado, perda e doação acabariam gravadas como consumo.
- **Só produto e quantidade** vão para a baixa, somados por produto (o backend recusa produto repetido; duas linhas que cabem sozinhas podem não caber juntas, e a tela acusa). Desconto, acréscimo, cupom e cliente somem com o carrinho — a tela diz quais havia. O prêmio do cartão não é gasto: ele só é consumido no resgate da venda, então continua com o cliente.
- **Não aparece na reedição** de venda já registrada: desfazer venda é o cancelamento.
- **Grava como a baixa do menu** (`useWriteOffSubmit`), inclusive sem internet, com a chave de idempotência da venda em andamento (`ensureSaleClientReference`): ela vive o mesmo tanto que o carrinho, então o reenvio depois de um 504 reconhece a baixa já gravada.
- "Voltar ao pagamento" devolve a tela do pagamento com o carrinho intacto; fechar (X, Esc) volta ao carrinho, como o fechar do pagamento. Sair da tela esquece o motivo.
- A Baixa de Estoque do menu continua, para o que não passou pelo carrinho.

### 24. Descanso de tela (23/12/2026)

Pedido do dono: com o caixa parado (60 segundos, por padrão), a tela mostra os banners da loja, e volta para a venda quando alguém mexe o mouse. A parte delicada é a volta: ela não pode falhar nem estragar o que estava sendo feito.

- **O PDV não sai do lugar.** `Screensaver` é irmão de `<Pdv />` no `App.tsx`, uma camada por cima: carrinho, diálogo aberto, campo pela metade e cursor continuam como estavam. Um erro dentro dele apaga só ele (`ScreensaverBoundary`).
- **O gesto que acorda não age na venda** (`useIdleScreen`). O clique, o toque, Enter, Espaço, Esc e as teclas F são engolidos: sem isso, um Enter para "ligar a tela" confirmaria o pagamento que está embaixo, e o clique fecharia o diálogo. O clique dado até 400 ms depois de o mouse acordar a tela também não vale — é o mesmo gesto, de quem ainda não viu a tela.
- **O bipe é a exceção: acorda e entra inteiro.** Engolir o primeiro dígito perderia o produto. Num campo que já tem valor (o recebido em dinheiro, um preço), a tecla que acorda é engolida — menos na busca de vendas do Histórico (`data-scan-replaces`), que guarda o bipe anterior selecionado para o próximo substituir.
- **O computador não suspende** enquanto os banners aparecem (`useScreenWakeLock`), como num vídeo. É um pedido ao sistema, que pode recusar; os banners funcionam do mesmo jeito.
- **O banner aparece inteiro**, sobre uma cópia desfocada dele que preenche o resto. Esticado até cobrir, a janela do navegador (mais larga que o banner) cortaria texto e o QR Code do Pix.
- **Só no balcão**: no celular não entra, nem aparece nas Preferências.
- **Preferências** (`useScreensaverStore`, no `localStorage` da máquina): ligar e desligar, tempo para começar (10 a 3600 s) e tempo de cada banner (3 a 600 s; padrão 10). O descanso seguinte começa no próximo banner, senão um balcão movimentado só mostraria o primeiro.
- **Os banners moram no app** (`assets/screensaver/`, lista em `lib/screensaver-banners.ts`), guardados pelo service worker: funcionam sem internet. Trocar banner é publicar o PDV.

## Ponto de extensão: CRUD de Cupom

O cupom é montado por `lib/build-sale-receipt.ts` — função **pura**, que recebe a venda gravada (`SavedSale`) e o carrinho, e devolve o `ReceiptData` que vai para a impressora. Ela é chamada de um ponto único e explicitamente marcado em `use-sale-checkout.ts`, depois de a venda já existir.

É esse `ReceiptData` que o CRUD de Cupom precisa persistir e reler. Nada depois da montagem depende de **como** o cupom foi obtido: trocar a chamada local por uma ida ao serviço de cupom não mexe na gravação da venda nem na impressão.

## Testes

Hooks e funções puras têm teste em `hooks/__tests__/` e `lib/__tests__/`. O que está coberto, e por quê: idempotência da venda e da baixa, guard de inicialização do checkout, conferência de estoque local, reconstrução do preço de tabela na reedição, cálculo de taxa por parcela, fallback de formas de pagamento para a base local, e o debounce/leitura de código de barras da busca.
