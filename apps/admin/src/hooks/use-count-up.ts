import { useEffect, useRef, useState } from "react";

/** Quanto dura a contagem, do número anterior ao novo. */
const DURATION_MS = 900;

/**
 * O número "contando até o valor" (pedido do dono, 01/10/2026, nos cartões da
 * Fidelidade; usado também na Carteira, 29/11/2026). Na primeira vez conta do
 * zero; depois, do número que estava na tela até o novo — lançar um custo faz o
 * lucro descer contando, em vez de voltar ao zero e subir de novo.
 *
 * Quem desligou animações no aparelho vê o número direto: o movimento é enfeite,
 * e enfeite não pode atrapalhar quem passa mal com ele.
 *
 * @param value O número final.
 * @returns O número a desenhar agora.
 */
export function useCountUp(value: number): number {
  const animate =
    typeof window !== "undefined" &&
    typeof window.requestAnimationFrame === "function" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches !== true;
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (!animate) return;

    const start = performance.now();
    const origin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / DURATION_MS);
      // Desacelera no fim: o número "assenta" no valor em vez de parar seco.
      const current = origin + (value - origin) * (1 - Math.pow(1 - progress, 3));
      from.current = current;
      setShown(current);
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value, animate]);

  return animate ? shown : value;
}
