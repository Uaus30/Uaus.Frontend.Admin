/**
 * Os ícones da imagem do comprovante, no traço do Lucide (o mesmo das telas),
 * desenhados no canvas por `Path2D` com a caixa de 24×24 do original.
 *
 * Copiados como caminho, e não importados, porque o pacote do comprovante não
 * depende de React nem de pacote de ícones: ele também roda a partir do
 * snapshot do PDV sem internet. O `Path2D` só é criado na hora de desenhar —
 * o ambiente de teste (jsdom) não o tem, e importar o pacote não pode quebrar.
 */
const ICONS = {
  check: ["M20 6 9 17l-5-5"],
  circleCheck: ["M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z", "m9 12 2 2 4-4"],
  alert: ["M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z", "M12 8v4", "M12 16h.01"],
  calendar: [
    "M8 2v4",
    "M16 2v4",
    "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
    "M3 10h18",
  ],
  bag: ["M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z", "M3 6h18", "M16 10a4 4 0 0 1-8 0"],
  card: ["M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z", "M2 10h20"],
  star: [
    "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z",
  ],
  heart: [
    "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z",
  ],
  tag: [
    "M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z",
    "M8 7.5a.5.5 0 1 1-1 0 .5.5 0 0 1 1 0z",
  ],
} as const;

export type ReceiptIconName = keyof typeof ICONS;

/** Desenha o ícone com o canto superior esquerdo em (x, y) e o lado `size`. */
export function drawIcon(
  ctx: CanvasRenderingContext2D,
  name: ReceiptIconName,
  x: number,
  y: number,
  size: number,
  color: string,
  fill = false,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  for (const d of ICONS[name]) {
    const path = new Path2D(d);
    if (fill) ctx.fill(path);
    ctx.stroke(path);
  }
  ctx.restore();
}
