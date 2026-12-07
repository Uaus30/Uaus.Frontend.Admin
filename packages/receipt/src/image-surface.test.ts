import { describe, expect, it } from "vitest";
import { BITE_RADIUS, receiptPaperPath, scallopCenters } from "./image-surface";

describe("scallopCenters", () => {
  it("o papel da imagem (960 px) ganha 26 mordidas, com as duas pontas iguais", () => {
    const centers = scallopCenters(60, 960);

    expect(centers).toHaveLength(26);
    const left = centers[0] - BITE_RADIUS - 60;
    const right = 60 + 960 - (centers[centers.length - 1] + BITE_RADIUS);
    expect(left).toBeCloseTo(right);
    // Pelo menos um trecho reto inteiro em cada ponta: a mordida não encosta no canto.
    expect(left).toBeGreaterThanOrEqual(12);
  });

  it("as mordidas ficam a passo fixo, sem se encostar", () => {
    const centers = scallopCenters(0, 960);
    const steps = new Set(centers.slice(1).map((cx, i) => cx - centers[i]));

    expect([...steps]).toEqual([BITE_RADIUS * 2 + 12]);
  });

  it("borda estreita demais para uma mordida sai reta", () => {
    expect(scallopCenters(0, 20)).toEqual([]);
  });
});

describe("receiptPaperPath", () => {
  /** Contexto de mentira que só anota os arcos: o desenho real é do navegador. */
  function recordArcs() {
    const arcs: { cx: number; cy: number; start: number; end: number; anticlockwise?: boolean }[] = [];
    const ctx = {
      beginPath() {},
      moveTo() {},
      lineTo() {},
      closePath() {},
      arc(cx: number, cy: number, _r: number, start: number, end: number, anticlockwise?: boolean) {
        arcs.push({ cx, cy, start, end, anticlockwise });
      },
    };
    return { ctx: ctx as unknown as CanvasRenderingContext2D, arcs };
  }

  it("morde para dentro do papel: no alto a curva desce, no pé ela sobe", () => {
    const { ctx, arcs } = recordArcs();

    receiptPaperPath(ctx, 60, 60, 960, 1000);

    const top = arcs.filter((a) => a.cy === 60);
    const bottom = arcs.filter((a) => a.cy === 1060);
    expect(top).toHaveLength(26);
    expect(bottom).toHaveLength(26);
    // De π a 0 no sentido anti-horário passa por π/2: o ponto de baixo do círculo.
    expect(top.every((a) => a.start === Math.PI && a.end === 0 && a.anticlockwise)).toBe(true);
    // De 0 a π no sentido anti-horário passa por -π/2: o ponto de cima.
    expect(bottom.every((a) => a.start === 0 && a.end === Math.PI && a.anticlockwise)).toBe(true);
    // O pé é percorrido da direita para a esquerda, fechando o contorno.
    expect(bottom[0].cx).toBeGreaterThan(bottom[bottom.length - 1].cx);
  });
});
