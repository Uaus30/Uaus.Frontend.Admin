# Perfil dos clientes (Admin)

Relatórios › Perfil dos clientes (`/relatorios/perfil-dos-clientes`), entregue em
06/12/2026. Responde **quem compra na loja** juntando duas fontes que nenhuma
outra tela soma: a ficha do cliente cadastrado e o perfil que o caixa anota na
venda sem cliente (sexo e faixa de idade de olho, e a pergunta "é a primeira
compra?"), gravados pelo PDV desde a entrega 3 do plano do encerramento.

O cálculo inteiro é do servidor (`GET /CustomerProfileReport?from&to`, em
`Uaus.Backend.Api/Uaus.Application/Services/CustomerProfileReportBuilder.cs`).
Esta feature só escolhe o período e desenha.

## Regras de negócio

### 1. Conta vendas, não pessoas

Cada número é de **vendas** do período (canceladas fora). A venda sem cliente
não tem como ser ligada a outra do mesmo cliente, então "pessoas" não existe
aqui: uma cliente que voltou três vezes sem cadastro são três vendas
"Feminino · 35–59".

### 2. Uma fonte por venda — nunca as duas

- **Venda com cliente** vale pela ficha. A idade sai da data de nascimento **na
  data da venda** (quem fez 60 depois continua 35–59 naquela compra); sem data,
  da faixa cadastrada.
- **Venda sem cliente** vale pelo que o caixa anotou.
- Uma venda reeditada no admin que ganhou cliente pode ter sobrado com a
  anotação antiga: ela conta pela ficha. Somar as duas contaria a mesma compra
  duas vezes. É a mesma regra do selo verde da lista de Vendas
  (`features/sales/components/SaleProfileBadges.tsx`).
- A linha **"Sem o dado"** junta a venda sem anotação e a ficha sem o dado. Ela
  é o tamanho do que falta conhecer — e inclui toda venda de antes de 06/12/2026,
  quando o caixa ainda não anotava.

### 3. Clientes novos

"1ª compra" é a resposta do caixa à pergunta do pagamento. O gráfico empilha os
que saíram **com cadastro** (embaixo) e **sem cadastro** (em cima). O número do
topo diz também em quantas vendas a pergunta foi respondida: sem isso, "3
clientes novos" num dia em que ninguém perguntou parece um dia fraco.

### 4. Preenchimento por operador

Das vendas sem cliente de cada operador, quantas ganharam o perfil anotado. É o
número para conversar com o balcão, não para punir: a anotação é opcional e o
PDV nunca segura a venda por ela.

### 5. Vales de volta

- **Entregues**: vendas em que o caixa marcou "Entreguei o vale" numa campanha
  com vale configurado.
- **Usados**: resgates de cupom **vinculado à campanha** (o VOLTA5 tem que estar
  ligado à NATAL2026 em Marketing › Cupons), não estornados, em venda não
  cancelada. O vale é papel e não carrega quem o recebeu: o elo é a campanha.
- O vale entregue em dezembro volta em janeiro. Só um período que cubra a
  entrega e o uso mostra a taxa de volta; o mês corrente sozinho subestima.

### 6. Período

Atalhos: este mês (padrão), mês passado, 30 e 90 dias, sempre no relógio da
loja (`toDateKey`). O servidor recusa período invertido ou maior que um ano. Os
dias do gráfico param em hoje: o resto do mês não aparece como zero.

### 7. Admin no ar antes da API

O deploy do front e o do back não são atômicos (o merge da `dev` para a `main`
sobe os dois de uma vez, mas a Vercel costuma terminar antes da Railway). Por
isso o hook não repete a chamada recusada (`retry: false`): um 404 vira na hora
a mensagem "Não foi possível carregar o relatório" com o botão de tentar de
novo, em vez de uma tela carregando por meio minuto.
