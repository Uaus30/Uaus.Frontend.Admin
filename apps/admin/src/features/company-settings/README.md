# Módulo de Configurações da Empresa (`features/company-settings`)

Opções de operação e identidade da loja (`company_settings` no backend, uma linha única). Valem para todos os terminais.

---

## 📂 Estrutura de Arquivos

- `components/CompanySettingsForm.tsx`: Formulário com a seção "Identidade da loja" (nome, endereço, telefone, CNPJ e mensagem de rodapé dos cupons), os toggles de operação, a seção "Site (vitrine pública)" e o botão de salvar. Cada opção explica a consequência prática, porque o efeito acontece no PDV ou no site e não nesta tela.
- `hooks/useCompanySettings.ts`: Leitura (`useGetCompanySettings`), estado do formulário (toggle + identidade + opções do site) e a mutation de gravação.

---

## ⚙️ Regras de Negócio Importantes

### 1. Identidade da loja nos cupons

- Os seis campos (`storeName`, `addressLine`, `cityState`, `phone`, `document`, `receiptFooterMessage`) saem impressos no cabeçalho e no rodapé de todo cupom — do PDV e da reimpressão do painel.
- **Campo em branco cai no valor padrão embutido** (`resolveStoreInfo`, no pacote `@workspace/receipt`): um cadastro pela metade não imprime cupom com buraco. Os placeholders do formulário mostram exatamente esses padrões.
- **`cityState` é a exceção, e é deliberada.** Ele imprime a linha de cidade/UF logo abaixo do endereço e **não tem padrão embutido**: os outros cinco substituíram valores que já viviam hardcoded no pacote de cupom, e o fallback existe para o cupom não mudar no deploy. Cidade/UF nunca esteve lá — não há impressão anterior a preservar, e chutar uma cidade imprimiria a loja errada. Em branco, a linha simplesmente não sai. O aviso está no `hint` do campo, porque a descrição do card promete o contrário para os demais.
- O valor sai **como foi digitado**: "TAPIRA-PR", "TAPIRA/PR" ou "Tapira - Paraná". O separador é escolha de quem cadastra, pela mesma razão do rótulo do telefone — template que monta separador acaba discordando do que a loja quer.
- `document` é o **CNPJ cru, sem rótulo** — o cupom imprime o prefixo "CNPJ: " sozinho. O telefone, ao contrário, sai exatamente como digitado (rótulo incluso, se desejado).
- O PUT envia o **objeto completo** (linha única, não patch por campo), com os textos já `trim`ados.

### 2. Controlar caixa (`usesCashRegister`)

- Ligado, o PDV exige abertura de caixa para vender e vincula as operações ao turno.
- Desligado, o PDV vende sem abertura de caixa e vendas e baixas ficam **sem sessão vinculada** — deixam de aparecer no fechamento de turno.

### 3. Padrão quando não há leitura

- O formulário assume controle de caixa **desligado** enquanto a resposta não chega, espelhando o backend e o script de schema: sem a linha em `company_settings`, `CompanySettingsService` devolve o padrão em vez de falhar. Um banco com schema atrasado deve deixar o PDV vender do jeito de sempre. (Até 05/09/2026 o formulário nascia LIGADO e o interruptor piscava ao carregar.)
- Um backend anterior aos campos de identidade responde sem eles; o formulário os trata como vazios e o cupom continua saindo com os padrões embutidos. O mesmo vale para as opções do site: ausentes, valem 0 e 20.

### 4. Opções do site (05/09/2026)

- **`siteLowStockThreshold`** — abaixo de quantas unidades (saldo SOMADO das variações do grupo) o card do site ganha a tag "Últimas unidades", sem número. Só vale **acima de 3**: de 1 a 3 o site diz a quantidade sempre ("Apenas 3 disponíveis", "Último disponível"), e com zero unidades mostra "Sem estoque" (decisão do dono, 19/12/2026). Zero, o padrão, deixa só o aviso de até 3. Quem resolve é o backend (`stockBadge` e `availableQuantity` nos DTOs de `Storefront`), e a quantidade acima de 3 nunca sai da API. A reserva por WhatsApp não mexe em estoque; só a venda do PDV mexe.
- **`siteNewProductsCount`** — quantos produtos a seção "Novidades" da home mostra (1 a 100; padrão 20). O front tinha 8 fixo.
- A faixa é conferida no `handleSubmit` antes da ida à rede, porque a recusa do backend chegaria como toast genérico.

### 4.1. Estoque: mínimo padrão e nota de corte da reposição (04/10/2026)

- O cartão Estoque (`StockSettingsCard`, âncora `#estoque`) tem o **mínimo
  padrão** e a **nota de corte da reposição** (`restockScoreCutoff`, 0 a 100, 50
  de fábrica). Quem chega ao mínimo com a nota de reposição abaixo do corte sai
  do controle de estoque pela rotina diária do backend; zero desliga a rotina.
- O texto do cartão é longo de propósito (pedido do dono: "explicação clara"):
  o efeito acontece longe daqui, no relatório de estoque baixo e na listagem.
- Ausente num backend anterior, vale 50; omitido na gravação, o servidor
  mantém o gravado (o PDV salva sem conhecer o campo).
- **Compra pequena de atacado e varejo** (`smallPurchaseMaxQuantity`, 0 a 100,
  5 de fábrica, 14/10/2026): a entrada de compra de fornecedor Atacado ou Varejo
  com até N unidades de um produto desliga o controle de estoque dele com o
  motivo "Planejar viagem" — ele sai do relatório de estoque baixo e aparece na
  Lista de Compras quando tiver boa saída. Uma entrada acima do limite, ou de
  outro tipo de fornecedor, religa. Zero desliga a regra. Mesmo padrão da nota
  de corte: constante de fábrica em `lib/stock-control.ts`
  (`STANDARD_SMALL_PURCHASE_MAX_QUANTITY`), sincronia durante o render, faixa
  conferida no `handleSubmit`, ausente/nulo na gravação mantém o gravado.

### 5. Sincronia com o servidor

- Os `useEffect` de sincronia dependem dos **valores** vindos da query, não do objeto: um refetch que traz o mesmo estado não pode apagar o que o usuário ainda não salvou.
- Ao salvar, `COMPANY_SETTINGS_QUERY_KEY` é invalidada — é o que faz a mudança chegar ao PDV e à reimpressão de `features/sales` sem recarregar a aplicação.
