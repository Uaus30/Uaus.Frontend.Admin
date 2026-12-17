# Pesquisa do site

A página `/pesquisa` (17/12/2026): a pesquisa que a loja manda no grupo de
WhatsApp e a própria pessoa responde, sem login. As perguntas moram na API
(`Uaus.Application/Services/Surveys/WhatsAppGroupSurvey.cs`); aqui só se desenha
o que `GET /Storefront/survey` devolve.

## Regras de negócio

- **Uma pergunta por tela, e a próxima depende da resposta.** A regra é de
  `packages/core/src/survey.ts`, a mesma do admin e espelho da do servidor, que
  recusa resposta de pergunta escondida. Quem nunca foi na loja não recebe
  pergunta de sugestão (pedido do dono: essas pessoas disseram, na rua, que não
  têm noção de como é a loja para opinar).
- **O toque já leva adiante** na escolha única. O botão de seguir só aparece
  quando serve para algo: texto, "Outro", pergunta opcional ("Pular") ou pergunta
  já respondida de quem voltou. Tocar de novo na resposta marcada confirma e
  segue; só a opcional desmarca.
- **Um preenchimento por aparelho.** O navegador guarda um código secreto
  (`lib/device-token.ts`), gravado ANTES do envio: se a internet cair depois de a
  API gravar, a próxima visita acha a resposta. O servidor tem uma linha por
  código, então repetir o envio corrige em vez de somar.
- **É um freio, não uma tranca.** Aba anônima, outro navegador ou dados limpos
  abrem um formulário novo (o Safari apaga sozinho o que o site guardou depois de
  7 dias sem visita). Barrar isso pediria nome ou telefone, e a tela promete que
  não pede.
- **Quem volta ao link muda a própria resposta** enquanto a pesquisa estiver
  aberta; encerrada, vê só o aviso. Se a resposta anterior não carregar, a tela
  oferece "Tentar de novo" em vez de um formulário em branco, que faria a pessoa
  responder de novo.
- **Cada endereço é uma pesquisa.** `/pesquisa` é a do momento; `/pesquisa/uaus-mais`,
  a da Uaus+. Em cada um só se responde e se muda a própria, com código próprio. O
  botão "Opinar sobre a Uaus+", na tela final da do grupo, é só um link.
- **A continuação aproveita respostas** (`lib/inherited-answers.ts`): frequência de
  compra, idade e gênero dados na do grupo vão no envio da Uaus+ sem perguntar de
  novo. Opcional pulada lá não volta aqui. Quem abre o link direto, sem a outra
  respondida neste aparelho, recebe as três perguntas no fim.
- **Recado entre perguntas** (`notice`, escrito na API): tela com o coração laranja,
  logo depois da resposta. Na Uaus+ ele vem depois da opinião de propósito: antes,
  empurraria a pessoa a responder bem.
- **Encerrada**, a tela diz que acabou, sem "Mudar". O convite para a Uaus+ continua
  ali enquanto ela estiver aberta; encerrada a Uaus+, o botão some de todo lugar.
- **O código nunca vai na URL.** A API conta as rotas por IP no relatório de
  acessos, e o código ali ligaria a resposta anônima a quem respondeu.
- **Sem menu nem rodapé** (`bare` em `routes.ts`) e fora da navegação do site: só
  chega quem recebeu o link.
- **Agradecimento com confete**, que some com "reduzir movimento" ligado. Sem
  cupom, por decisão do dono.
