import { escapeHtml } from "@workspace/core";
import { CUT_LINE, PRINT_TAB_SCRIPT, splitBannerPrice } from "@/lib/promotion-banner-sheet";

/**
 * A folha A4 da etiqueta Uaus+ (pedido do dono, 04/12/2026): a etiqueta pequena
 * que vai FIXADA no produto da parede Uaus+, para o preço ser lido de longe e o
 * produto ser reconhecido como Uaus+ entre os demais. O desenho é o do esboço do
 * dono: faixa preta com "Uaus" em branco e o "+" em verde, corpo amarelo com o
 * nome do produto numa linha e, embaixo, o preço em Arial Black — "39," grande e
 * os centavos menores, sem "R$".
 *
 * **4 × 3 cm, 36 por folha.** O dono pediu "próximo de 4cm por 3cm", "10 por
 * página ou até mais": 4 colunas × 9 linhas é o que cabe nos 194 × 280mm úteis
 * da A4 com 8mm de margem. O resto da folha é o do banner (`promotion-banner-sheet`):
 * etiquetas coladas dividindo UMA linha de corte laranja, a grade a partir do
 * canto superior esquerdo (a sobra fica inteira, embaixo) e a aba nova com o
 * botão "Imprimir de novo". Duplicata consciente do CSS da folha: as medidas e o
 * desenho da peça mudam por razões diferentes das do banner.
 */

/** A etiqueta em mm; 4 colunas × 9 linhas = 160 × 270mm, dentro dos 194 × 280mm úteis. */
export const UAUS_PLUS_LABEL_WIDTH_MM = 40;
export const UAUS_PLUS_LABEL_HEIGHT_MM = 30;
export const UAUS_PLUS_COLUMNS = 4;
export const UAUS_PLUS_ROWS = 9;
export const UAUS_PLUS_LABELS_PER_PAGE = UAUS_PLUS_COLUMNS * UAUS_PLUS_ROWS;

/**
 * Altura da faixa preta: a mesma proporção do esboço (~37% da etiqueta). Fixa,
 * e não a do texto, pelo mesmo motivo do banner: título reescrito encolhe, a
 * faixa não — etiquetas com faixas de alturas diferentes pareceriam de lojas
 * diferentes.
 */
export const UAUS_PLUS_HEAD_HEIGHT_MM = 11;

/** As cores do esboço. A Uaus+ se reconhece pelo preto com o "+" verde. */
export const UAUS_PLUS_COLORS = {
  head: "#111111",
  headText: "#ffffff",
  plus: "#00e000",
  body: "#fff100",
  price: "#000000",
} as const;

/** Os centavos saem a 55% do corpo do preço, como no esboço ("39," grande, "90" menor). */
export const UAUS_PLUS_CENTS_RATIO = 0.55;

/**
 * Corpo do título da faixa, em pt. "Uaus+" sai a 24pt (~29mm dos 37mm úteis em
 * Arial Black). Título mais longo encolhe para caber numa linha: a conta usa a
 * largura média de uma letra da Arial Black (~0,78 em na maiúscula) sobre os
 * 37mm, com teto de 24pt e piso de 8pt.
 */
export function uausPlusTitleFontSizePt(title: string): number {
  const length = Math.max(1, title.trim().length);
  return Math.max(8, Math.min(24, Math.floor(130 / length)));
}

/**
 * Corpo do preço (a parte grande, com a vírgula), em pt, pelos dígitos inteiros.
 *
 * - **Altura**: com o nome em cima (3mm de linha e 0,8mm de vão), sobram ~12,7mm
 *   dos 18,7mm do corpo amarelo para a tinta do preço — do alto do dígito ao pé
 *   da vírgula, 0,946 em na Arial Black. É o teto de 38pt: a 46pt, o "1," de um
 *   dígito passava da borda de baixo (medido em 04/12/2026).
 * - **Largura**: o dígito tem 0,667 em e a vírgula, 0,333 em. Com os centavos a
 *   55%, "39,90" a 38pt ocupa ~32mm dos 37mm úteis, e "129,90" a 30pt, ~32mm. A
 *   Uaus+ não tem teto de preço (29/11/2026): quatro e cinco dígitos ainda
 *   cabem, menores.
 */
export function uausPlusPriceFontSizePt(integer: string): number {
  const digits = integer.replace(/\D/g, "").length;
  if (digits <= 2) return 38;
  if (digits === 3) return 30;
  if (digits === 4) return 22;
  return 18;
}

/**
 * O nome do produto cabe em UMA linha acima do preço (segundo esboço do dono,
 * 04/12/2026): até 24 caracteres, o "NOME DO PRODUTO EDITÁVEL" do esboço. O
 * campo da tela não deixa digitar mais que isso, e o nome do cadastro mais longo
 * sai cortado com "…" (`uausPlusNameOf`).
 */
export const UAUS_PLUS_NAME_MAX_CHARS = 24;

/**
 * Corpo do nome, em pt: o maior que deixa o nome numa linha nos 37mm úteis. Na
 * Arial negrito a maiúscula média, com os espaços, tem ~0,64 em; a conta dá
 * ~36mm para qualquer comprimento, com teto de 7,5pt (nome curto não cresce mais
 * que isso, para o preço continuar sendo o que se lê) e piso de 6,5pt. Letra
 * larga (W, M) pode passar: a folha corta com "…" em vez de quebrar a linha.
 */
export function uausPlusNameFontSizePt(name: string): number {
  const length = Math.max(1, name.trim().length);
  return Math.max(6.5, Math.min(7.5, Math.floor((160 / length) * 2) / 2));
}

/** O preço em duas partes, com os corpos do papel: "39," e "90". */
export function uausPlusPriceParts(price: number): {
  integer: string;
  cents: string;
  sizePt: number;
  centsSizePt: number;
} {
  const { integer, cents } = splitBannerPrice(price);
  const sizePt = uausPlusPriceFontSizePt(integer);
  return { integer, cents, sizePt, centsSizePt: Math.round(sizePt * UAUS_PLUS_CENTS_RATIO * 10) / 10 };
}

/**
 * O título em HTML, com todo "+" em verde — é o que faz "Uaus+" ser a marca. Um
 * título reescrito sem "+" ("OFERTA") sai todo em branco.
 */
export function uausPlusTitleHtml(title: string): string {
  return escapeHtml(title).replace(/\+/g, '<span class="plus">+</span>');
}

/** Uma etiqueta da folha: o nome (já cortado), o preço e quantas vezes ele sai. */
export interface UausPlusLabelItem {
  name: string;
  price: number;
  copies: number;
}

const SHEET_STYLES = `
  @page { size: A4 portrait; margin: 8mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: "Arial Black", Arial, Helvetica, sans-serif;
    color: ${UAUS_PLUS_COLORS.price};
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .page {
    width: 194mm;
    height: 280mm;
    display: flex;
    align-items: flex-start;
    justify-content: flex-start;
    break-after: page;
    page-break-after: always;
  }
  .pages > .page:last-child { break-after: auto; page-break-after: auto; }
  .sheet {
    display: grid;
    grid-auto-rows: ${UAUS_PLUS_LABEL_HEIGHT_MM}mm;
    border-top: ${CUT_LINE};
    border-left: ${CUT_LINE};
  }
  .tag {
    width: ${UAUS_PLUS_LABEL_WIDTH_MM}mm;
    height: ${UAUS_PLUS_LABEL_HEIGHT_MM}mm;
    border-right: ${CUT_LINE};
    border-bottom: ${CUT_LINE};
    display: flex;
    flex-direction: column;
    overflow: hidden;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .tag-head {
    flex: 0 0 ${UAUS_PLUS_HEAD_HEIGHT_MM}mm;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 1.5mm;
    background: ${UAUS_PLUS_COLORS.head};
    color: ${UAUS_PLUS_COLORS.headText};
    font-weight: 900;
    line-height: 1;
    letter-spacing: -0.01em;
    white-space: nowrap;
    overflow: hidden;
  }
  /* O título vai inteiro num span: solto na faixa (flex), o texto depois do "+"
     vira item flex próprio e perde o espaço do começo — "Uaus+ Casa" saía "Uaus+Casa". */
  .tag-head .plus { color: ${UAUS_PLUS_COLORS.plus}; }
  .tag-body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.8mm;
    padding: 0 1.5mm;
    background: ${UAUS_PLUS_COLORS.body};
  }
  /* Uma linha só: o que passar dos 37mm é cortado com "…", nunca quebra. */
  .tag-name {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: Arial, Helvetica, sans-serif;
    font-weight: 700;
    line-height: 1.15;
  }
  /* "39," e "90" na mesma linha de base. A caixa tem a altura da tinta (0,95 em,
     do alto do dígito ao pé da vírgula), e a tinta, 0,13 em abaixo do meio dela na
     Arial Black, sobe esse tanto: senão a vírgula encosta na borda de baixo. */
  .tag-price {
    display: flex;
    align-items: baseline;
    font-weight: 900;
    line-height: 0.95;
    letter-spacing: -0.03em;
    white-space: nowrap;
    transform: translateY(-0.13em);
  }
  @media screen {
    body { background: #3a3a3a; padding: 8mm 0; }
    .page {
      box-sizing: content-box;
      padding: 8mm;
      margin: 0 auto 8mm;
      background: #fff;
      box-shadow: 0 2mm 8mm rgba(0, 0, 0, 0.45);
    }
    .reprint {
      position: fixed;
      top: 4mm;
      right: 4mm;
      padding: 3mm 5mm;
      border: 0;
      border-radius: 2mm;
      background: #f7931e;
      color: #000;
      font: 700 12pt Arial, Helvetica, sans-serif;
      cursor: pointer;
      box-shadow: 0 1mm 4mm rgba(0, 0, 0, 0.5);
    }
  }
  @media print { .reprint { display: none; } }
`;

function buildTagCell(item: UausPlusLabelItem, titleHtml: string, titleSizePt: number): string {
  const { integer, cents, sizePt, centsSizePt } = uausPlusPriceParts(item.price);
  const name = item.name.trim();
  return [
    `<div class="tag">`,
    `<div class="tag-head" style="font-size:${titleSizePt}pt;"><span class="tag-title">${titleHtml}</span></div>`,
    `<div class="tag-body">`,
    name
      ? `<div class="tag-name" style="font-size:${uausPlusNameFontSizePt(name)}pt;">${escapeHtml(name)}</div>`
      : "",
    `<div class="tag-price" style="font-size:${sizePt}pt;">`,
    `<span>${integer},</span>`,
    `<span style="font-size:${centsSizePt}pt;">${cents}</span>`,
    `</div></div>`,
    `</div>`,
  ].join("");
}

/**
 * Monta a folha A4 das etiquetas Uaus+. Cada item vira `copies` células
 * idênticas, na ordem da lista, em folhas de {@link UAUS_PLUS_LABELS_PER_PAGE}.
 *
 * A grade tem tantas colunas quantas as etiquetas da folha, até 4: com menos de
 * quatro, a linha de cima da grade passaria por cima das células vazias e
 * sobraria um traço sem etiqueta (o `.single` do banner, para quatro colunas).
 *
 * @param title O título da faixa, o mesmo em toda a folha. Já resolvido por
 *   `uausPlusTitleOf`; aqui um vazio sai vazio.
 */
export function buildUausPlusSheetHtml(items: UausPlusLabelItem[], title: string): string {
  const titleHtml = uausPlusTitleHtml(title);
  const titleSizePt = uausPlusTitleFontSizePt(title);
  const cells = items.flatMap((item) =>
    Array.from({ length: Math.max(1, item.copies) }, () => buildTagCell(item, titleHtml, titleSizePt)),
  );

  const pages: string[] = [];
  for (let start = 0; start < cells.length; start += UAUS_PLUS_LABELS_PER_PAGE) {
    const pageCells = cells.slice(start, start + UAUS_PLUS_LABELS_PER_PAGE);
    const columns = Math.min(UAUS_PLUS_COLUMNS, pageCells.length);
    pages.push(
      `<div class="page"><div class="sheet" style="grid-template-columns:repeat(${columns},${UAUS_PLUS_LABEL_WIDTH_MM}mm);">` +
        `${pageCells.join("")}</div></div>`,
    );
  }

  return [
    "<!DOCTYPE html>",
    '<html lang="pt-BR">',
    "<head>",
    '<meta charset="utf-8" />',
    "<title>Etiquetas Uaus+</title>",
    `<style>${SHEET_STYLES}</style>`,
    "</head>",
    "<body>",
    '<button type="button" class="reprint" id="reprint">Imprimir de novo</button>',
    `<div class="pages">${pages.join("")}</div>`,
    `<script>${PRINT_TAB_SCRIPT}</script>`,
    "</body>",
    "</html>",
  ].join("");
}
