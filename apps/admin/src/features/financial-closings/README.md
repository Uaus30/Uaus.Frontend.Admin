# Módulo Fechamentos Financeiros (Admin)

Fechamento financeiro **mensal** (rota `/financeiro/fechamentos`): o documento oficial que congela os números do mês, a distribuição do lucro aos sócios e **o que fica na loja** — que abre o mês seguinte. Relatórios são prévias ao vivo; o fechamento é o que vale. Contrato da conta nova em `PLANO-FINANCEIRO.md` (seções 3, 6.1 e 7.5).

---

## Estrutura de Arquivos

- `hooks/useFinancialClosings.ts`: listagem paginada sem filtro, detalhe e exclusão.
- `hooks/useNewClosing.ts`: o diálogo de novo fechamento em dois passos — prévia, custo esquecido, contagem opcional e confirmação.
- `hooks/useClosingCompetence.ts`: a competência — ano, mês, o `next` e o estado de cada mês no select.
- `components/NewClosingDialog.tsx`: os dois passos (mês → conferir e fechar).
- `components/CompetencePicker.tsx`: passo 1 — selects de ano e mês, legenda dos estados e o atalho "Mês sugerido".
- `components/ReviewStep.tsx`: passo 2 — avisos, as três respostas, a conta de cada uma e o que é opcional.
- `components/ClosingHighlights.tsx`: as três respostas (lucro, sócios, loja). `StoreBalanceBlock.tsx`: de onde vem o que fica na loja. Os dois servem à prévia e ao documento.
- `components/OptionalCashCheck.tsx`: a conferência de caixa, recolhida.
- `components/ClosingResultBlock.tsx`: a conta do lucro. `ClosingCashBlock.tsx` e `ClosingSharesBlock.tsx`: só os documentos até a versão 3. `StatementRow.tsx` é a linha da conta.
- `components/ClosingDetailsDialog.tsx`: o documento congelado e a exclusão (só no último).
- `components/VariableCostsTable.tsx`, `FixedCostItemsTable.tsx`, `FinancialClosingsTable.tsx`.
- `month-selection.ts`: domínio da competência (mês/ano ↔ período, meses fechados, estados do select). Puro e testado.
- `closing-balance.ts`: a conferência opcional do caixa. Puro e testado.
- `closing-statement.ts`: as versões da conta, o "—" dos campos novos e o nome do mês seguinte.
- `financial-closings-route.ts`: o caminho da tela (o botão da faixa provisória leva para cá).

---

## Regras de Negócio

### 0. A unidade é o mês, não o período (06/09/2026)

- A escolha do que fechar é **mês + ano**. O período continua sendo o que o backend grava e valida: `monthRange` converte a competência em `periodStart`/`periodEnd`, e `describePeriod` faz o caminho de volta.
- **Fechamentos antigos, de período livre, continuam válidos.** Onde não cobrem um mês cheio, a tela mostra o intervalo de datas.
- A listagem não tem filtro: um documento por mês, do mais recente para o mais antigo.

### 1. A corrente de saldos (23/11/2026)

- **O que fica na loja em um mês é o saldo inicial do seguinte.** Por isso **só se fecha M com M−1 fechado no fluxo novo**; a exceção é a **implantação** (o primeiro fechamento do fluxo novo), em que o saldo inicial é opcional.
- O diálogo abre no mês que `GET /FinancialClosings/next` aponta, já escolhido; os outros aparecem travados com o motivo. Se o `next` falhar, a sugestão cai no último mês encerrado e o select volta à regra antiga — o servidor recusa o que estiver fora da corrente.
- **Só o último fechamento pode ser excluído**: excluir um do meio deixaria o seguinte com um saldo inicial que não existe mais. O botão só aparece no último (`isLatest`); nos outros, a tela diz por quê. O servidor também recusa quando já houve conferência de caixa no mês seguinte. Excluir o último devolve o mês seguinte ao estado "aguardando".

### 1.1. Cores dos meses no select

Psicologia das cores, com ícone e texto redundantes (cor sozinha não informa quem não a distingue):

| Estado                     | Cor               | Ícone         | Selecionável                   |
| -------------------------- | ----------------- | ------------- | ------------------------------ |
| Disponível                 | verde (`emerald`) | check         | sim — é o mês que aguarda      |
| Em andamento               | âmbar (`amber`)   | círculo traço | sim, com aviso de dado parcial |
| Fechado                    | cinza (`muted`)   | cadeado       | **não**                        |
| Não iniciado               | cinza (`muted`)   | calendário ✗  | **não**                        |
| Aguardando (mês anterior)  | cinza (`muted`)   | ampulheta     | **não** — "Aguardando outubro" |
| Antes do último fechamento | cinza (`muted`)   | histórico     | **não**                        |

- "Fechado" sai da **sobreposição** com fechamentos existentes, não da igualdade de período: um fechamento antigo de 15/07 a 10/08 trava julho **e** agosto.

### 2. Os dois passos (26/12/2026)

Pedido do dono depois de fechar novembro: os valores a inserir não eram claros. **Fechar não pede digitação nenhuma.**

1. **Mês**: a escolha e o cálculo da prévia. Nada é gravado.
2. **Conferir e fechar**: primeiro as três respostas — quanto a loja lucrou, quanto vai para cada sócio, quanto fica na loja —, depois a conta de cada uma.

O que dá para digitar é opcional: um custo esquecido, a contagem do caixa e uma observação. Os números são sempre do servidor; nada é somado no cliente.

### 3. O resultado (o lucro, que vai para os sócios)

```
  Vendas brutas − descontos concedidos = vendas líquidas
− custo das vendas = lucro bruto
− baixas a custo − custos fixos − custos lançados − taxas de cartão = lucro líquido
```

- **O lucro líquido é distribuído inteiro**, pelos percentuais configurados. **Quem quiser reinvestir lança um aporte** no mês seguinte; a tela e o aviso de confirmação dizem isso.
- **No prejuízo ninguém recebe nem devolve**: ele sai do que fica na loja.
- **Descontos por origem**: no item (com a promoção como parcela) e na venda (com o cupom como parcela). Parcela nunca se soma de novo.
- **Baixas entram no lucro** pelo custo FIFO congelado; faltas e sobras da contagem de estoque ficam fora (versão 3).

### 4. O que fica na loja (abre o mês seguinte)

```
  Abriu o mês com + custo das vendas + custo das baixas + aportes
− compras pagas ± ajuste das conferências − prejuízo = fica na loja
```

- É a conta de caixa do servidor com o lucro já cancelado, na linguagem do Capital de Giro da Carteira. O teste do `ReviewStep` confere que as linhas fecham com o total.
- **Conferir o caixa é opcional** e nasce recolhido: sem contagem não há pendência, vale o calculado. Quem conta e acha diferença acima de R$ 1,00 explica (até 300 caracteres), e vale o contado. Recolher descarta a contagem — valor escondido não entra no documento.
- Saldo negativo é aviso da prévia, com a saída: um aporte cobre.
- **Primeiro fechamento com saldo** (só se novembro/2026 for refeito): o dinheiro que já havia não é conhecido e a conta não fica abaixo de zero; a tela manda contar o caixa, e vale o contado.

### 5. Documento antigo não é recalculado

- **Versão 1** (março a outubro/2026): a tela diz "fechado com a conta antiga" e mostra "—" nos campos novos — nunca o zero da API, que pareceria dado.
- **Versões 2 e 3** (até 26/12/2026) têm retiradas e saldo **digitados**, que podem diferir do rateio e do calculado: seguem em `ClosingCashBlock` e `ClosingSharesBlock`. `distributesWholeProfit` separa os dois formatos.

### 6. Fechamento congela tudo

- Na confirmação o servidor **recalcula** tudo e recusa o que a prévia só avisava: período que não começa depois do último fechamento, mês anterior sem fechamento no fluxo novo (fora da implantação) e diferença da contagem sem observação. A confirmação envia o período **congelado com a prévia exibida**.
- Editar um sócio ou um custo fixo depois não altera fechamentos existentes.
- Confirmar ou excluir invalida os fechamentos (o prefixo alcança o `next` e o detalhe em cache — `["FinancialClosings", "detail", id]`, montado a partir de `getGetFinancialClosingByIdQueryKey()` —, que traz o `isLatest`: sem isso, excluído o último, o anterior seguia sem o botão Excluir até recarregar a página, smoke de 23/11/2026), a faixa de compras e os aportes; confirmar invalida também os custos: o mês fechado deixa de aceitar os dois.

### 7. Custos lançados: vêm da Carteira (26/12/2026)

- Antes eram digitados no fechamento, e o que já estava na Carteira tinha de ser repetido. Agora a tabela lista os custos do mês (`expenses`), só leitura.
- **Esqueceu um?** O formulário cria o custo na Carteira, no último dia do mês (ou hoje, com o mês em andamento), e refaz a prévia. Se o recálculo falhar, fechar fica travado: a tela mostraria um lucro sem o custo que já foi gravado. Corrigir ou excluir é na Carteira.
- **Custo digitado e não lançado trava o fechar**, com o motivo no rodapé: a pessoa preenche e clica direto em "Fechar o mês", e o lucro iria a mais para os sócios.
- Descrição obrigatória e valor maior que zero. Os campos de valor são de **texto** em pt-BR ("1.234,56"): num `type="number"` esse texto chega vazio, e uma contagem digitada viraria "não contou".

### 8. Excluir é logado

- O `ConfirmDialog` do detalhe cita o período e o lucro líquido, e avisa: o mês volta a aguardar e o seguinte volta a esperar por ele; refazer pode dar outro número (sócios, percentuais e custos fixos de hoje). O backend grava log com o usuário.
- `handleDeleteClosing` devolve a Promise da mutação: falhando, o diálogo permanece aberto com o erro no toast.
