# Módulo de Vendas (`features/sales`)

Este módulo gerencia o histórico de faturamento e registro de novas vendas (Checkout) no painel administrativo. Ele segue a metodologia **AI-First**.

---

## 📂 Estrutura de Arquivos

- `components/SalesTable.tsx`: Lista o histórico de vendas realizadas, exibindo o ID da nota, data, cliente, badge do método de pagamento e valor total. A barra de filtros (busca, período, forma e status de pagamento) usa o `DateRangePicker` do [padrão de calendário](../../components/ui/README.md) e filtra na hora, sem botão de buscar.
- `components/NewSaleModal.tsx`: Interface de checkout contendo formulário para selecionar cliente, campo de pesquisa e adição dinâmica de produtos com cálculo de subtotal, descontos, seleção de método/status de pagamento e observações.
- `components/SaleDetailsModal.tsx`: Visualizador contendo o espelho de faturamento da venda, observações e tabela com detalhamento de itens. Aceita a venda da listagem (`saleToView`, cabeçalho imediato) **ou só o id** (`saleId`), que é como a aba Vendas do produto a abre — aí tudo vem de `GET /Sales/{id}`. A reimpressão do cupom é opcional: sem `onPrintReceipt`, o botão não aparece (30/09/2026).
- `hooks/useSales.ts`: Gerencia o fluxo de checkout, seleção de produtos e quantidades, remoção de itens, cálculo de totais, mutations de inserção e exclusão, além de consultas TanStack Query para carregar clientes, métodos de pagamento, enums de status e produtos enriquecidos.
- `types.ts`: Tipagens estruturadas locais.

---

## ⚙️ Regras de Negócio Importantes

### 1. Relação Cliente / Consumidor Final

- O cliente é opcional. Se não for selecionado, a venda é atribuída ao "Consumidor Final".

### 2. Validações do Checkout

- Não é permitido finalizar vendas vazias (sem itens).
- Ao selecionar um produto para adicionar, o sistema valida que a quantidade seja positiva e o produto esteja em estoque (maior que 0) e ativo.
- Se um produto for adicionado mais de uma vez, a quantidade é incrementada na linha correspondente na tabela de itens em vez de criar uma linha duplicada.

### 3. Integração de Descontos e Cálculos

- Os descontos são descontados diretamente sobre o valor do subtotal de itens. O total a pagar é blindado para não ficar negativo (`Math.max(0, subtotal - discount)`).

### 4. Paginação do histórico

- `SALES_PAGE_SIZE` (15) é exportado pelo hook e é o mesmo número usado no `limit` da consulta e no rodapé. Enquanto era um literal no hook e outro de reserva na tabela, mudar um dos dois desalinhava a contagem sem quebrar nada visível.
- O rodapé antigo decidia o "Próxima" por `data.length < limit`. Isso **erra** quando o total é múltiplo exato da página: com 30 vendas em páginas de 15, a página 2 vem cheia, o botão continua liberado e o operador cai numa página vazia. O `TablePagination` decide pelo total.

### 5. Desconto de item no detalhe da venda

- A API grava o item com `unitPrice` **líquido** e o desconto unitário à parte (`discount`); o `discount` do cabeçalho da venda não inclui esse abatimento. Por isso o rodapé do `SaleDetailsModal` soma os dois com `computeSaleDiscountTotal` do `@workspace/core` — a mesma conta do histórico e do cupom do PDV. Antes o modal dizia "sem desconto" para a venda remarcada só no item.
- Para a conta fechar de cima para baixo, o "Subtotal Itens" sai a preço de **tabela** (`unitPrice + discount`, vezes a quantidade): `22,00 − 2,00 = 20,00`. Na tabela, o item com desconto mostra o preço de tabela riscado abaixo do praticado, como o carrinho do PDV faz.
- O lucro continua sendo o subtotal líquido menos o custo: é a semântica do backend (`Profit = Subtotal − TotalCost`), bruta de desconto de cabeçalho.

### 6. No celular (06/10/2026)

A linha inteira abre a venda (no celular o olho ficava além da borda). Número,
data e forma de pagamento vêm junto do cliente; as ações viram um menu ⋮ com os
nomes por extenso (`SaleRowActions`, que para o clique antes de chegar à linha);
período, forma e situação ficam atrás de "Filtros (n)" (`SalesFilters`).
Selecionar texto da linha com o mouse não abre a venda. No detalhe, quantidade,
preço e custo de cada item vêm embaixo do nome: as cinco colunas cortavam o
Subtotal sem deixar rolar.

### 7. Nova venda e correção da venda (06/10/2026)

Pedido do dono: lançar venda pelo celular, inclusive de outro dia, e corrigir a
venda depois de registrada (data e forma de pagamento). O mapa de impactos e as
decisões estão no histórico da base (`historico/2026-10-06-venda-retroativa-e-correcao.md`).

- **`useNewSaleDraft`** é o rascunho; **`usePaymentSplits`** as formas de
  pagamento (da nova e da correção). Com UMA forma o valor é o total, derivado na
  hora — sem efeito copiando o total para o estado.
- **Produto pela busca do servidor** (`ProductSearchPicker`, a da compra), e não
  o catálogo inteiro carregado ao abrir. Escolher de novo soma uma unidade. O
  Enter do leitor só escolhe sozinho o produto de código igual ao bipado
  (26/12/2026); antes podia entrar o primeiro da lista anterior.
- **Data e hora** (`lib/sale-when.ts`): sem mexer, a venda vai sem `occurredAt`
  e é "agora" no servidor. A leitura da data da API corta a string, sem
  `new Date()` (armadilha 8); o envio é `yyyy-MM-ddTHH:mm:00`, sem fuso.
- **Corrigir venda** (`EditSaleHeaderModal`, aberta pelo detalhe): data, cliente,
  observação e formas, com o total fixo. As formas voltam com parcelas,
  parcelamento e taxa do `SaleDto` — sem eles o servidor entende que mudaram e
  recusa em caixa fechado. O formulário é montado com `key` da venda. Salvou?
  O detalhe da venda é DESCARTADO do cache, não só invalidado: reaberto com a
  versão velha, "Corrigir venda" nela desfaria a correção.
- **Perguntas respondidas no balcão** (23/12/2026, pedido do dono), numa parte
  separada no fim de "Corrigir venda": "É sua primeira compra aqui?" e "Quem
  comprou?", com o que foi respondido já marcado. Vão por rota própria
  (`PATCH /Sales/{id}/buyer-answers`), e **corrigir só elas não regrava a venda**:
  nenhuma trava de data, caixa ou pagamento barra a troca de uma resposta. Mudando
  as duas coisas, a venda é salva primeiro, porque é ela que põe ou tira o cliente, e
  o perfil só se marca em venda sem cliente. Se só a segunda gravação falhar, o
  aviso diz que a venda ficou corrigida e as respostas não.
- **Os avisos da data são dois** (`lib/sale-when.ts`): a venda NOVA de outro dia
  avisa de caixa e estoque; a correção, só quando a data foi mexida, avisa que
  só os relatórios mudam — ela não baixa estoque nem mexe em caixa.
- **Forma desativada** (`lib/payment-method-options.ts`): a lista da API traz as
  desativadas junto. A forma padrão e a acrescentada são sempre ativas; a
  desativada que a venda já usa continua no select, marcada "(desativada)" — fora
  dele, o select abria em branco.
- **As travas são do servidor** (`PATCH /Sales/{id}/header`): cancelada; data de
  venda do PDV, com cupom ou de caixa já fechado; forma em caixa fechado. A tela
  mostra a frase dele no toast.
- **Decisões do dono (06/10/2026, à noite):**
  - **Mês com fechamento financeiro** é permitido e avisado
    (`lib/closed-periods.ts`, `hooks/useClosingFor.ts`): antes de gravar, no
    campo da data, e depois, no toast. Na correção, andar dentro do MESMO período
    fechado não avisa — os totais dele não mudam.
  - **Venda do PDV** (`SaleDto.fromPdv`, só no detalhe): a data aparece travada e
    a tela diz para cancelar e registrar de novo pelo Admin.
  - **Venda do painel no caixa aberto** muda de data; ao ir para outro dia, o
    servidor a tira do caixa.
  - **Produto contado depois da data** (`useGetStockCorrections`, só com a data
    mexida): o aviso é no item, com a data da contagem. O aviso geral da venda de
    outro dia não fala mais de contagem.
  - **Venda não se exclui — no máximo se cancela, com motivo**
    (`CancelSaleDialog`): "Cancelar venda" na linha e no detalhe, motivo de pelo
    menos 3 letras. A cancelada fica na lista, riscada e marcada. A API não tem
    mais rota de exclusão; o antigo `deleteSaleWithItems` saiu de
    `services/sales.service.ts`. Venda de mês com fechamento avisa no diálogo e no
    toast que o fechamento fica desatualizado (a receita sai do mês). A troca de
    forma de pagamento não avisa: o fechamento não usa forma nem taxa.
- **Enter num campo não registra a venda** (`lib/block-implicit-submit.ts`): o
  "Ir" do teclado do celular, no preço de um item, gravaria a venda pela metade.

## 8. Trocas, devoluções e vales-troca (22/12/2026)

A regra inteira está em `docs/trocas-e-devolucoes.md` do backend e na base
(`Uaus.Docs/dominio/trocas-e-devolucoes.md`). O que esta tela decide:

- **Trocar ou devolver** (`SaleReturnModal`), na linha e no detalhe: quantidade por
  item, motivo e destino da peça. "Defeito" já sugere perda; os outros, estoque. A
  conta e os textos são de `packages/core` (`sale-return.ts`), os mesmos do PDV. A
  venda é lida de novo ao abrir, porque outra pessoa pode ter devolvido um item há
  pouco, e não é relida ao voltar para a aba, o que apagaria o que já foi marcado.
- **Uma chave por abertura** (`clientReference`): clicar duas vezes não emite dois
  vales.
- **Desfazer** fica no detalhe da venda e só aparece com o vale em aberto. A baixa por
  "Defeito (troca)" não se estorna na tela de Baixas: a peça voltaria ao estoque com o
  vale do cliente ainda valendo.
- **O vale é pagamento, e não desconto.** Ele vem dentro de `discount`, mas o detalhe o
  mostra em linha própria (`storeCreditDiscount`), e a lista, como forma de pagamento.
- **Cancelar tem prazo de 30 dias** (`cancellableUntil`, `saleCancellationBlock` do
  api-client): vencido, o botão some. A venda que já teve item devolvido pede como o
  dinheiro do restante volta; o que tinha sido pago com vale volta em um vale novo.
- **Aba Vales-troca** (`StoreCreditsTab`): quanto a loja ainda deve, situação de cada
  vale, e as vendas de origem e de uso a um clique.
