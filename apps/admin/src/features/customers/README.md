# Módulo de Clientes (`features/customers`)

Este módulo gerencia a listagem, busca debounced, paginação, cadastro, edição e estatísticas de vendas por cliente no painel administrativo do sistema. Ele segue o padrão **AI-First** de separação de responsabilidades.

---

## 📂 Estrutura de Arquivos

- `components/CustomersTable.tsx`: Tabela de apresentação da base de clientes com controles de paginação e botões de ação (editar e deletar). Exibe o consolidado de compras.
- `components/CustomerLoyaltyDialog.tsx`: Extrato do cartão fidelidade, impressão e ajuste manual com motivo (`hooks/useCustomerLoyalty.ts`, `lib/loyalty-statement.ts`).
- `components/CustomerEditorModal.tsx`: Modal de cadastro/edição de clientes, enxuta como o cadastro rápido do PDV (07/12/2026): em cima, nome, telefone, sexo e faixa de idade; o resto em "Mais dados" (`CustomerMoreFields.tsx`), recolhido no cadastro novo e aberto na edição quando há o que mostrar. O telefone é formatado ao sair do campo.
- `hooks/useCustomers.ts`: Centraliza a consulta paginada, a busca debounced e as mutations de persistência.
- `types.ts`: Tipagens e contratos locais.

---

## ⚙️ Regras de Negócio Importantes

### 1. O consolidado de compras é do SERVIDOR, não do navegador

A tela mostra, por cliente, **total gasto**, **número de compras** e **data da última compra**. Os três vêm somados pelo banco, em `GET /Customers/summary` (hook `useGetCustomerSummaries`, no `packages/api-client`).

Antes do item 4.1 esses números eram calculados aqui: o hook chamava `useAllSales()`, que varria a tabela de vendas **inteira** — todas as páginas, sem filtro — e somava por cliente no navegador. Quinze linhas na tela custavam a operação completa da loja em memória. E o custo crescia para sempre:

- catálogo (departamento, categoria, etiqueta) estabiliza em centenas de linhas; **venda não estabiliza nunca**;
- `fetchAllPages` **lança** ao passar de 20 mil itens, em vez de devolver a lista cortada. Meia lista de vendas não parece quebrada, parece faturamento menor — por isso ele falha em vez de truncar;
- ou seja, a tela tinha prazo de validade: parava de abrir quando a loja chegasse a 20 mil vendas.

Custo medido, contando as requisições de rede no teste do hook:

|                      | Antes                                                                   | Depois |
| -------------------- | ----------------------------------------------------------------------- | ------ |
| Requisições ao abrir | 1 + ⌈vendas ÷ 200⌉ (5 mil vendas = 26; 20 mil = 101; acima disso, erro) | **1**  |

`useCustomers.test.tsx` trava isso: ele conta as chamadas de `fetch` de verdade e falha se `/Sales` voltar a ser pedido. Reintroduzir a varredura não quebraria nenhuma tela — ela só voltaria a ficar lenta e, um dia, a não abrir.

**Total já líquido.** `totalPurchased` soma `Sale.Total`, que já teve desconto e cupom abatidos na gravação da venda. Subtrair desconto de novo contaria o abatimento duas vezes.

**Nulo é informação.** `lastPurchaseAt` é nulo para quem nunca comprou, e a tabela mostra `—`. Zerar a data faria a coluna exibir 01/01/0001 com cara de compra real.

### 2. Cadastro do programa de fidelidade (01/10/2026)

O cliente é a identidade do programa de fidelidade, e o cadastro é o mesmo do caixa (`apps/pdv`, regra 14 do README do PDV):

- **Obrigatórios: o nome (apelido serve) e o telefone ou o CPF.** É por eles que o caixa acha o cliente.
- **No cadastro novo, sexo e faixa de idade também são obrigatórios** (07/12/2026, como no PDV desde 06/12): o relatório "Perfil dos clientes" compara quem se cadastra com quem só compra, e cadastro sem perfil é o buraco dele. Na edição não, para não barrar corrigir o telefone de um cliente antigo até alguém adivinhar a idade dele.
- **Telefone e CPF são gravados só com dígitos, e não se repetem.** O telefone sem DDD ganha o DDD padrão da loja (Configurações › Clientes, 44 de fábrica). O servidor normaliza e recusa o repetido com 409, cuja frase já diz de quem é o número; a modal confere antes com `checkCustomerIdentity` (`@workspace/core`), e o erro aparece no campo, não num toast.
- **Perfil opcional**: sexo, faixa de idade (calculada pelo nascimento quando ele vem), cidade (o cadastro novo já vem com a da loja), como conheceu a loja, nascimento (dd/mm/aaaa, para o brinde do aniversário), observações, e ainda email e endereço, que só o admin pede.
- **Duas colunas alinhadas, e o preenchido em verde** (`filledFieldClass` e `ChoiceChips`, do `@workspace/ui`): pedido do dono para ver de relance o que falta.
- O DDD e a cidade da loja só são pedidos com a modal aberta: a listagem continua custando **uma** requisição (o teste do hook trava isso).
- A busca da tabela é a mesma do caixa: telefone até sem DDD, CPF com ou sem máscara, nome.

### 3. O cartão fidelidade do cliente (entrega 5, 01/10/2026)

- **Coluna "Cartão"**: os carimbos do cartão aberto e válido ("3 de 10"), somados pelo servidor na mesma consulta da listagem (`GET /Customers/summary`) — continua uma requisição. `—` para quem não tem cartão aberto (nunca carimbou, ou o cartão venceu).
- **O botão do carimbo** abre o extrato — desde 07/12/2026 o mesmo do PDV (`LoyaltyStampSlots`, `LoyaltyRewardBadges` e `LoyaltyHistory`, do `@workspace/ui`, montados por `buildStatementView`, do core): o cartão em estrelas no alto, os prêmios em selo e o histórico com o selo +N/−N de cada linha, o motivo e quem ajustou. Cada carimbo com a data, marcando o extra do cartão novo e o ajuste manual (com o motivo), e cada prêmio — trocado em, venceu em, disponível até. É o mesmo texto do extrato do PDV (`describeLoyaltyReward`, do `@workspace/core`): o cliente que viu um e pergunta pelo outro ouve a mesma frase. **Imprimir extrato** usa a impressora do caixa (`printLoyaltyStatement`) com os dados da loja; os dados da loja só são pedidos com o diálogo aberto.
- **Ajuste manual, só com motivo.** De 1 a 10 carimbos, com sinal de menos para tirar; o motivo é obrigatório e aparece no extrato. Serve para a venda que passou sem o cliente identificado e para o cartão de papel com mais carimbos que o digital. O servidor recusa deixar o cartão abaixo de zero; ajuste que cruza o prêmio o libera, e o que completa o cartão abre o novo com o extra mais o que sobrou. O excedente entra no cartão novo como outro ajuste, com o mesmo motivo. Tirar carimbo **não** cancela prêmio já liberado. O extrato mostra cada linha pelo que ela fez ("6º a 8º (ajuste)", "Tirou 1 (ajuste, fica com 4)", com o motivo), na tela e no papel (`describeLoyaltyStamp`, do `@workspace/core`). Venda lançada no cliente errado se corrige reeditando a venda — o diálogo diz isso acima do ajuste. Gravar atualiza o extrato, a coluna Cartão e o painel da fidelidade. Fechar o diálogo limpa o ajuste digitado: o próximo cliente não o herda.

### 4. Ações

- A remoção física/lógica do cliente deve ser confirmada pelo usuário.
