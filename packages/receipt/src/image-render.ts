import { drawIcon } from "./image-icons";
import { buildReceiptImageModel, type ReceiptImageModel, type ReceiptImageRow } from "./image-model";
import { paintBackground, paintCard, paintDashedSeparator, roundRect } from "./image-surface";
import type { ReceiptData } from "./types";

/** Opções do desenho: o que vem do app, e não do comprovante. */
export interface ReceiptImageOptions {
  /** Logo colorida da loja (URL do próprio app). Sem ela, ou se falhar, sai só o nome. */
  logoUrl?: string;
  /** Família da fonte das telas, já carregada pela página ("Outfit"). */
  fontFamily?: string;
}

/** Largura da imagem: a do Full HD em pé, nítida no celular sem pesar no envio. */
export const RECEIPT_IMAGE_WIDTH = 1080;
const CARD_X = 60;
const CARD_W = RECEIPT_IMAGE_WIDTH - CARD_X * 2;
const PAD = 64;
const LEFT = CARD_X + PAD;
const RIGHT = CARD_X + CARD_W - PAD;
const CENTER = RECEIPT_IMAGE_WIDTH / 2;

const INK = "#1c1917";
const MUTED = "#78716c";
const GREEN = "#15803d";
const ORANGE = "#ea580c";
const BADGE = {
  success: { bg: "#dcfce7", fg: GREEN, icon: "circleCheck" as const },
  warning: { bg: "#fef3c7", fg: "#b45309", icon: "alert" as const },
  danger: { bg: "#fee2e2", fg: "#b91c1c", icon: "alert" as const },
};

type Op = (ctx: CanvasRenderingContext2D) => void;

/**
 * Desenha o comprovante como imagem PNG (06/12/2026), para o "Compartilhar".
 *
 * Letra grande de propósito — pedido do dono: o cliente lê no celular, sem
 * ampliar. Na largura de 1080 px, o item sai com 40 px e o total com 120 px,
 * algo como 13 e 40 pontos na tela de um celular comum.
 *
 * O desenho é em duas passadas: a primeira mede (o tamanho do texto decide
 * quantas linhas o nome do produto ocupa, e com isso a altura), a segunda pinta
 * numa tela já da altura certa. A conta vem pronta de `buildReceiptImageModel`.
 */
export async function renderReceiptImage(
  data: ReceiptData,
  options: ReceiptImageOptions = {},
): Promise<Blob> {
  const family = `${options.fontFamily ? `"${options.fontFamily}", ` : ""}system-ui, sans-serif`;
  await loadFonts(family);
  const logo = options.logoUrl ? await loadImage(options.logoUrl) : null;

  const model = buildReceiptImageModel(data);
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw new Error("Este navegador não desenha imagens.");
  const font = (weight: number, size: number) => `${weight} ${size}px ${family}`;
  const { ops, height } = layout(model, measure, font, logo);

  const canvas = document.createElement("canvas");
  canvas.width = RECEIPT_IMAGE_WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Este navegador não desenha imagens.");
  paintBackground(ctx, RECEIPT_IMAGE_WIDTH, height);
  paintCard(ctx, CARD_X, 60, CARD_W, height - 120);
  for (const op of ops) op(ctx);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("A imagem não saiu."))), "image/png"),
  );
}

function layout(
  model: ReceiptImageModel,
  measure: CanvasRenderingContext2D,
  font: (weight: number, size: number) => string,
  logo: HTMLImageElement | null,
): { ops: Op[]; height: number } {
  const ops: Op[] = [];
  let y = 60 + 56;

  const text = (value: string, x: number, top: number, f: string, color: string, align: CanvasTextAlign) =>
    ops.push((ctx) => {
      ctx.font = f;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.textBaseline = "top";
      ctx.fillText(value, x, top);
    });
  const width = (value: string, f: string) => {
    measure.font = f;
    return measure.measureText(value).width;
  };
  const wrap = (value: string, f: string, max: number) => wrapText(value, (s) => width(s, f), max);
  const separator = () => {
    const top = y + 20;
    ops.push((ctx) => paintDashedSeparator(ctx, CARD_X, CARD_W, top));
    y += 52;
  };
  const section = (icon: "bag" | "card" | "star", title: string) => {
    const top = y;
    ops.push((ctx) => drawIcon(ctx, icon, LEFT, top + 2, 36, ORANGE));
    text(title, LEFT + 52, top, font(700, 36), INK, "left");
    y += 60;
  };
  const row = (r: ReceiptImageRow, size: number, weight = 500) => {
    const color =
      r.tone === "discount" ? GREEN : r.tone === "surcharge" ? ORANGE : r.tone === "muted" ? MUTED : INK;
    const labelLines = wrap(
      r.label,
      font(weight, size),
      CARD_W - PAD * 2 - width(r.value, font(700, size)) - 24,
    );
    labelLines.forEach((line, index) =>
      text(line, LEFT, y + index * (size + 10), font(weight, size), color, "left"),
    );
    text(r.value, RIGHT, y, font(700, size), color, "right");
    y += labelLines.length * (size + 10) + 12;
  };

  // Cabeçalho: logo, nome da loja e o selo da situação.
  if (logo) {
    const top = y;
    ops.push((ctx) => ctx.drawImage(logo, CENTER - 56, top, 112, 112));
    y += 128;
  }
  text(model.storeName, CENTER, y, font(700, 40), INK, "center");
  y += 68;

  const badge = BADGE[model.badge.tone];
  const badgeFont = font(600, 32);
  const badgeW = width(model.badge.text, badgeFont) + 40 + 36 + 14;
  const badgeTop = y;
  ops.push((ctx) => {
    ctx.fillStyle = badge.bg;
    roundRect(ctx, CENTER - badgeW / 2, badgeTop, badgeW, 60, 30);
    ctx.fill();
    drawIcon(ctx, badge.icon, CENTER - badgeW / 2 + 20, badgeTop + 12, 36, badge.fg);
  });
  text(model.badge.text, CENTER - badgeW / 2 + 20 + 36 + 14, badgeTop + 13, badgeFont, badge.fg, "left");
  y += 96;

  // O total em destaque, a data numa pílula e o número da venda.
  text("Valor total", CENTER, y, font(500, 34), MUTED, "center");
  y += 50;
  text(model.total, CENTER, y, font(800, 120), INK, "center");
  y += 148;
  const dateFont = font(600, 34);
  const pillW = width(model.dateLabel, dateFont) + 40 + 36 + 14;
  const pillTop = y;
  ops.push((ctx) => {
    ctx.fillStyle = "#f5f5f4";
    roundRect(ctx, CENTER - pillW / 2, pillTop, pillW, 64, 32);
    ctx.fill();
    drawIcon(ctx, "calendar", CENTER - pillW / 2 + 20, pillTop + 14, 36, MUTED);
  });
  text(model.dateLabel, CENTER - pillW / 2 + 20 + 36 + 14, pillTop + 14, dateFont, INK, "left");
  y += 86;
  text(model.saleLabel, CENTER, y, font(500, 30), MUTED, "center");
  y += 52;

  separator();
  section("bag", model.items.length === 1 ? "1 item" : `${model.items.length} itens`);
  for (const item of model.items) {
    const nameFont = font(600, 40);
    const lines = wrap(item.name, nameFont, CARD_W - PAD * 2 - width(item.total, font(700, 40)) - 32).slice(
      0,
      3,
    );
    lines.forEach((line, index) => text(line, LEFT, y + index * 50, nameFont, INK, "left"));
    text(item.total, RIGHT, y, font(700, 40), INK, "right");
    y += lines.length * 50 + 4;
    text(item.detail, LEFT, y, font(500, 32), MUTED, "left");
    y += 46;
    for (const adjustment of item.adjustments) row(adjustment, 32);
    y += 18;
  }
  for (const total of model.totals) row(total, 36);

  if (model.payments.length > 0) {
    separator();
    section("card", "Pagamento");
    for (const payment of model.payments) row(payment, 36);
  }
  if (model.savings) {
    const top = y + 8;
    const savings = model.savings;
    ops.push((ctx) => {
      ctx.fillStyle = "#dcfce7";
      roundRect(ctx, LEFT, top, CARD_W - PAD * 2, 72, 20);
      ctx.fill();
      drawIcon(ctx, "tag", LEFT + 24, top + 18, 36, GREEN);
    });
    text(savings, LEFT + 76, top + 18, font(700, 34), GREEN, "left");
    y += 96;
  }

  if (model.loyalty) {
    separator();
    section("star", "Cartão fidelidade");
    const { stamps, stampsRequired } = model.loyalty;
    const perRow = Math.min(10, Math.max(1, stampsRequired));
    const gap = 14;
    const size = Math.min(72, (CARD_W - PAD * 2 - gap * (perRow - 1)) / perRow);
    for (let i = 0; i < stampsRequired; i++) {
      const x = LEFT + (i % perRow) * (size + gap);
      const top = y + Math.floor(i / perRow) * (size + gap);
      const filled = i < stamps;
      ops.push((ctx) => {
        ctx.beginPath();
        ctx.arc(x + size / 2, top + size / 2, size / 2 - 2, 0, Math.PI * 2);
        ctx.fillStyle = filled ? ORANGE : "#fff7ed";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = filled ? ORANGE : "#fdba74";
        ctx.stroke();
        if (filled) drawIcon(ctx, "check", x + size * 0.22, top + size * 0.22, size * 0.56, "#ffffff");
      });
    }
    y += Math.ceil(stampsRequired / perRow) * (size + gap) + 16;
    // Quebra como a linha de baixo: "Cartão completo! O novo já começou." com a
    // contagem passa da largura do cartão.
    const headline = `${stamps} de ${stampsRequired} carimbos · ${model.loyalty.headline}`;
    for (const line of wrap(headline, font(600, 32), CARD_W - PAD * 2)) {
      text(line, LEFT, y, font(600, 32), INK, "left");
      y += 44;
    }
    y += 4;
    for (const line of wrap(model.loyalty.nextLine, font(500, 32), CARD_W - PAD * 2)) {
      text(line, LEFT, y, font(500, 32), INK, "left");
      y += 44;
    }
    if (model.loyalty.expiresLine) {
      text(model.loyalty.expiresLine, LEFT, y, font(500, 30), MUTED, "left");
      y += 44;
    }
  }

  if (model.notes) {
    y += 8;
    for (const line of wrap(`Obs.: ${model.notes}`, font(500, 30), CARD_W - PAD * 2).slice(0, 4)) {
      text(line, LEFT, y, font(500, 30), MUTED, "left");
      y += 42;
    }
  }

  separator();
  const heartTop = y;
  ops.push((ctx) => drawIcon(ctx, "heart", CENTER - 20, heartTop, 40, ORANGE, true));
  y += 60;
  model.footer.forEach((line, index) => {
    const f = index === 0 ? font(600, 32) : font(500, 28);
    for (const piece of wrap(line, f, CARD_W - PAD * 2)) {
      text(piece, CENTER, y, f, index === 0 ? INK : MUTED, "center");
      y += index === 0 ? 46 : 40;
    }
  });

  return { ops, height: y + 56 + 60 };
}

/** Quebra o texto em linhas que cabem em `max`; palavra maior que a linha vai sozinha. */
export function wrapText(value: string, measureWidth: (text: string) => number, max: number): string[] {
  const words = value.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = words[0];
  for (const word of words.slice(1)) {
    const candidate = `${current} ${word}`;
    if (measureWidth(candidate) <= max) current = candidate;
    else {
      lines.push(current);
      current = word;
    }
  }
  lines.push(current);
  return lines;
}

async function loadFonts(family: string) {
  try {
    await Promise.all([600, 700, 800].map((weight) => document.fonts?.load(`${weight} 40px ${family}`)));
  } catch {
    // Sem a fonte da tela, sai na do sistema: legível do mesmo jeito.
  }
}

async function loadImage(url: string): Promise<HTMLImageElement | null> {
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } catch {
    return null;
  }
}
