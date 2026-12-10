# Conferência de estoque (Estoque › Conferência)

Contagem física **contínua**, um produto por vez, pelo celular, com a loja
vendendo (pedido do dono, 10/12/2026). Substitui a conferência por rodadas e o
estoque congelado: nada trava — nem o PDV, nem o recebimento de compra.

Rota: `/estoque/conferencia` (`stock-count-route.ts`). `?produto=12` abre direto
no cartão do produto.

## Por onde se chega

| Lugar                              | O que abre                               |
| ---------------------------------- | ---------------------------------------- |
| Menu Estoque › Conferência         | a fila                                   |
| Produtos › "Conferir estoque · N"  | a fila; N é quantos esperam contagem     |
| Tela do produto, tarja da contagem | o cartão do produto ("Contar agora")     |
| BI › Anomalias, "Contar"           | o cartão do produto com estoque fantasma |
| Listagem de produtos, marca verde  | só informa: contado há menos de 90 dias  |

O "Corrigir estoque" da listagem e da aba Estoque (e o atalho do PDV, que abre
a aba com `?corrigir=1`) continua sendo a modal de UMA variação
(`features/products/components/StockCountModal.tsx`). Grava na mesma tabela,
com outra origem, e também deixa a variação em dia. No balcão, contar o grupo
inteiro seria peso demais.

## A fila (quem decide é o servidor)

1. **Anomalias de estoque**, por gravidade: estoque fantasma, estoque diferente
   dos lotes, rascunho/inativo/sem estoque com saldo, nunca vendeu (saldo ≥ 2).
   Dentro da faixa, o maior valor a custo primeiro.
2. **Nunca contados**, do lote mais antigo para o mais novo.
3. **Contados há mais de 90 dias**, o mais antigo primeiro.

Produto **em dia** — todas as variações com saldo contadas nos últimos 90 dias —
fica verde e sai da fila. Produto sem saldo não entra.

## Regras da tela

- **Às cegas.** O cartão não mostra o saldo do sistema enquanto a pessoa conta:
  quem vê "5" tende a achar 5. A comparação só aparece no "Conferir". A
  busca também não mostra o saldo, só quantas variações há para contar.
- **Tudo bateu, grava na hora.** Algo diferiu: a revisão mostra sistema ×
  contado e pede o porquê de cada diferença, em pastilhas (o texto da pastilha
  vai gravado). "Recontar" volta aos campos sem apagar os números.
- **Falta vira baixa de inventário; sobra vira entrada de ajuste.** Os dois
  ficam fora do lucro do fechamento mensal (financeiro versão 3).
- **O saldo visto vai junto.** Se uma venda mexeu no saldo enquanto a pessoa
  contava, o servidor recusa, o cartão relê o produto e a pessoa confere de
  novo. Sem isso, a venda viraria "sobra".
- **Pular** tira o produto da fila **até amanhã, neste aparelho**
  (`lib/skipped-groups.ts`). É preferência de quem conta, não dado da loja: duas
  pessoas contando não pulam uma pela outra. O produto aberto por link ou busca
  não é pulado, só dispensado ("Voltar à fila").
- **Onde estou**: o departamento limita a fila ao corredor. Fica guardado no
  aparelho.
- **Câmera e busca** contam o produto que está na mão, fora da ordem. Código
  repetido em dois cadastros vira busca para a pessoa escolher.
- **Meta do dia**: a do servidor, produtos por dia para o estoque inteiro passar
  pela contagem a cada 90 dias.

## Onde está o quê

- `hooks/useStockCountSession.ts`: fila, cartão atual, pular, departamento,
  busca e câmera.
- `hooks/useStockCountCard.ts`: rascunho, conferir, revisão e gravação.
- `lib/count-draft.ts`: regras puras do rascunho (o que libera cada botão, o
  corpo da gravação).
- Rede: `packages/api-client/src/hooks/stock-counts.ts`.
