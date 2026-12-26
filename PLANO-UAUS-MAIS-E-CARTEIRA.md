# Plano — Uaus+, site e Carteira (27/11/2026)

Continuação de `PLANO-FINANCEIRO.md`, que descreve a conta da versão 2 (saldo do
mês, aportes, faixa de compras e fechamento em três passos), já implementada.
Este plano responde ao que o dono pediu em 27/11/2026: tirar o teto de R$ 30 para
a parede Uaus+, publicá-la no site com texto novo, e trocar a ideia de "um saldo
só" por uma **carteira** dividida pelas partes que compõem o dinheiro da loja.

**Aprovado pelo dono em 29/11/2026**, com as cinco recomendações e três adendos:

1. "Com o fechamento do mês anterior, os custos do mês corrente já devem incluir
   todos os custos fixos previstos e os demais custos vão incrementando conforme
   forem lançados." (Confirma a seção 3.2: os fixos contam o mês inteiro desde o
   dia 1º; variáveis e taxas somam conforme entram.)
2. "Os saldos, contas/carteiras devem ter uma visualização bastante intuitiva,
   colorida e animada para que facilite a visualização e uso prático no dia a
   dia." (Seção 3.6.)
3. Tudo é feito e commitado na `dev`; o dono é avisado do momento indicado para
   levar a `dev` para produção. Domingo (loja fechada) aceita deploy a qualquer
   hora.

## Resumo

- **Hoje:** a API do financeiro está em produção desde 27/11; admin, PDV e loja
  do financeiro estão só na dev. Com a API nova, o admin de produção não
  confirma fechamento.
- **Entrega 1 — Uaus+ e site** (1 a 2 dias na dev): o sistema deixa de recusar
  preço acima de R$ 30 (a tela só pergunta, contra erro de digitação); a Uaus+
  vira uma etiqueta; os textos do site deixam de prometer "nada acima de R$ 30";
  preços de três dígitos conferidos no cupom, na etiqueta de gôndola, no banner e
  no catálogo. As compras da Uaus+ já podem ser lançadas; só o recebimento espera.
- **Entrega 2 — Carteira** (cerca de uma semana na dev; produção antes do
  fechamento de dezembro): uma tela com três contas —
  - **Capital de Giro** = custo das vendas + aportes − compras: o que pode ir
    para compras;
  - **Custos do mês** = fixos + variáveis (insumos e eventuais, lançados no mês)
    + taxas de cartão;
  - **Lucro disponível** = lucro bruto − custos − compras acima da cota; fica
    zero até cobrir tudo.

  Em novembro (1 a 26/11): Capital de Giro R$ 1.038, custos R$ 893 (cobertos
  desde o dia 10), lucro disponível R$ 1.619. Vêm junto: "Pago com" (caixa ou
  aporte de sócio) na compra, aporte e reinvestimento com conta de destino, a
  faixa de compras recalculada pela carteira, o fechamento dividindo o saldo, e o
  relatório de resultado da Uaus+.
- **Ordem:** telas do financeiro → Uaus+ → Carteira.

## Decisões antes de aprovar

1. **Fechamento de novembro — urgente (terça, 01/12).** (a) Subir as telas do
   financeiro até segunda e fechar novembro na terça — **recomendado**: a
   distribuição sai no prazo e o saldo de novembro abre a carteira. (b) Adiar o
   fechamento de novembro até a carteira (meados de dezembro). A Uaus+ só chega à
   produção junto com essas telas, que vêm antes dela na dev.
2. **Uaus+: etiqueta ou campo novo?** (a) Etiqueta pública "Uaus+" —
   **recomendado**: o recurso já existe (fita no site, relatório de 30 dias); o
   produto só conta como Uaus+ se for marcado, e a pergunta acima de R$ 30
   lembra. (b) Campo "Linha" no produto: mais firme, mais 1 a 2 dias.
3. **O verde da faixa passa a usar só o Capital de Giro.** Em 23/11 ficou
   decidido que o saldo inteiro conta para comprar. Pela definição nova (o que
   pode ir para compras = custo das vendas ainda não gasto + aportes), o lucro
   guardado de meses anteriores deixa de contar para o verde e conta só para o
   amarelo. **Recomendado** seguir a definição nova.
4. **Para onde vai o lucro no fechamento.** Proposta: retiradas dos sócios; os
   10% do "sócio" Reinvestimento, que vira conta da loja, vão sozinhos para o
   Capital de Giro; o resto fica guardado e paga primeiro os custos do mês
   seguinte. A modal de reinvestimento continua valendo a qualquer momento.
   Alternativa: sem os 10% automáticos, só a modal.
5. **Textos do site.** No lugar do "sem exceção": "Quase tudo custa até R$ 30,00,
   e as novidades da linha Uaus+ são escolhidas a dedo para valer cada centavo.
   Comprar bem e pagar pouco é a regra da casa." As outras frases trocam "nenhum
   produto passa de R$ 30" por "quase tudo por até R$ 30" (tabela em 2.3). O nome
   "Uaus! Máximo 30" fica.

---

## 0. Onde estamos (27/11/2026, fim da tarde)

- **A API do financeiro v2 está em produção** desde 27/11/2026 às 16:20
  (`8de0969`); o script `2026-11-23_financeiro_saldo_aportes_faixa.sql` rodou no
  boot. O push cruzou com o pedido do dono de segurar a subida; ele preferiu
  manter a API no ar.
- **Admin, PDV e loja v2 continuam só na dev** (`e728641`), aguardando o dono.
  Com a API nova e as telas antigas:
  - vender, comprar e cadastrar continuam iguais;
  - o Resumo Financeiro já mostra o lucro pela conta nova (baixas e sobras no
    lucro, descontos de todas as origens);
  - **o admin antigo não confirma fechamento**: a API exige o saldo confirmado.
    O fechamento de novembro (01/12) precisa do admin v2 em produção, ou espera.
- Na `dev` do front, o financeiro v2 está na frente: **o que for feito na dev
  só chega à produção junto com ele** (a promoção é `dev:main`, em ordem).

---

## 1. O que o dono decidiu (27/11/2026)

1. **Teto.** "Não serve, compramos itens para serem vendidos por até próximo de
   200 reais, então podemos remover o limite máximo por enquanto."
2. **Site.** A Uaus+ é publicada normalmente. Sai o "sem exceção" e entra "uma
   nova frase que passe a ideia de lugar pra comprar barato ou com o melhor
   custo-benefício da cidade" — o texto ficou por minha conta (seção 2.3).
3. **Contas por finalidade:** Capital de Giro, Custos e Lucro Líquido,
   "disponíveis no momento no mês corrente, somando-se aos valores vindos de
   meses anteriores".
4. **Aporte e reinvestimento** numa modal com a conta de destino, que por padrão
   aponta para o Capital de Giro.
5. **A carteira**, nas palavras do dono:
   1. saldo que pode ser gasto com compras = custo dos produtos vendidos ainda
      não gasto + aportes;
   2. custos do mês, fixos e variáveis, incluindo os insumos (sacolas, pacotes
      de presente, limpeza e higiene);
   3. lucro líquido do mês, que fica em zero enquanto a loja não tiver saldo para
      as recompras e os custos;
   4. lançar um custo variável afeta o saldo na hora;
   5. a compra consome o saldo mesmo passando da cota de recompra, com alerta na
      compra e na carteira;
   6. o aporte entra como dinheiro para compras e pode devolver o lucro que as
      compras tinham consumido;
   7. a compra tem fonte pagadora: Saldo do caixa (padrão) ou Aporte financeiro,
      que registra o aporte e não consome o caixa.
6. **Produção:** "Não suba nada pra produção ainda."

---

## 2. Entrega 1 — Uaus+ e site (prioridade: o Natal)

### 2.1 Sem teto, com uma pergunta

- **O backend deixa de recusar preço acima de R$ 30** nas cinco portas de
  `SalePriceLimit` (cadastro e edição de produto, preço sugerido da compra,
  recebimento e entrada de estoque). O PDV nunca conferiu teto.
- **Acima de R$ 30, a tela pergunta antes de gravar**, nas mesmas portas: "R$
  189,90 passa de R$ 30. É um produto da Uaus+?". É trava contra erro de
  digitação (29,90 virando 299,00), não contra o preço. Confirmando, grava.
- **Sugestão de 40% de margem:** quando passa de R$ 30, a tela mostra as duas —
  "R$ 30,00 (Máximo 30)" e "R$ 36,70 (40% de margem)". A tela não escolhe sozinha
  um preço acima de R$ 30.

### 2.2 A Uaus+ é uma etiqueta pública

O sistema já tem **etiquetas** (Estoque › Tags) com cor e a opção "Exibir no
site": a etiqueta pública aparece como **fita colorida no card e no detalhe do
produto no site**, e cada etiqueta tem **relatório de vendas de 30 dias** no
admin (faturamento, lucro, vendas, estoque e os produtos parados).

- A Uaus+ vira a etiqueta pública "Uaus+", na cor da parede. Sem campo novo no
  produto, sem contrato novo.
- A pergunta acima de R$ 30 lembra de marcar a etiqueta, e oferece marcá-la
  quando ela existe.
- O custo da escolha: o produto só entra na fita e no relatório se estiver
  marcado. A pergunta acima de R$ 30 cobre o caso comum.

### 2.3 Textos do site (o nome "Uaus! Máximo 30" fica)

| Onde | Hoje | Proposta |
| --- | --- | --- |
| Destaque da home (o card laranja) | MÁXIMO 30 REAIS · "Nenhum produto da loja passa de R$ 30,00. É a regra da casa, sem exceção e sem letra miúda." | PREÇO BAIXO DE VERDADE · "Quase tudo custa até R$ 30,00, e as novidades da linha Uaus+ são escolhidas a dedo para valer cada centavo. Comprar bem e pagar pouco é a regra da casa." |
| Topo da home, título | "Uma loja com tudo por no máximo 30 reais!" | "O lugar para comprar bem e pagar pouco!" |
| Topo da home, texto | "…Nenhum produto em nossa loja custa mais que 30 reais… Surpreenda-se!" | "…Quase tudo custa até 30 reais, e cada peça é escolhida para valer o que custa… Surpreenda-se!" |
| Topo da home, selo | "Nenhum produto acima de R$ 30,00" | "Quase tudo por até R$ 30,00" |
| Novidades | "…e nenhum passa de R$ 30,00." | "…com o preço baixo de sempre." |
| Faixa "Venha conhecer" | "…e nenhum deles passa de R$ 30,00." | "…quase todos por até R$ 30,00." |
| Página não encontrada | "…cheia de coisas por no máximo R$ 30,00." | "…cheia de coisas boas por até R$ 30,00." |
| Rodapé | "Tudo o que você precisa por no máximo R$ 30,00. Qualidade e preço baixo em um só lugar." | "Tudo o que você precisa com preço baixo de verdade, quase tudo por até R$ 30,00. Qualidade e custo-benefício em um só lugar." |
| Google e compartilhamento (`index.html`) | "Tudo por até R$ 30", "tudo por no máximo R$ 30" | "Preço baixo de verdade em Tapira-PR", "quase tudo por até R$ 30" |

Evitei "o mais barato da cidade": é uma comparação que alguém pode cobrar.
"Comprar bem e pagar pouco" passa a mesma ideia sem prometer o que não se mede.
A imagem de compartilhamento (`og-image.png`) entra na conferência: se tiver a
frase antiga, avisa o dono.

### 2.4 Preço de três dígitos

Até ~R$ 200, conferir e ajustar onde a largura conta: cupom do PDV, etiqueta de
gôndola, banner de promoção (já reduz a fonte com três dígitos), catálogo (já
reduz) e card do site.

### 2.5 Verificação

- Testes do teto invertidos (acima de R$ 30 passa), pergunta e sugestão dupla
  nas quatro telas, textos do site.
- Smoke na dev: produto de R$ 189,90 cadastrado, comprado, recebido, vendido no
  `pdv-dev`, com etiqueta de gôndola e cupom; no site de dev, com a fita Uaus+.

### 2.6 O que o dono faz

- Lançar as compras da Uaus+ já (o admin de produção aceita): custo, preço
  sugerido em branco. O **recebimento** espera esta entrega.
- Quando ela subir, criar em produção a etiqueta pública "Uaus+".

---

## 3. Entrega 2 — Carteira e o resultado da Uaus+

### 3.1 A ideia

Cada venda se divide em duas partes: **o custo do produto**, que volta para o
Capital de Giro para ser recomprado, e **o lucro bruto**, que paga os custos do
mês; o que sobra é lucro líquido. As compras saem do Capital de Giro; se passam
dele, o excesso sai do lucro. É a faixa de compras escrita como saldos.

### 3.2 As contas do mês (até agora)

Notação do mês M, sempre "até agora" (no fechamento, o mês inteiro):

| Símbolo | O que é |
| --- | --- |
| CG₀, L₀ | Capital de Giro e Lucro retido que abriram o mês (do fechamento anterior) |
| V, C | vendas líquidas (com todos os descontos) e o custo delas (FIFO) |
| LB = V − C | lucro bruto |
| K | compras pagas (A caminho/Lançado, pela data da compra; inclui as pagas com aporte) e entradas tipo Compra sem compra ligada |
| A_G, A_C | aportes com destino Capital de Giro (inclui as compras pagas com aporte) e com destino Custos |
| R | reinvestimentos do mês (do lucro para o Capital de Giro) |
| F | custos fixos do mês (a lista de Custos Fixos) |
| X | custos variáveis lançados no mês (insumos e eventuais) e taxas de cartão das vendas |

As contas:

```
Capital de Giro      CG = CG₀ + C + A_G + R − K
Compras acima da cota E = máx(0, −CG)
Base do lucro         B = L₀ + LB + A_C − R − E
Custos do mês        CU = F + X        cobertos = mín(máx(B, 0), CU)
Lucro disponível     LD = máx(0, B − CU)
Saldo calculado       S₀ + V + A − K − F − X   (= máx(CG, 0) + B − CU)
```

- O Capital de Giro pode ficar negativo: as compras passaram da cota, e o
  excesso aparece como "compras acima da cota", descontado do lucro.
- Os **fixos contam o mês inteiro desde o dia 1º**: o sistema não sabe quando
  cada conta é paga. O lucro aparece quando o lucro bruto cobre os custos (em
  novembro, no dia 10).
- **Baixas não mexem na carteira** (não sai dinheiro); entram no resultado do
  fechamento, como hoje.
- **O lucro retido** (o que ninguém retirou no fechamento) cobre primeiro os
  custos do mês seguinte e soma no lucro disponível. É a "reserva" que vem de
  meses anteriores — por isso não há uma conta de custos com saldo próprio.
- O saldo calculado é o mesmo número que o fechamento vai calcular.

### 3.3 Exemplo: novembro, 01 a 26/11 (produção)

Como se a carteira tivesse começado em 01/11, sem saldo inicial, sem aporte e
sem custo variável lançado:

| | Valor |
| --- | --- |
| Vendas líquidas (247 vendas) | R$ 6.301,13 |
| Custo das vendas → Capital de Giro | R$ 3.789,26 (60%) |
| Lucro bruto | R$ 2.511,87 (40%) |
| Compras pagas (41) | R$ 2.751,68 |
| **Capital de Giro** | 3.789,26 − 2.751,68 = **R$ 1.037,58** para compras (verde) |
| Custos do mês | fixos R$ 864,90 + taxas de cartão R$ 27,99 = R$ 892,89 — cobertos em 10/11 |
| **Lucro disponível** | 2.511,87 − 892,89 = **R$ 1.618,98** |
| Saldo calculado | R$ 2.656,56 (= 1.037,58 + 1.618,98) |

A rosca do mês: custo das vendas 60%, custos 14%, lucro líquido 26%.

Com uma compra da Uaus+ de R$ 2.000 (valor ilustrativo):
- **paga pelo caixa:** Capital de Giro −R$ 962,42, alerta "passou R$ 962,42 da
  cota", faixa amarela; o lucro disponível cai para R$ 656,56;
- **paga com aporte de um sócio:** Capital de Giro e lucro não mudam, e o aporte
  fica registrado no nome dele;
- **paga pelo caixa e, depois, aporte de R$ 1.000 no Capital de Giro:** ele
  volta a R$ 37,58 e o lucro, a R$ 1.618,98 (item 6 do dono).

### 3.4 O que alimenta a carteira

- **Venda:** automática, pelo PDV.
- **Compra:** campo novo **"Pago com"**: Saldo do caixa (padrão) ou Aporte de
  sócio (Wagner, Eduardo). Com aporte, o aporte é registrado no nome do sócio
  (aparece em Aportes, ligado à compra, só leitura ali) e o Capital de Giro não
  muda. Pendente não conta, como hoje. A compra é paga por uma fonte só.
- **Custo variável:** "Lançar custo" — data, tipo (**Insumo**: sacolas, pacotes
  de presente, limpeza e higiene; **Eventual**: conserto, contador), descrição e
  valor. Afeta a carteira na hora. Mês fechado não aceita.
- **Taxa de cartão:** automática — o PDV já registra a taxa de cada pagamento
  (R$ 27,99 em novembro). Hoje ela não entra em conta nenhuma.
- **Aporte:** a modal de hoje ganha a **conta de destino**: Capital de Giro
  (padrão) ou Custos do mês.
- **Reinvestimento:** a mesma modal, com origem "Lucro disponível" e destino
  Capital de Giro. Até o lucro disponível do momento.

### 3.5 A faixa de compras continua, recalculada

- **Verde:** CG ≥ 0 — a compra cabe no Capital de Giro.
- **Amarelo:** CG < 0, mas o lucro cobre o excesso e os custos continuam
  cobertos — comprando com o lucro.
- **Vermelho:** o excesso come o dinheiro dos custos — risco para o fechamento.
- O que muda em relação à v2: a linha do verde passa a usar **só o Capital de
  Giro**, e não o saldo inteiro; custos variáveis e taxas entram na conta.
- Alertas: na compra (a linha da faixa no editor, e a pergunta no vermelho, como
  hoje) e na carteira.

### 3.6 A tela Carteira (no lugar do Painel Financeiro)

- Três cartões: **Capital de Giro** (disponível para compras), **Custos do mês**
  (cobertos x de y, fixos e variáveis) e **Lucro disponível**.
- Rosca das vendas do mês: custo das vendas, custos e lucro líquido; "compras
  acima da cota", quando houver.
- Os custos, aportes e reinvestimentos do mês, com os botões **Lançar custo**,
  **Lançar aporte** e **Reinvestir lucro**.
- O saldo calculado até agora.
- Cores: custo das vendas em azul-acinzentado, custos em âmbar, lucro em verde.
  Vermelho fica para alerta, como no resto do sistema.
- O cartão do Dashboard vira o resumo da carteira.

### 3.7 O fechamento (conta versão 3)

- **Passo 2:** os custos variáveis vêm dos lançamentos do mês (dá para lançar
  ali também), e as taxas de cartão entram como custo.
- **Passo 3:** retiradas (aviso acima do lucro disponível); a parte do
  Reinvestimento no rateio vai para o Capital de Giro; saldo confirmado; e a
  **divisão para o mês seguinte**: Capital de Giro (sugerido: o do fim do mês mais
  o reinvestimento, até o confirmado) e Lucro retido (o resto). Editável.
- A diferença entre confirmado e calculado (taxa, quebra de caixa) cai no lucro
  retido.
- Fechamentos v1 e v2 não são recalculados.

### 3.8 O sócio "Reinvestimento"

Criado em 01/11/2026 com 10% porque os sócios ativos precisam somar 100%. Na tela
de Sócios, o dono o marca como **conta da loja**, sem script: ele continua nos
10% do rateio, sai das retiradas e da lista de aportes, e sua parte vai para o
Capital de Giro no fechamento.

### 3.9 Abertura da carteira

O primeiro mês da carteira abre com o saldo confirmado do último fechamento. O
sistema sugere a divisão calculando aquele mês como se a carteira já existisse
(Capital de Giro do fim do mês mais a parte do Reinvestimento, até o confirmado);
o dono confirma ou ajusta.

### 3.10 Resultado da Uaus+ (relatório por etiqueta)

Para uma etiqueta e um período (padrão: desde a primeira entrada dos produtos
dela) — vale para a Uaus+ e para qualquer outra (Natal, por exemplo):

- **Dinheiro:** investido (custo das entradas), vendido, lucro bruto, estoque
  ainda na prateleira (a custo) e o % do investimento que já voltou.
- **Giro:** % das peças vendidas desde a entrada, esgotadas e paradas há mais de
  30 dias. Referência: as peças de R$ 25 a R$ 30 de set–out giraram 45%.
- **Margem** contra a da loja (41%).
- **Ticket:** vendas com produto da etiqueta contra vendas sem; a fatia dela no
  faturamento; e se as vendas sem a etiqueta se mantiveram.
- **Por produto:** o que repor e o que não repetir.

### 3.11 Dados e API (resumo)

- Script aditivo e idempotente: `expenses` (custos variáveis); `fund_transfers`
  (reinvestimentos); `capital_contributions.destination` (padrão Capital de
  Giro); `purchases.funding_source` (padrão caixa) e `funding_partner_id`;
  `partners.kind` (pessoa ou conta da loja); em `financial_closings`, Capital de
  Giro e Lucro retido de abertura e de fechamento, reinvestimento e taxas de
  cartão, com `calculation_version` 3.
- O aporte pago por compra não é linha em `capital_contributions`: é a própria
  compra com `funding_source` aporte, somada pelo `FinancialPeriodTotalsService`
  (uma conta só). Sem sincronia para quebrar quando a compra muda.
- Endpoints: `GET /Wallet?month=yyyy-MM`, `/Expenses`, `/FundTransfers`; campos
  novos em compras, aportes, sócios e fechamentos. A faixa sai da mesma conta da
  carteira.

### 3.11.1 Contrato da etapa de API (29/11/2026)

A carteira é a faixa de compras escrita como saldos — a mesma conta, com S
dividido em Capital de Giro e Lucro retido e com os custos variáveis dentro:

```
linha verde    = CG₀ + C + A_G + R                    (folga do verde = Capital de Giro)
linha vermelha = (CG₀ + L₀) + V + (A_G + A_C) − F − X (folga do vermelho = saldo calculado)
faixa          = PurchaseBudgetRules.Classify(K, verde, vermelho) — como hoje
CG = verde − K;  E = máx(0, −CG);  LB = V − C;  B = L₀ + LB + A_C − R − E
CU = F + X;  cobertos = mín(máx(B, 0), CU);  LD = máx(0, B − CU)
```

- **Abertura (CG₀, L₀):** do fechamento v2 do mês anterior. `closing_working_capital`
  (nova, anulável) guarda quanto do saldo confirmado é Capital de Giro; nula, é o
  saldo inteiro (L₀ = 0). A tela de abertura que a preenche vem com o fechamento.
- **X** = `expenses` do mês (Insumo, Eventual) + taxa de cartão (`sale_payments.transaction_fee`
  das vendas não canceladas — em reais por pagamento).
- **A_G** = aportes com `destination` Capital de Giro + compras pagas (A caminho
  ou Lançado) com `funding_source` aporte de sócio, pela data da compra. **A_C** =
  aportes com destino Custos. `ContributionsTotal` = A_G + A_C: a compra paga com
  aporte entra em K e em A, e o caixa não muda.
- **R** = `reinvestments` do mês: do lucro disponível para o Capital de Giro, até
  o LD do momento. Mês fechado não aceita custo, reinvestimento nem aporte.
- `GET /PurchaseBudget` ganha os campos da carteira; as linhas verde e vermelha
  passam às fórmulas acima, e a tela de Compras continua comparando K com elas.
- Novos: `/Expenses` e `/Reinvestments` (GET `?month=`, POST, PUT, DELETE).
  `/CapitalContributions` ganha `destination` (e lista as compras pagas com
  aporte, só leitura, com `purchaseId`); `/Purchases` ganha `fundingSource` e
  `fundingPartnerId`.
- O fechamento v2 continua igual (custos variáveis digitados nele, sem taxa);
  quem passa a ler `expenses` e taxa é o fechamento v3.

### 3.12 Testes

A conta das contas no domínio (com as bordas: CG negativo, lucro zero, mês sem
venda, aporte que devolve o lucro), a trava de mês fechado nos lançamentos, a
compra paga com aporte, a divisão do fechamento, a tradução das agregações para
SQL (`ToQueryString()`), e os hooks e telas no front.

---

## 4. Ordem

| Etapa | O quê | Quando |
| --- | --- | --- |
| 0 | Admin, PDV e loja do financeiro v2 (já na dev; a API já está em produção) | quando o dono liberar; antes do fechamento de novembro, se ele for em 01/12 |
| 1 | Uaus+ e site | 1 a 2 dias na dev; sobe junto com a etapa 0 |
| 2 | Carteira e resultado da Uaus+ | cerca de uma semana na dev; produção antes do fechamento de dezembro (01/01) |

O fechamento de novembro pode ser no v2, em 01/12 (pede a etapa 0 antes), ou
esperar a carteira e já sair nela. O saldo confirmado de novembro é o que abre a
carteira.

---

## 5. Assumido — o dono pode vetar

O que pede decisão (Uaus+ como etiqueta, o verde só com o Capital de Giro, o
destino do lucro) está no topo, em "Decisões antes de aprovar".

1. Sem teto no backend; acima de R$ 30, a tela só pergunta (trava de digitação).
2. Os fixos contam o mês inteiro desde o dia 1º: o lucro fica zero até o lucro
   bruto cobri-los (em novembro, no dia 10).
3. Baixas ficam no resultado do fechamento, fora da carteira (não sai dinheiro).
4. As taxas de cartão entram como custo — o lucro do fechamento v3 fica menor
   por elas (~R$ 30/mês hoje).
5. Custo das vendas sem vermelho no gráfico (vermelho é alerta).
6. O fixo "Suprimentos" (R$ 50) sai da lista quando os insumos passarem a ser
   lançados — senão conta duas vezes.
7. Uma compra tem uma fonte pagadora só (caixa ou aporte).

---

## 6. Fora do escopo

Caixa diário e conciliação bancária; taxa por adquirente; compra paga parte com
caixa e parte com aporte; resgate do Capital de Giro para o lucro fora do
fechamento (no fechamento, a divisão é editável); limite de faturamento do MEI.

---

## 7. O que falta (plano de 29/11/2026, depois da subida)

Em produção desde 29/11/2026 16:29: a carteira (API e tela), "Pago com", destino
do aporte, etiqueta Uaus+ automática, "Atualizar listas" e o filtro Máximo 30 /
Uaus+. Falta o que está abaixo.

### 7.1 Como o saldo funciona hoje (pergunta do dono)

- O saldo só nasce no **fechamento**: no passo 3, o "saldo confirmado" é digitado
  (o dinheiro contado), ao lado do calculado, e diferença acima de R$ 1,00 pede
  observação. Esse número abre o mês seguinte.
- **Não há onde corrigi-lo depois.** O fechamento confirmado não se edita: o único
  caminho é excluir o último fechamento e refazê-lo.
- **No meio do mês não há saldo digitado:** a Carteira mostra o *calculado*
  (abertura + vendas + aportes − compras − custos), e esse cálculo conta os
  custos fixos do mês inteiro como já pagos — por isso ele não bate com a gaveta
  e o banco antes de os fixos serem pagos.

### 7.2 Etapa A — Conferência de caixa (nova; decisão 1)

Uma contagem opcional, quando o dono quiser (não é rotina diária):

- Botão **"Conferir caixa"** na Carteira. O dono digita quanto há **na gaveta**,
  **no banco** e **a receber da maquininha** (a soma é o dinheiro contado) e marca
  quais custos fixos do mês **já foram pagos**.
- O sistema mostra o **dinheiro que deveria existir agora**: abertura + vendas +
  aportes − compras pagas − custos lançados − taxas − fixos marcados como pagos.
- A diferença vira um lançamento **"Ajuste de caixa"** (positivo ou negativo, com
  observação obrigatória acima de R$ 1,00 — taxa, troco errado, despesa sem
  lançar). Ele entra no lucro disponível, como a diferença do fechamento já faz.
- A partir daí a Carteira passa a bater com a contagem. No fechamento, a
  diferença que sobra é só o que aconteceu depois da última conferência.
- Mês fechado não aceita conferência. Excluir a conferência desfaz o ajuste.

### 7.3 Etapa B — Fechamento com a carteira (versão 3; antes de 01/01)

> **Substituída em 26/12/2026 (versão 4).** O dono pediu o fechamento sem campo a
> preencher: o lucro é distribuído inteiro, quem reinvestir lança aporte, o que fica
> na loja é calculado e a conferência de caixa é opcional. Do texto abaixo valeram os
> custos lançados, as taxas e a faixa pela conta da carteira; retiradas digitadas,
> saldo confirmado e divisão do saldo não foram feitos. Ver
> `apps/admin/src/features/financial-closings/README.md`.

- **Passo 2:** os custos variáveis passam a vir dos lançamentos do mês (dá para
  lançar ali também), e as taxas de cartão entram no resultado.
- **Passo 3:** retiradas (aviso acima do lucro disponível); a parte do
  **Reinvestimento** vai sozinha para o Capital de Giro; saldo confirmado; e a
  **divisão para o mês seguinte**: Capital de Giro (sugerido: o do fim do mês mais
  o reinvestimento, até o confirmado) e Lucro retido (o resto), editável.
- **Sócios:** o "Reinvestimento" vira **conta da loja** — continua nos 10% do
  rateio, sai das retiradas e da lista de aportes.
- **Abertura da carteira (decisão 3):** o saldo confirmado de novembro (fechado na
  conta atual, terça) abre dezembro. Na Carteira, um aviso "Dividir o saldo de
  abertura" deixa o dono dizer quanto dele é Capital de Giro; o resto vira lucro
  retido. Grava no fechamento de novembro (`closing_working_capital`, já existe).
- A faixa congelada no fechamento passa a sair da conta da carteira (hoje ainda é
  a antiga, sem taxas).

### 7.4 Etapa C — Resultado da Uaus+

O relatório por etiqueta da seção 3.10: investido x recuperado, giro (% vendido,
esgotados, parados há mais de 30 dias), margem contra a da loja, ticket das
vendas com e sem Uaus+, fatia no faturamento e ranking por produto. Na tela de
Etiquetas (botão "Resultado") e no grupo BI.

### 7.5 Pontos pequenos que entram junto

- Excluir sócio que só tem compra paga com aporte: mensagem "desative em vez de
  excluir" no lugar do erro genérico.
- Compra de várias variações sem sugerido: a coluna Preço mostra o maior preço
  (hoje "—"), o mesmo que o filtro Máximo 30 / Uaus+ usa.

### 7.6 Ordem

| Etapa | O quê | Quando |
| --- | --- | --- |
| A | Conferência de caixa | primeiro: pequena, e responde à dúvida do dono |
| B | Fechamento v3, Reinvestimento como conta, abertura da carteira | na dev até meados de dezembro; produção antes de 01/01 |
| C | Resultado da Uaus+ | depois de B; até lá, o relatório de 30 dias da etiqueta serve |

### 7.7 Decisões antes de começar

1. **Conferência de caixa (Etapa A):** fazer como em 7.2? (recomendado)
2. **Onde a diferença da conferência cai:** no lucro disponível (recomendado, como
   o fechamento já faz) — ou num "Ajustes de caixa" separado que só o fechamento
   resolve?
3. **Abertura da carteira:** o saldo de novembro entra todo como Capital de Giro e
   o dono ajusta se quiser (recomendado) — ou a tela obriga a dividir antes?

**Respostas do dono (29/11/2026):** aprovou as três recomendações. Sobre a
conferência: "deva poder permitir lançar contagem de caixa com valores de saldo
positivo, igual ou negativo. Se for lançado com valor negativo ao previsto pelo
sistema, deveria ter que informar um motivo" — implementado sem a tolerância de
R$ 1,00 do fechamento: qualquer falta pede motivo; sobra e igual, não. Contou ~R$
2.600 no caixa em 29/11, troco (R$ 200 a 300) incluído — o troco é dinheiro da
loja e entra na contagem da gaveta.

**Etapa A entregue em 29/11/2026** (seção 7.2, com a regra acima). Em novembro a
conferência fica bloqueada: o mês anterior (outubro) foi fechado na conta antiga e
não há saldo de abertura. Ela começa a valer em dezembro, a partir do saldo
confirmado no fechamento de novembro (01/12).
