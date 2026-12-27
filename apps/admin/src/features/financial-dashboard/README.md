# Carteira (`features/financial-dashboard`)

O financeiro do mês numa tela só (rota `/financeiro/painel`, primeiro item do grupo Financeiro). Era o **Painel Financeiro** (23/11/2026); em 29/11/2026 virou a **Carteira**: o dinheiro da loja dividido pelas partes que o compõem. Contratos em `PLANO-FINANCEIRO.md` (a faixa) e `PLANO-UAUS-MAIS-E-CARTEIRA.md` (seção 3, a carteira).

## A carteira (29/11/2026)

- **Três cartões** (`WalletCards`), coloridos e animados a pedido do dono — os números contam até o valor (`@/hooks/use-count-up`, do anterior ao novo) e os cartões entram em cascata; "reduzir movimento" no aparelho desliga tudo:
  - **Capital de Giro** (azul): abertura + custo das vendas + aportes + reinvestido − compras pagas. Negativo, avisa "as compras passaram R$ X da cota: esse valor saiu do lucro".
  - **Custos do mês** (âmbar): fixos inteiros desde o dia 1º, lançados no mês e taxas de cartão, com a barra do quanto o lucro já cobriu.
  - **Lucro disponível** (verde): zero enquanto não cobre recompras e custos.
- **Rosca "para onde foi o que se vendeu"** (`SalesSplitDonut`, conta em `lib/wallet-view.ts`): o custo das vendas volta ao Capital de Giro; o lucro bruto paga, nesta ordem (a do backend), as compras acima da cota, o reinvestimento e os custos; o resto é lucro. Custo das vendas em azul: vermelho é alerta.
- **Lançamentos do mês** (`WalletEntriesCard` + `WalletEntryModals`, hook `useWalletEntries`): lançar, editar e excluir custo (insumo ou eventual), reinvestir lucro (até o lucro disponível) e o atalho para lançar aporte. Toda mutação relê a faixa, de onde saem os cartões. Mês fechado esconde os botões.
- **Os campos de valor são de texto** (26/12/2026, `components/amount-input.tsx` do app), no custo, no reinvestimento e na conferência de caixa: "1.500" é mil e quinhentos, como o sistema escreve. No campo numérico do navegador o ponto é sempre decimal, e gravaria R$ 1,50 sem aviso. O teto do reinvestimento (o lucro disponível) é cobrado pelo servidor, que recusa com a mensagem dele.
- **Nada é somado na tela**: os saldos vêm prontos do `GET /PurchaseBudget` (`WalletRules` no backend).

## Estrutura de Arquivos

- `hooks/useFinancialDashboard.ts`: o mês escolhido (o corrente por padrão, sem passar dele) e as cinco leituras — a faixa (`useGetPurchaseBudget`), o resumo do mês (`useGetFinancialReportSummary`, do dia 1 ao último dia), os aportes do mês, o acumulado por sócio e os últimos 12 fechamentos.
- `components/BudgetBandCard.tsx`: a faixa de compras — cor, ícone, frase, o "pode comprar", o aporte que volta ao verde, as pendentes simuladas e o aviso de faixa provisória com o botão do fechamento.
- `components/MonthNumbersCard.tsx`: "O mês em números", cada linha levando à tela de origem.
- `components/StockAtCostCard.tsx`: estoque de hoje a custo e dias de estoque.
- `components/ContributionsCard.tsx`: aportes do mês, acumulado por sócio e o atalho "Lançar aporte".
- `components/ClosingsHistoryCard.tsx`: os meses fechados, um por linha.
- `financial-dashboard-route.ts`: o caminho da tela, usado pelo menu e pela faixa de Compras.
- O seletor de mês é o `components/month-switcher.tsx` do app (também usado em Aportes); a cor, o ícone e as frases da faixa moram em `lib/purchase-band.ts`, os mesmos de Compras.

## Regras de Negócio

### 1. A faixa de compras

- Verde: compras pagas no mês (K) ≤ custo das vendas (C) + saldo inicial (S) + aportes (A). Amarelo: passou do verde, mas vendas + S + A − custos fixos ainda cobrem as compras. Vermelho: nem isso. **O verde é testado primeiro** (decisão 7): no começo do mês as vendas ainda não cobrem os fixos, e comprar dentro do custo vendido não pode dar vermelho.
- A faixa vem do servidor; se não vier, sai das duas linhas pela mesma regra do core (`purchaseBandFor`).
- **"Pode comprar R$ X no verde · R$ Y até o vermelho"**. O "até o vermelho" só aparece quando há amarelo pela frente: com a linha vermelha abaixo da verde (começo do mês), passar do verde já é vermelho, e mostrar as duas folgas seria contraditório. Fora do verde: "Volta ao verde com R$ Z de aporte".
- **"Com saldo" / "com aporte"**: quando a faixa só é aquela por causa de S + A (`reliesOnBalance`), a frase diz. Verde com saldo é estoque crescendo — por isso o cartão de estoque a custo fica ao lado.
- **Provisória**: com o mês anterior sem fechamento no fluxo novo, S fica fora; o aviso diz qual mês fechar e o botão leva aos Fechamentos.
- Compras **Pendentes** não contam em K: aparecem como planejadas ("Se fizer as pendentes (R$ 600), o mês vai para amarelo"); as sem valor são contadas à parte.

### 2. O mês em números

- Saldo inicial, aportes, vendas brutas, descontos (no item com a promoção como parcela, na venda com o cupom como parcela), vendas líquidas, custo das vendas, compras pagas (com as planejadas), custos fixos, baixas, os acertos de inventário (fora do lucro desde 10/12/2026) e a **queima de estoque** (10/12/2026: o custo resgatado dos itens vendidos no mês com margem abaixo de 10% — acompanhamento em tempo real, já dentro das vendas). **Cada linha leva à tela de origem**: conferir, em vez de acreditar.
- S, A, V, C, K e F vêm da faixa; vendas brutas, descontos, baixas, acertos e queima vêm do resumo do mês. No backend os dois saem do mesmo serviço de totais — "uma conta só" —, então o V e o K das duas respostas são o mesmo número.

### 3. Aportes

- Os do mês e o acumulado de cada sócio desde a abertura. **Aporte não é dívida** (decisão 9): não há saldo devedor nem devolução para mostrar.
- "Lançar aporte" abre a tela de Aportes com a modal já aberta (`?novo=1`). Em mês fechado o atalho some.

### 4. Histórico dos meses fechados

- Vendas líquidas, descontos, compras pagas, baixas, lucro líquido, retiradas, saldo final e a faixa do fim do mês.
- **Os fechamentos da conta antiga** (`calculationVersion` 1, março a outubro/2026) não são recalculados: mostram "—" no que não tinham (descontos por origem, compras pagas, retiradas, saldo, faixa) — e não o zero da API, que pareceria dado.
- No celular ficam mês, lucro, saldo e faixa; o resto está a um toque, nos Fechamentos (tabela larga perde coluna, nunca rola).

### 5. Mês e fuso

- O mês é `"yyyy-MM"` dos componentes **locais** (`toMonthKey`, do core), nunca `toISOString()`: às 22h do dia 30 em Brasília o UTC já está no mês seguinte. O teste do hook roda também com o processo em UTC.
- Mês futuro não existe: o seletor para no corrente.

### 6. Conferência de caixa (29/11/2026)

- "Conferir caixa" (só no mês corrente, mês aberto): o dono digita **gaveta (com o troco)**, **banco** e **a receber da maquininha**, e marca os custos fixos do mês já pagos. A modal mostra contado, previsto e o resultado colorido — **sobrou** (verde), **bateu** (azul, igual ao centavo) ou **faltam** (vermelho).
- **Previsto** = saldo que abriu o mês + vendas + aportes − compras pagas − custos lançados e taxas − fixos marcados como pagos + ajustes das conferências anteriores. Vem de `GET /CashCounts/expected`; o servidor refaz a conta ao gravar.
- **Qualquer falta exige o motivo**, mesmo de centavos (pedido do dono: "se for lançado com valor negativo ao previsto pelo sistema, deveria ter que informar um motivo"); sobra e igual, não. Se o servidor recusar (uma venda no meio da contagem muda o previsto), a modal relê o previsto e mostra a conta dele. A diferença é o **ajuste de caixa**: entra no lucro disponível e no saldo calculado (`cashAdjustments` da faixa). Depois da contagem, o saldo calculado é o contado menos os fixos ainda não pagos. No fechamento (versão 4, 26/12/2026) o ajuste fica no saldo da loja, sem entrar no lucro distribuído. A conferência é opcional e nunca pendência para fechar o mês.
- Valor contado que não se lê (só uma vírgula, por exemplo) é recusado com "Confira os valores contados" (26/12/2026): lido como zero, viraria falta de caixa. Vazio continua sendo zero.
- Sem o fechamento do mês anterior não há saldo de abertura, e a conferência só explica por quê. Não há edição: errou, exclui a última e conta de novo — só a última do mês tem lixeira, porque a seguinte partiu do ajuste dela.
- Lance antes as compras, custos e aportes que já aconteceram: o que faltar lançar vira diferença, e lançar depois desconta de novo.
