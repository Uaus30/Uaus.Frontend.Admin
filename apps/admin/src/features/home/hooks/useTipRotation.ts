import { useEffect, useState } from "react";

/** De quanto em quanto tempo a caixa troca de ideia sozinha. */
export const TIP_INTERVAL_MS = 10_000;

/**
 * Qual das ideias está na tela da caixa de sugestões.
 *
 * - Começa numa posição **sorteada por abertura**: sem isso, quem entra e sai do
 *   Início o dia inteiro veria sempre a primeira.
 * - Troca sozinha a cada {@link TIP_INTERVAL_MS}, mas **espera** enquanto o mouse ou
 *   o foco estão na caixa — trocar a frase no meio da leitura, ou o botão embaixo do
 *   cursor, é o defeito clássico de carrossel.
 * - **Para de vez** quando a pessoa escolhe uma ideia à mão ou responde a uma, e nem
 *   começa se o aparelho pede menos movimento.
 */
export function useTipRotation(count: number) {
  const [seed] = useState(Math.random);
  /** Quantas casas andou desde a posição sorteada; negativo quando volta. */
  const [steps, setSteps] = useState(0);
  const [isManual, setIsManual] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const running = count > 1 && !isManual && !isHovered && !isFocused;

  useEffect(() => {
    if (!running) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const timer = window.setInterval(() => {
      // Com a aba oculta ninguém leu a ideia atual: ela fica para a volta.
      if (!document.hidden) setSteps((current) => current + 1);
    }, TIP_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [running]);

  const move = (delta: number) => {
    setIsManual(true);
    setSteps((current) => current + delta);
  };

  const position = Math.floor(seed * count) + steps;

  return {
    // O resto do JavaScript é negativo para número negativo; a soma o corrige.
    index: count > 0 ? ((position % count) + count) % count : 0,
    isManual,
    next: () => move(1),
    previous: () => move(-1),
    /** A pessoa assumiu a caixa sem trocar de ideia: a troca sozinha para. */
    stop: () => setIsManual(true),
    /** Vai no elemento da caixa: segura a troca enquanto a pessoa lê. */
    holdProps: {
      onMouseEnter: () => setIsHovered(true),
      onMouseLeave: () => setIsHovered(false),
      onFocus: () => setIsFocused(true),
      onBlur: () => setIsFocused(false),
    },
  };
}
