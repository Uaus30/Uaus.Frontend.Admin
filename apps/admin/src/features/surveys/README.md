# Pesquisas (Marketing › Pesquisas)

Entrevistas de pesquisa registradas pelo celular, uma pessoa atrás da outra
(pedido do dono, 10/12/2026). A primeira é a da entrega do cupom NATAL2026 na
rua; o formato serve a qualquer pesquisa.

Rotas: `/marketing/pesquisas` (a lista, no menu) e `/marketing/pesquisas/<chave>`
(o formulário — é o link que vale salvar na tela inicial do celular).
Caminhos em `surveys-route.ts`.

## As perguntas vêm da API, não daqui

O admin **não conhece nenhuma pesquisa**. As perguntas, as opções, a ordem e
quando cada uma aparece moram no catálogo da API
(`Uaus.Backend.Api/Uaus.Application/Services/Surveys/SurveyCatalog.cs`), e a
tela desenha o que `GET /Surveys/{key}` devolve. Pesquisa nova, ou pergunta
corrigida, é mudança e deploy **só da API**; esta feature não muda.

Tipos de pergunta: escolha única (radios), múltipla (checkboxes em duas
colunas) e texto livre. Opção pode pedir complemento ("Outro: qual?", opcional)
e pode trazer um **recado ao entrevistador**, que aparece em âmbar quando ela é
marcada — na pesquisa do Natal, "Explique: Rua Paranaguá, 663, pertinho do
Correios" para quem não sabe onde a loja fica.

## Regras da tela

### 1. A pergunta só aparece quando a condição dela é atendida — e a condição encadeia

`lib/survey-rules.ts` (`visibleQuestions`) percorre as perguntas na ordem e só
enxerga o que foi marcado nas perguntas **visíveis** anteriores. É a mesma
regra do servidor (`SurveyAnswerRules.cs`). Por isso, se a pessoa muda a
primeira resposta de "Nunca entrei na loja" para "Sim, várias vezes", somem o
"conhece a loja?" **e** o "por que ainda não passou lá?", mesmo com respostas
marcadas no rascunho.

O envio (`buildPayload`) leva **só o que está à vista**. Sem isso, a resposta
escondida iria junto e o servidor recusaria a entrevista inteira ("não se
aplica") — na rua, na frente da pessoa.

### 2. O que falta aparece no toque em "Salvar", não antes

Pergunta pintada de vermelho enquanto a pessoa ainda está respondendo é
ruído. O primeiro "Salvar" incompleto marca as obrigatórias sem resposta e o
perfil, mostra "Faltam N" na barra e rola até a primeira falta.

### 3. O perfil é de olho e obrigatório

Gênero e faixa etária **aparentes**, com as mesmas quatro faixas do "Quem
comprou?" do PDV (até 17, 18 a 34, 35 a 59, 60 ou mais): o relatório "Perfil
dos clientes" fala as mesmas. Obrigatórios quando a pesquisa anota perfil — são
dois toques, e campo opcional vira campo que ninguém preenche. Observações é
livre e opcional.

### 4. A entrevista não entra duas vezes quando o 4G cai

Cada formulário tem uma chave (`clientRequestId`, `crypto.randomUUID()`). Se o
envio falha, o formulário **continua preenchido** e o "Salvar" de novo manda a
**mesma** chave: se a primeira tentativa chegou a gravar, o servidor devolve a
já gravada em vez de contar duas. A chave só troca quando a gravação dá certo
ou no "Limpar e começar de novo" — sem trocar no limpar, uma entrevista nova
com a chave de uma tentativa que gravou "sem avisar" voltaria como a anterior e
sumiria.

### 5. Gravou, limpa

Deu certo: aviso "Resposta nº N salva", formulário em branco, a tela de volta
na primeira pergunta, contadores (hoje/total) e últimas respostas atualizados.
Enquanto grava, o formulário fica travado (`fieldset disabled`), para nenhum
toque cair num rascunho que vai ser limpo — mas só até a API responder: a
recarga dos contadores corre depois, sem segurar o "Salvando..." (no 4G da rua,
esperar por ela travava a próxima entrevista).

### 6. Últimas respostas e exclusão

Embaixo do formulário, as cinco últimas entrevistas (número, hora, perfil e a
primeira resposta) — a prova de que gravou. A lixeira exclui a salva por
engano, com confirmação nomeando o número; a exclusão é lógica e tira a
entrevista das contas. O número é a posição entre as não excluídas: excluir
uma antiga renumera as seguintes.

### 7. Pesquisa encerrada

Continua na lista com o selo "Encerrada"; o formulário abre para consulta, sem
a barra de salvar.

## Celular

- Botões de 48px de altura e texto de 16px (o polegar, em pé, com a outra mão
  nos cupons). Marcado em verde com ✓, como o "Quem comprou?" do PDV.
- A barra de salvar fica presa ao pé (`sticky` com `bottom` negativo igual ao
  respiro do `<main>`, ver `SurveySubmitBar`), com "Hoje" e "Total" ao lado.
- Hora das últimas respostas recortada da string da API (`formatAnsweredAt`),
  sem passar por `Date`: a API manda o horário da loja sem fuso.
