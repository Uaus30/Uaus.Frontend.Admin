import { PRODUCT_LABEL_TYPE, enumCode, type EnumValue } from "@workspace/api-client-react";
import { parseAmount } from "@workspace/core";

/** Código numérico do tipo de etiqueta (enum ProductLabelType do backend). */
export type LabelTypeCode =
  | typeof PRODUCT_LABEL_TYPE.Normal
  | typeof PRODUCT_LABEL_TYPE.Promotion
  | typeof PRODUCT_LABEL_TYPE.Clearance;

/** Aparência e nome de um tipo de etiqueta, compartilhados por preview e impressão. */
export interface LabelTypeInfo {
  code: LabelTypeCode;
  /** Nome exibido nos selects e badges. */
  name: string;
  /** Cor de fundo da etiqueta, no modelo dos cartazes de oferta. */
  background: string;
  /** Cor do texto — preto em todos os tipos, como no modelo de referência. */
  foreground: string;
}

/** Os três tipos imprimíveis, na ordem dos selects. */
export const LABEL_TYPE_INFOS: LabelTypeInfo[] = [
  { code: PRODUCT_LABEL_TYPE.Normal, name: "Normal", background: "#ffffff", foreground: "#000000" },
  { code: PRODUCT_LABEL_TYPE.Promotion, name: "Promoção", background: "#ffe600", foreground: "#000000" },
  {
    code: PRODUCT_LABEL_TYPE.Clearance,
    name: "Queima de Estoque",
    background: "#ee3524",
    foreground: "#000000",
  },
];

/** Metadados do tipo; cai para Normal (branca) quando o código é desconhecido. */
export function getLabelTypeInfo(code: number): LabelTypeInfo {
  return LABEL_TYPE_INFOS.find((info) => info.code === code) ?? LABEL_TYPE_INFOS[0];
}

/**
 * Normaliza o tipo vindo da API (nome "Promotion" ou número) para o código.
 * Valores desconhecidos caem para Normal, que imprime a etiqueta branca.
 */
export function labelTypeFromEnum(value: EnumValue): LabelTypeCode {
  const code = enumCode(value, PRODUCT_LABEL_TYPE);
  return code === PRODUCT_LABEL_TYPE.Promotion || code === PRODUCT_LABEL_TYPE.Clearance
    ? code
    : PRODUCT_LABEL_TYPE.Normal;
}

/**
 * Item em edição na aba de geração. Preço e quantidade ficam como **texto**
 * enquanto o usuário digita (aceita vírgula, campo vazio no meio da edição);
 * os números saem de `parsePriceInput`/`parseQuantityInput` na hora de usar.
 */
export interface LabelDraftItem {
  productId: number;
  /** Nome que vai para o papel. Nasce do cadastro e é editável na lista. */
  productName: string;
  /** Nome como veio da busca, para saber se o operador renomeou a etiqueta. */
  catalogName: string;
  barcode: string | null;
  /** Preço digitado (ex.: "12,50"). Na promoção, o valor da oferta. */
  priceInput: string;
  /**
   * Preço de venda do cadastro quando o item entrou na tela. É a referência
   * para saber se o operador editou o preço: o rascunho só guarda o editado, e
   * o resto segue o cadastro até a impressão.
   */
  catalogPrice: number;
  labelType: LabelTypeCode;
  /** Cópias digitadas (ex.: "3"). */
  quantityInput: string;
  /**
   * Grupo do produto — a promoção é dele. Ausente em item de um rascunho lido de
   * uma API anterior a 05/10/2026: aí o item fica no preço de tabela.
   */
  productGroupId?: number | null;
  /**
   * A promoção que vale AGORA para o produto, derivada a cada leitura da lista
   * de promoções (ver `promotion.ts`). Nunca vai para o rascunho.
   */
  promotion?: LabelPromotion | null;
}

/**
 * O que a promoção põe na etiqueta (05/10/2026): o preço promocional, o "De"
 * riscado acima dele e o selo abaixo.
 */
export interface LabelPromotion {
  /** Preço promocional da unidade. Nulo no combo, que sai pelo preço de tabela. */
  price: number | null;
  /** O "De R$ X": o preço de tabela. Nulo no combo e na isca sem desconto. */
  referencePrice: number | null;
  /** O selo: o tipo ("Relâmpago", "Dia a Dia") ou o resumo do combo ("3 por R$ 20,00"). */
  seal: string;
}

/** Uma etiqueta pronta para preview/impressão; `quantity` repete a célula na folha. */
export interface PrintableLabel {
  productName: string;
  barcode: string | null;
  price: number;
  labelType: LabelTypeCode;
  quantity: number;
  /** O "De R$ X" riscado acima do preço. Ausente sem promoção. */
  referencePrice?: number | null;
  /** O selo abaixo do preço. Ausente sem promoção. */
  promotionSeal?: string | null;
}

/**
 * Converte o preço digitado em número; inválido vira 0. "12,50", "12.50",
 * "1.500" (mil e quinhentos) e "1.234,56" são lidos como no resto do sistema.
 */
export function parsePriceInput(value: string): number {
  // O `parseAmount` leria "12abc" como 12: o que não é valor é recusado antes.
  if (!/^[\d.]*(,\d*)?$/.test(value.trim())) return 0;

  const parsed = parseAmount(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** Converte a quantidade digitada em inteiro; inválida vira 0 (barrada na validação). */
export function parseQuantityInput(value: string): number {
  const parsed = Number.parseInt(value.trim(), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Formata um preço numérico para o campo de edição ("12,50"). */
export function formatPriceInput(value: number): string {
  return value.toFixed(2).replace(".", ",");
}

/** Tamanho máximo do nome impresso, espelhando a coluna congelada no backend. */
export const LABEL_NAME_MAX_LENGTH = 150;

/**
 * Nome que sai no papel: o digitado, ou o do cadastro quando o campo fica
 * vazio. O vazio cai para o cadastro porque é o que o backend congela quando o
 * pedido não traz nome — sem isso a prévia mostraria etiqueta sem nome e a
 * impressa sairia com o nome do produto.
 */
export function printedNameOf(item: LabelDraftItem): string {
  return item.productName.trim() || item.catalogName;
}

/**
 * Nome a enviar na geração do lote: **só** quando o operador renomeou a
 * etiqueta. Mandar sempre o texto da tela congelaria o nome que veio da busca
 * do balcão, e para variação o backend monta um nome composto que a busca não
 * devolve — o silêncio aqui é o que preserva esse nome.
 */
export function customNameForPayload(item: LabelDraftItem): string | null {
  const typed = item.productName.trim();
  return !typed || typed === item.catalogName.trim() ? null : typed;
}

/**
 * Materializa um item do rascunho na etiqueta de preview/impressão.
 *
 * A promoção só vai para o papel na etiqueta de oferta (Promoção ou Queima de
 * Estoque): a Normal é o caminho para imprimir o preço de tabela com a promoção
 * no ar. O "De" só sai acima de um preço MENOR que ele — o preço digitado à mão
 * pode ter passado do de tabela, e aí o "De" anunciaria um desconto que sobe o
 * preço (o backend também recusa).
 */
export function draftToPrintable(item: LabelDraftItem): PrintableLabel {
  const price = parsePriceInput(item.priceInput);
  const promocao = item.labelType !== PRODUCT_LABEL_TYPE.Normal ? item.promotion : null;
  const de = promocao?.referencePrice;

  return {
    productName: printedNameOf(item),
    barcode: item.barcode,
    price,
    labelType: item.labelType,
    quantity: Math.max(1, parseQuantityInput(item.quantityInput)),
    referencePrice: de != null && price > 0 && price < de ? de : null,
    promotionSeal: promocao?.seal ?? null,
  };
}
