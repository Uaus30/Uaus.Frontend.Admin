import {
  COUPON_DISCOUNT_TYPE,
  type CouponDiscountTypeCode,
  type CreateCustomerPayload,
  type SaleDto,
} from "@workspace/api-client-react";
import {
  computeDiscount,
  computeSaleTotals,
  round2,
  type SaleItemForTotals,
  type SaleTotals,
  type StoreCreditInput,
} from "@workspace/core";

/**
 * O carrinho do PDV como MODELO: os tipos da venda em andamento e a conta do
 * total, sem nenhum estado de tela.
 *
 * Está separado de `use-pdv-store.ts` porque o store é a máquina de estado
 * (status, vendas em espera, tema, fonte, chave de idempotência) e isto aqui é
 * função pura, testável e reaproveitável sem montar o zustand — `build-sale-payload`
 * e `build-sale-receipt` já chamavam `computeCartTotals` sem precisar do store.
 *
 * O store reexporta tudo daqui, então quem importa de `@/stores/use-pdv-store`
 * continua funcionando: a divisão é interna, não é uma segunda porta de entrada.
 */

/** Uma linha do carrinho de venda em andamento. */
export interface PdvItem {
  /** Identificador local da linha do carrinho. */
  id: string;
  productId: number;
  /**
   * Grupo do produto — é o que a PROMOÇÃO promove.
   *
   * Opcional porque as vendas pausadas no `localStorage` de antes desta feature
   * voltam sem o campo; sem ele a linha simplesmente não recebe promoção.
   */
  productGroupId?: number;
  name: string;
  barcode?: string;
  /** Preço de tabela do produto. */
  price: number;
  quantity: number;
  /** Desconto em R$ por unidade. */
  discount: number;
  /**
   * Acréscimo em R$ por unidade — o serviço cobrado junto do produto, como
   * gravar músicas no pendrive.
   *
   * Unitário como o desconto, e pelo mesmo motivo: dois pendrives gravados
   * custam R$ 5,00 a mais CADA. É somado ao preço de tabela na hora de calcular
   * o total (ver {@link toTotalsItems}), e vai ao servidor em coluna própria
   * para o acréscimo não desaparecer dentro do preço praticado.
   *
   * Opcional na leitura: as vendas pausadas no `localStorage` antes desta
   * feature voltam sem o campo.
   */
  surcharge?: number;
  /**
   * Justificativa do acréscimo, escrita pelo operador ("Gravação de músicas").
   * Sai impressa no cupom. Vazia quando não há acréscimo.
   */
  surchargeReason?: string;
  /**
   * Promoção aplicada nesta linha, ou nula.
   *
   * DERIVADA, nunca digitada: `applyPromotionsToCart` a recalcula a cada mudança
   * do carrinho, pelo mesmo motivo do cupom — bipar mais uma unidade muda a
   * alocação do limite, e um valor congelado deixaria a tela mostrando um número
   * e o payload levando outro.
   */
  promotionId?: number | null;
  /**
   * Parcela de {@link discount} que veio da promoção, em R$ por unidade.
   *
   * **Não somar a `discount`** — ela já está dentro. É por ela que o desconto
   * manual do operador se distingue do desconto do cartaz.
   */
  promotionDiscount?: number;
  /** Estoque disponível no momento em que o item entrou no carrinho. */
  availableStock: number;
  /**
   * Na REEDIÇÃO de venda, as unidades que a venda original levou nesta linha. O
   * estoque do servidor já não as contém e a reedição as devolve antes de
   * regravar: o disponível é o saldo mais elas. Ausente na venda nova e na linha
   * acrescentada durante a reedição.
   */
  editReservedQuantity?: number;
  /**
   * Caminho da imagem principal do produto, como a busca devolve, ou nulo.
   *
   * Vem junto do resultado da busca, sem requisição nova — é o mesmo dado que a
   * lista de produtos já usa na miniatura dela. Fica no item porque o carrinho
   * também é conferido no balcão: reconhecer a foto é mais rápido que ler o
   * nome, e a venda pausada volta do `localStorage` sem consultar nada.
   */
  imageUrl?: string | null;
}

/**
 * Consumidor da venda. É um de três:
 *
 * - um cliente cadastrado (`customerId`), achado pela busca ou cadastrado agora;
 * - um cliente cadastrado no caixa SEM internet (`newCustomer`), que ainda não
 *   tem ID: o servidor o resolve quando a venda sobe (01/10/2026);
 * - o CPF/CNPJ que o operador digitou no balcão, sem cadastro.
 */
export interface PdvConsumer {
  customerId: number | null;
  /**
   * Nome do cliente, só para o operador conferir quem escolheu. Fica vazio na
   * venda de balcão — o PDV não coleta nome — e não é impresso no cupom, que
   * identifica o consumidor pelo documento.
   */
  name: string;
  /** CPF/CNPJ do consumidor: do cadastro escolhido, ou digitado no balcão. */
  document: string;
  /**
   * Telefone do cliente (DDD + número, só dígitos), para conferir no balcão.
   * Opcional porque a venda em espera gravada antes de 01/10/2026 volta sem ele.
   */
  phone?: string;
  /**
   * O cadastro feito sem internet, que vai junto com a venda. Nulo (ou ausente,
   * na venda em espera antiga) em todo outro caso.
   */
  newCustomer?: CreateCustomerPayload | null;
  /**
   * Resposta a "É sua primeira compra aqui?" (06/12/2026): `true`, `false`, ou
   * nula/ausente enquanto ninguém respondeu. Mora no consumidor para ir junto com
   * a venda pausada e com a restaurada do recarregamento; trocar de cliente na
   * mesma venda a mantém (`setConsumer`), porque quem está no balcão é o mesmo.
   */
  firstPurchase?: boolean | null;
  /**
   * O cliente foi cadastrado agora, nesta venda, com internet. Ele já tem ID, mas
   * o caixa pergunta do mesmo jeito: cadastro novo não quer dizer cliente novo —
   * quem compra aqui há anos sem cadastro não tem venda no nome dele.
   */
  registeredNow?: boolean;
}

/** Consumidor vazio: venda para consumidor não identificado. */
export const EMPTY_CONSUMER: PdvConsumer = {
  customerId: null,
  name: "",
  document: "",
  phone: "",
  newCustomer: null,
};

/**
 * O consumidor de uma venda já gravada, para a reedição.
 *
 * A reedição regrava a venda inteira, cliente incluído: sem isto ela levaria o
 * cliente que estivesse no carrinho (o botão Cliente funciona com o carrinho
 * vazio desde 01/10/2026) e a compra iria para a pessoa errada — ou, sem
 * ninguém no carrinho, a venda do João perderia o João.
 */
export function consumerFromSale(
  sale: Pick<SaleDto, "customerId" | "customerName" | "customerDocument">,
): PdvConsumer {
  if (sale.customerId == null) return { ...EMPTY_CONSUMER, document: sale.customerDocument ?? "" };
  return {
    customerId: sale.customerId,
    name: sale.customerName ?? "",
    document: sale.customerDocument ?? "",
    phone: "",
    newCustomer: null,
  };
}

/**
 * O caixa pergunta "É sua primeira compra aqui?" (06/12/2026): na venda sem
 * cliente (com ou sem CPF na nota), na do cliente cadastrado agora e na do
 * cadastrado sem internet. Não pergunta ao cliente de cadastro antigo — o
 * servidor responde pelo histórico dele — nem na reedição, que não é compra nova.
 */
export function asksFirstPurchase(consumer: PdvConsumer, editing: boolean): boolean {
  if (editing) return false;
  return consumer.customerId === null || consumer.registeredNow === true;
}

/** A venda tem cliente do programa: cadastrado, ou cadastrado agora sem internet. */
export function hasIdentifiedCustomer(consumer: PdvConsumer): boolean {
  return consumer.customerId !== null || Boolean(consumer.newCustomer);
}

/** Uma resposta do questionário do cupom: a pergunta e a alternativa escolhida. */
export interface CouponAnswer {
  questionId: number;
  optionId: number;
}

/**
 * Cupom aplicado na venda em andamento — a **definição**, nunca o valor em reais.
 *
 * O que está guardado aqui é o que estava impresso no panfleto: código, tipo e
 * valor do desconto. O abatimento é DERIVADO do carrinho a cada leitura, por
 * {@link couponDiscountFor}.
 *
 * **Congelar o valor em reais é o erro que este desenho existe para impedir.**
 * Um cupom de 10% aplicado num carrinho de R$ 100 abate R$ 10; se o operador
 * bipar mais um produto de R$ 50 depois disso, o abatimento tem que virar R$ 15.
 * Com o valor congelado, o desconto fica parado nos R$ 10, a tela mostra um
 * número, o payload leva outro e o servidor recusa a venda por total divergente
 * — com o cliente esperando no balcão.
 *
 * As `answers` são a exceção que confirma a regra: elas não são cálculo, são o
 * que o cliente respondeu, e não mudam quando o carrinho muda.
 */
export interface AppliedCoupon {
  couponId: number;
  /** Código como o operador leu do panfleto, já em maiúsculas. */
  code: string;
  /** Descrição impressa no comprovante ao lado do código. */
  description: string | null;
  /** Código do enum `CouponDiscountType`: 1 = percentual, 2 = valor fixo. */
  discountType: CouponDiscountTypeCode;
  /** Percentual (1 a 100) ou reais, conforme {@link discountType}. */
  discountValue: number;
  /**
   * Compra mínima para o cupom valer, em reais. Ausente ou `null` = sem mínimo.
   *
   * Opcional na leitura porque as vendas pausadas no `localStorage` antes desta
   * feature voltam sem o campo — e aí o cupom vale como valia quando foi aplicado.
   */
  minimumPurchaseAmount?: number | null;
  /** Respostas do questionário da campanha. Vazio é o caso normal. */
  answers: CouponAnswer[];
  /**
   * O prêmio do cartão fidelidade que este cupom representa (01/10/2026). Com
   * ele, a venda manda o canal "cartão" e o servidor confere o prêmio do
   * cliente, e não a vigência do cupom. Ausente no cupom digitado pelo código.
   */
  loyaltyRewardId?: number | null;
}

/** O cupom aplicado é o prêmio do cartão fidelidade (e não um código digitado). */
export function isLoyaltyCoupon(coupon: AppliedCoupon | null | undefined): boolean {
  return Boolean(coupon?.loyaltyRewardId);
}

/** Uma venda pausada, à espera de ser retomada. */
export interface HeldSale {
  /** Identificador local; a venda em espera ainda não existe na API. */
  id: string;
  /** Momento em que a venda foi pausada, em ISO. */
  heldAt: string;
  items: PdvItem[];
  globalDiscount: number;
  consumer: PdvConsumer;
  /**
   * Cupom que estava aplicado quando a venda foi pausada.
   *
   * Opcional na leitura porque as vendas em espera vivem no `localStorage` e
   * sobrevivem ao deploy desta feature: as que já estavam lá voltam sem o campo,
   * e é por isso que quem retoma lê com `?? null`.
   */
  coupon?: AppliedCoupon | null;
  /** Vales-troca aplicados. Opcional: a venda pausada antes de 22/12/2026 volta sem o campo. */
  storeCredits?: StoreCreditInput[];
  /**
   * Promoções cujo limite por venda o operador tinha liberado.
   *
   * Opcional na leitura pelo mesmo motivo do cupom: as vendas pausadas antes
   * desta feature voltam sem o campo, e aí a retomada simplesmente não tem
   * liberação nenhuma — que é o estado correto delas.
   */
  releasedPromotions?: number[];
  /** Total no momento da pausa, para a lista não precisar recalcular. */
  total: number;
}

/**
 * Preço de tabela da LINHA: o do produto mais o acréscimo cobrado nela.
 *
 * O acréscimo entra aqui, e não como um quarto termo em `computeSaleTotals`,
 * porque para esta venda ele É preço — o pendrive gravado custa R$ 30,00, e é
 * sobre R$ 30,00 que incidem o desconto da linha, o desconto global e o cupom.
 * Somá-lo por fora, depois dos abatimentos, daria um cupom de 10% calculado
 * sobre uma base menor que a cobrada, e o comprovante do cliente discordaria da
 * conta do servidor.
 *
 * O que a coluna `surcharge` guarda no banco continua sendo só auditoria: ela
 * não muda nenhum total, apenas registra quanto daquele preço foi serviço.
 */
export const itemListPrice = (item: PdvItem): number => round2(item.price + (item.surcharge ?? 0));

/**
 * Traduz o carrinho para o formato que `computeSaleTotals` espera.
 *
 * A conta em si mora no `@workspace/core` para o total exibido aqui ser
 * exatamente o mesmo que vai no payload da venda e no cupom impresso.
 */
export const toTotalsItems = (items: PdvItem[]): SaleItemForTotals[] =>
  items.map((item) => ({
    unitPrice: itemListPrice(item),
    quantity: item.quantity,
    unitDiscount: item.discount,
  }));

/**
 * Converte a definição do cupom no abatimento em reais sobre a base informada.
 *
 * **A base é o que RESTA depois do desconto global**, não o subtotal cru: a
 * ordem de aplicação é item → global → cupom (ver `computeSaleTotals` do
 * `@workspace/core`). Um cupom de 10% numa venda de R$ 50 com R$ 5 de desconto
 * manual abate R$ 4,50, não R$ 5,00 — e é o número menor que o servidor audita e
 * que sai impresso no comprovante.
 *
 * Cupom de valor fixo maior que a base **zera a venda** em vez de ser recusado:
 * é a decisão do plano ("venda pode ser zerada, nunca negativa"), e recusar o
 * cupom de R$ 20 numa compra de R$ 15 devolveria o cliente ao balcão com o
 * panfleto na mão sem nenhum motivo defensável.
 *
 * @param coupon Cupom aplicado, ou `null` numa venda sem cupom.
 * @param base O que resta a pagar depois do desconto global.
 * @returns Reais a abater. Zero quando não há cupom ou quando a definição é
 *   ilegível (valor negativo, `NaN`) — virar acréscimo silencioso seria pior.
 */
export function couponDiscountFor(coupon: AppliedCoupon | null, base: number): number {
  if (!coupon || couponShortfall(coupon, base) > 0) return 0;

  const result = computeDiscount({
    base,
    value: coupon.discountValue,
    type: coupon.discountType === COUPON_DISCOUNT_TYPE.Percentage ? "percent" : "value",
  });

  if ("error" in result) return result.error === "excede-base" ? round2(Math.max(0, base)) : 0;

  return result.amount;
}

/**
 * Quanto falta para a compra chegar ao mínimo do cupom. Zero quando chegou ou
 * quando o cupom não tem mínimo.
 *
 * **Abaixo do mínimo o cupom fica SUSPENSO, e não é retirado.** O operador pode
 * aplicar o cupom com o carrinho pela metade e bipar o resto depois; tirá-lo da
 * venda o obrigaria a digitar o código de novo. Suspenso, ele abate zero, a tela
 * mostra quanto falta e ele não vai no payload (ver `buildSalePayload`): o
 * servidor recusaria a venda inteira por um cupom que o cliente não alcançou.
 *
 * @param coupon Cupom aplicado.
 * @param base O que resta a pagar depois do desconto global — a mesma base do
 *   abatimento e a que o servidor confere.
 */
export function couponShortfall(coupon: AppliedCoupon, base: number): number {
  const minimum = coupon.minimumPurchaseAmount;
  if (minimum == null || minimum <= 0) return 0;
  return round2(Math.max(0, minimum - base));
}

/**
 * Totais da venda com o cupom **derivado do carrinho corrente**.
 *
 * É a única conta de total do PDV, e é ela que o carrinho exibe, o payload envia
 * e o comprovante imprime — o mesmo motivo que levou `computeSaleTotals` para o
 * `@workspace/core`: enquanto cada consumidor fazia a sua, o total da tela não
 * batia com o total gravado.
 *
 * O cupom entra em duas passadas de propósito. A primeira, sem cupom, existe só
 * para descobrir a base (`total` sem cupom **é** o subtotal menos o desconto
 * global); a segunda aplica o abatimento e deixa o próprio `computeSaleTotals`
 * limitá-lo ao que resta a pagar. Assim o número que sai daqui já é o número
 * final, e não uma intenção que alguém adiante ainda vai clampar de outro jeito.
 *
 * @param items Carrinho, com preço de tabela e desconto por unidade.
 * @param globalDiscount Desconto concedido sobre o total da venda.
 * @param coupon Cupom aplicado, ou `null`.
 */
export function computeCartTotals(
  items: PdvItem[],
  globalDiscount: number,
  coupon: AppliedCoupon | null,
): SaleTotals {
  const totalsItems = toTotalsItems(items);
  const withoutCoupon = computeSaleTotals({ items: totalsItems, globalDiscount });

  return computeSaleTotals({
    items: totalsItems,
    globalDiscount,
    couponDiscount: couponDiscountFor(coupon, withoutCoupon.total),
  });
}
