# Inventário: a saúde do estoque (`features/inventory`)

Desde 10/12/2026 a tela de Inventário é um **painel**, não uma listagem (pedido
do dono). A listagem geral saiu; a **planilha** ficou ("Exportar planilha", com
toda variação com saldo). A conferência por rodadas saiu também: a contagem é
contínua, em Estoque › Conferência (`features/stock-count`).

## De onde vem cada número

| Bloco                   | Fonte                             | Régua                                                                                                                                              |
| ----------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Estoque a custo, venda  | `GET /Inventory/dashboard`        | a do relatório de inventário: todo produto vivo com saldo, de qualquer status, custo pelos lotes                                                   |
| Lucro potencial, margem | idem                              | venda menos custo; margem sobre a venda                                                                                                            |
| Dias de estoque         | `useGetPurchaseBudget` (Carteira) | estoque a custo ÷ custo vendido por dia nos últimos 90 dias                                                                                        |
| Capital de Giro         | `useGetPurchaseBudget` (Carteira) | o da Carteira, do mês atual                                                                                                                        |
| Comprado × vendido      | painel                            | comprado = compras a caminho e recebidas pela data da compra + entradas diretas (a conta da Carteira); vendido = custo do vendido (a do Dashboard) |
| Estoque dia a dia       | painel (apuração das 19h)         | `product_performance_runs.stock_cost`, gravado todo dia desde 13/09/2026                                                                           |
| Por departamento        | painel                            | estoque a custo e dias que ele dura no ritmo dos últimos 90 dias do departamento                                                                   |
| Idade                   | painel                            | data de entrada dos lotes; a carga da abertura (até 31/08/2026) e o saldo sem lote em faixas à parte                                               |
| Parado há 90 dias       | painel                            | sem venda em 90 dias E com o lote mais antigo entrado há mais de 90 (o recém-chegado não é encalhe)                                                |
| Conferência             | `useGetStockCountSummary`         | parte do estoque a custo contada nos últimos 90 dias                                                                                               |

**Por que Capital de Giro e dias de estoque vêm da Carteira, e não do painel:**
uma conta "parecida" aqui divergiria da Carteira no primeiro mês, e o dono teria
dois números para a mesma pergunta.

**Estoque a custo aqui × na Carteira.** O painel conta todo produto com saldo,
como o relatório de inventário sempre contou. A Carteira conta só ativos e "sem
estoque". A diferença é o rascunho ou inativo com saldo, que o cartão mostra à
parte — é também uma anomalia da fila da conferência.

**Comprado menos vendido não é a variação do estoque.** Baixa, acerto de
contagem e compra a caminho também mexem nele. A tela diz "compra a mais que a
venda", não "o estoque cresceu".

## A planilha

`lib/inventory-csv.ts`: separador `;`, BOM UTF-8 (o Excel do Windows abre com os
acentos), decimais com vírgula. Custo, lucro e margem vêm prontos do servidor,
pelos lotes; a planilha não recalcula nada.

## Onde está o quê

- `hooks/useInventoryDashboard.ts`: as três consultas, o período e a exportação.
- `components/`: cartões, os dois gráficos, as quebras (departamento, idade) e os
  cartões de parado e conferência. Os gráficos usam o kit do Dashboard
  (`features/dashboard/components/chart-primitives`).
- Backend: `Uaus.Application/Services/Inventory/InventoryDashboardService*.cs` e
  a regra da idade em `Uaus.Domain/Common/Helpers/StockAgeBands.cs`.
