/**
 * O fundo, o cartão e os separadores da imagem do comprovante (06/12/2026).
 *
 * A textura é pedido do dono: o comprovante não pode parecer uma captura de
 * tela. É um papel creme com pontilhado e riscos diagonais em laranja quase
 * apagado — a cor da marca, sem brigar com o texto. O sorteio dos pontos é
 * determinístico (semente fixa): duas imagens da mesma venda saem iguais.
 */
const BACKGROUND = "#fff1e3";
const CARD = "#ffffff";
const SEPARATOR = "#d6d3d1";

/** Caminho de retângulo com cantos arredondados (o `roundRect` nativo falta em navegador antigo). */
export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** Gerador pseudoaleatório pequeno e determinístico (mulberry32). */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** O papel de fundo: creme, riscos diagonais finos e pontilhado. */
export function paintBackground(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.strokeStyle = "rgba(234, 88, 12, 0.06)";
  ctx.lineWidth = 2;
  for (let offset = -height; offset < width; offset += 28) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + height, height);
    ctx.stroke();
  }

  const random = seeded(30);
  for (let i = 0; i < (width * height) / 2400; i++) {
    ctx.fillStyle = `rgba(234, 88, 12, ${0.05 + random() * 0.08})`;
    ctx.beginPath();
    ctx.arc(random() * width, random() * height, 1 + random() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Raio das mordidas do recorte serrilhado e o trecho reto entre duas delas. */
export const BITE_RADIUS = 12;
const BITE_GAP = 12;

/**
 * O centro (em x) de cada mordida do recorte numa borda de `x` a `x + w`.
 *
 * Cabem quantas deixarem pelo menos um trecho reto inteiro em cada ponta —
 * mordida colada no canto deixaria uma ponta fina, com cara de rasgo — e a
 * sobra se divide igual entre as duas pontas, para o recorte sair simétrico.
 */
export function scallopCenters(x: number, w: number, radius = BITE_RADIUS, gap = BITE_GAP): number[] {
  const period = radius * 2 + gap;
  const count = Math.max(0, Math.floor((w - gap) / period));
  const margin = (w - count * radius * 2 - Math.max(0, count - 1) * gap) / 2;
  return Array.from({ length: count }, (_, i) => x + margin + radius + i * period);
}

/**
 * O contorno do papel (07/12/2026, pedido do dono): laterais retas e o alto e o
 * pé serrilhados, como a bobina destacada da impressora. Cada mordida é meio
 * círculo para dentro do papel — no alto a curva desce, no pé ela sobe.
 */
export function receiptPaperPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const centers = scallopCenters(x, w);
  const bottom = y + h;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (const cx of centers) {
    ctx.lineTo(cx - BITE_RADIUS, y);
    ctx.arc(cx, y, BITE_RADIUS, Math.PI, 0, true);
  }
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, bottom);
  for (const cx of [...centers].reverse()) {
    ctx.lineTo(cx + BITE_RADIUS, bottom);
    ctx.arc(cx, bottom, BITE_RADIUS, 0, Math.PI, true);
  }
  ctx.lineTo(x, bottom);
  ctx.closePath();
}

/**
 * O papel branco do comprovante, com sombra (que acompanha o recorte e aparece
 * dentro das mordidas) e a faixa laranja no alto, que segue o serrilhado.
 */
export function paintCard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.shadowColor = "rgba(120, 53, 15, 0.18)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = CARD;
  receiptPaperPath(ctx, x, y, w, h);
  ctx.fill();
  ctx.restore();

  ctx.save();
  receiptPaperPath(ctx, x, y, w, h);
  ctx.clip();
  const gradient = ctx.createLinearGradient(x, 0, x + w, 0);
  gradient.addColorStop(0, "#f97316");
  gradient.addColorStop(1, "#ea580c");
  ctx.fillStyle = gradient;
  // Fundo da mordida + 14: a faixa fica com 14 px embaixo de cada mordida.
  ctx.fillRect(x, y, w, BITE_RADIUS + 14);
  ctx.restore();
}

/**
 * O tracejado entre as seções, com os dois recortes de canhoto nas bordas — o
 * desenho de comprovante que o cliente reconhece.
 */
export function paintDashedSeparator(ctx: CanvasRenderingContext2D, cardX: number, cardW: number, y: number) {
  ctx.save();
  ctx.fillStyle = BACKGROUND;
  for (const cx of [cardX, cardX + cardW]) {
    ctx.beginPath();
    ctx.arc(cx, y, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = SEPARATOR;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(cardX + 36, y);
  ctx.lineTo(cardX + cardW - 36, y);
  ctx.stroke();
  ctx.restore();
}
