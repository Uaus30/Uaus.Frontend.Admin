# Plano — Trocas, devoluções e vale-troca (22/12/2026)

**Situação: aprovado pelo dono em 22/12/2026, com os ajustes abaixo, e implementado.**
A regra que vale está em `Uaus.Docs/dominio/trocas-e-devolucoes.md`. Este arquivo guarda a
proposta e, onde ela divergir dos ajustes, valem os ajustes.

Ajustes do dono:

1. **Cancelar venda com devolução é permitido** e ignora os itens já devolvidos. O dinheiro
   do restante volta ao cliente. Todo cancelamento tem prazo de **30 dias** após a venda.
2. **A sobra do vale pode sair em dinheiro**, em casos esporádicos: no PDV, o vale é aplicado
   sem nenhum item no carrinho e a venda é finalizada com justificativa e valor negativo.
3. **Vale sem validade.**
4. **Filtro de vendas com devolução** no Admin e no PDV, e **consulta dos vales** e da
   situação deles em uma aba da tela de vendas.

Pedido do dono (22/12/2026): devolver ou trocar item de venda passada, pelo Admin
e pelo PDV; o item fica marcado na venda com o motivo; a peça vira baixa quando
for o caso; o valor vira um vale de código curto, usado uma vez no campo de cupom
do PDV; uma venda pode ter várias devoluções, em dias diferentes. Prioridade:
ser fácil de usar no balcão.

## 1. A ideia

Troca é **devolver + comprar de novo**. A devolução gera um **vale-troca**; a
compra nova gasta o vale. A venda original continua como foi, com o item marcado.
O nome é "vale-troca" para não confundir com o "vale de volta" de R$ 5 da campanha.

## 2. No balcão

1. **Achar a venda.** O histórico do PDV, hoje só com as vendas do dia, ganha
   busca em qualquer data: **bipar o produto devolvido**, número da venda, nome
   ou telefone do cliente, e período.
2. **Marcar o que voltou.** Botão "Trocar ou devolver" → itens e quantidade →
   motivo → destino da peça (estoque ou perda).
3. **Confirmar.** A tela mostra o vale em letra grande, com três saídas: **Usar
   agora**, **Imprimir**, **Compartilhar**.

"Usar agora" abre a venda nova com o vale já aplicado: bipa o produto novo e
cobra só a diferença. Para usar outro dia, o operador digita o código no mesmo
campo do cupom.

Por que bipar resolve: 78% das vendas de dezembro não têm cliente identificado e
o comprovante só sai quando pedido, mas metade dos produtos vendidos nos últimos
30 dias saiu em uma única venda, e 9 em cada 10 em até quatro.

Qualquer operador pode devolver, e não só quem vendeu. Não depende de abertura de
caixa. Precisa de internet, como o cupom hoje.

## 3. No Admin

- **Detalhe da venda:** o mesmo botão e a mesma janela. O item devolvido aparece
  marcado ("Devolvido 1 de 2 · Defeito · 27/12"), e um quadro lista cada
  devolução com data, motivo, operador, destino da peça, vale e em que venda o
  vale foi usado.
- **Lista de vendas:** selo "Com devolução" e filtro.
- **Vales em aberto:** lista com quantidade, valor, reimpressão e a venda de
  origem.

## 4. Regras

| Assunto | Regra |
| --- | --- |
| Valor do vale | O que o cliente **pagou** pelo item: preço praticado menos a parte do desconto da venda e do cupom. Venda de R$ 50 com R$ 5 de desconto: item de R$ 20 gera vale de R$ 18. |
| Várias devoluções | Quantas forem preciso, até a quantidade vendida de cada item. Um vale por devolução. |
| Destino da peça | Defeito → perda. Outros motivos → volta ao estoque. O operador pode mudar. |
| Motivos | Defeito · Não serviu ou não gostou · Presente trocado · Produto errado · Outro (exige texto). |
| Uso do vale | Uma vez só. Compra menor que o vale: a sobra sai num vale novo. |
| Vale + cupom | Podem ir juntos: o vale é dinheiro do cliente, não promoção. |
| Fidelidade | O carimbo da compra original fica. Na compra com vale, só conta o que foi pago além dele. |
| Desfazer | Enquanto o vale não foi usado e a peça que voltou ainda está no estoque. |
| Cancelar a venda que usou o vale | O vale volta a valer. |
| Venda com devolução | Não se edita nem se cancela; para o resto, devolver os outros itens (ou desfazer antes). |
| Prazo para trocar | O sistema não trava; mostra há quantos dias foi a venda. |

## 5. O dinheiro e o estoque

O vale entra como **desconto na venda nova**, e a devolução tem a **data em que
aconteceu**. O faturamento continua igual ao que entrou no caixa, e mês já
fechado não muda.

Exemplo: vendeu por R$ 20 (custo R$ 12); o cliente troca por outro de R$ 25
(custo R$ 15) e paga R$ 5.

| | Peça com defeito | Peça boa |
| --- | --- | --- |
| Entrou no caixa | 20 + 5 = R$ 25 | R$ 25 |
| Custo das vendas | 12 − 12 + 15 = R$ 15 | R$ 15 |
| Baixa por defeito | R$ 12 | — |
| Resultado | **− R$ 2** | **R$ 10** |

O custo sai da venda e, se a peça está com defeito, entra como baixa: a perda
aparece uma vez só.

- **Descontos:** o vale aparece em linha própria, separado de promoção e cupom.
- **Rankings, nota do produto e reposição:** a peça devolvida deixa de contar
  como vendida.
- **Motivo de baixa novo:** "Defeito (troca)", separado da quebra na loja, para
  saber qual fornecedor manda produto ruim.

## 6. Entregas

1. **API e banco:** devolução, vale, estoque, baixa e a conta do financeiro
   (junto, porque sem ela o lucro sairia errado).
2. **PDV:** busca no histórico, devolução, vale no campo de cupom, comprovante.
3. **Admin:** devolução no detalhe, selo, filtro e vales em aberto.
4. **Relatórios:** rankings, nota, reposição, e defeitos por produto e fornecedor.

As entregas 1 a 3 vão juntas para produção; a 4 pode ir depois.

**Fora desta entrega:** devolver o dinheiro (decisão 1), devolução e vale sem
internet, devolução ao fornecedor.

## 7. Decisões do dono

1. **Devolver dinheiro ou Pix.** Recomendado: só vale agora. Pelo Código de Defesa
   do Consumidor (art. 18), defeito não resolvido em 30 dias dá ao cliente o
   direito de escolher o dinheiro de volta; esse caso continua sendo tratado pelo
   cancelamento da venda inteira, ou vira uma entrega seguinte.
2. **Sobra do vale.** Recomendado: gera um vale novo. Alternativa: o cliente perde
   a sobra.
3. **Validade.** Recomendado: sem validade.

---

## Anexo técnico

**Tabelas novas** (script aditivo e idempotente): `sale_returns` (venda, data,
motivo, observação, operador, valor, situação, `client_reference` único),
`sale_return_items` (item da venda, quantidade, valor, destino, custo),
`sale_return_item_lots` (de qual lote saiu) e `store_credits` (código único,
valor, origem, `redeemed_sale_id`, `redeemed_at`, situação). Colunas novas:
`sales.store_credit_discount` e `sale_items.store_credit_discount`, **parcelas**
de `discount`, como a do cupom.

**Cuidados**

- `sale_items` e `sale_item_stock_lots` da venda original **não são alterados**. O
  estorno de hoje (`ReverseStockConsumptionAsync`) apaga o vínculo com os lotes e
  só serve ao cancelamento.
- Os lotes devolvidos são os da própria venda. Na perda, a baixa consome esses
  mesmos lotes, e não os do FIFO. Todos os itens vendidos de março a dezembro têm
  lote (0 sem lote em produção, 22/12/2026).
- O uso do vale é `UPDATE ... WHERE redeemed_at IS NULL` dentro da transação da
  venda: dois caixas não gastam o mesmo vale. Ordem de trava: estoque, cupom,
  vale, cliente.
- Baixa ligada a devolução não se estorna pela tela de Baixas; desfaz-se a
  devolução.
- Item devolvido de uma compra paga com vale: a parte paga com o vale conta como
  dinheiro do cliente no valor do vale novo.
- Código `TR` + 4 caracteres, sem 0/O e 1/I. O cadastro de cupom passa a recusar
  esse formato.
- `RevenueAllocation` (Dashboard e BI) usa `discount − coupon_discount` como
  desconto manual: o vale precisa sair dali também, ou é contado como desconto do
  operador.
- O custo devolvido entra em `SalesPeriodTotalsService` e nas séries próprias do
  Dashboard (dia, hora e mês), pela data da devolução.
- A correção de custo da entrada (`PurchaseEntryCostCorrectionService`) reescreve
  custo por lote e precisa alcançar as tabelas novas.
- `GET /Sales` hoje busca por cliente, documento, observação e nome do produto;
  faltam número da venda, código de barras e telefone.
- Venda paga com vale não é reeditável no PDV: cancela e refaz.
- A troca sem diferença a pagar é uma venda de R$ 0,00 e conta no número de vendas
  e no ticket médio.
- Publicação: API antes do front.

**Testes obrigatórios:** valor do vale com desconto e cupom rateados; devolução
parcial repetida até o limite; dois resgates simultâneos; sobra; desfazer com e
sem saldo; cancelar venda que usou vale; resultado do exemplo da seção 5 nos dois
casos; devolução em mês diferente do da venda; SQL provado com `ToQueryString()`.
