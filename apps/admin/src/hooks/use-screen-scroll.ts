import { useLayoutEffect, useState, type RefCallback } from "react";
import { readScreenValue, writeScreenValue } from "@/lib/screen-state";
import { useScreenId } from "./use-screen-state";

const SCROLL_KEY = "layout.scroll";

/** Quanto insistir em voltar ao ponto: a listagem pode demorar no 4G da loja. */
const RESTORE_TIMEOUT_MS = 5_000;

/** Qualquer um destes é a pessoa mexendo na tela, e a rolagem passa a ser dela. */
const USER_EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/**
 * Devolve a área ao ponto em que a tela estava e passa a anotar a rolagem dela.
 *
 * @returns Para de restaurar e de anotar.
 */
function restoreAndTrack(area: HTMLElement, screen: string): () => void {
  const target = readScreenValue<number>(screen, SCROLL_KEY)?.value ?? 0;

  // A lista volta vazia e cresce quando os dados chegam: o ponto só existe depois.
  function reach() {
    area.scrollTop = target;
    return area.scrollTop >= target - 1;
  }

  let stopRestoring: (() => void) | null = null;
  if (!reach()) {
    const observer = new ResizeObserver(() => reach() && stopRestoring?.());
    const timer = setTimeout(() => stopRestoring?.(), RESTORE_TIMEOUT_MS);
    const onUserEvent = () => stopRestoring?.();
    stopRestoring = () => {
      stopRestoring = null;
      observer.disconnect();
      clearTimeout(timer);
      USER_EVENTS.forEach((name) => window.removeEventListener(name, onUserEvent));
    };
    [...area.children].forEach((child) => observer.observe(child));
    USER_EVENTS.forEach((name) => window.addEventListener(name, onUserEvent, { passive: true }));
  }

  // Enquanto restaura, a posição é a da lista ainda curta: gravada, apagaria a certa.
  const onScroll = () => {
    if (!stopRestoring) writeScreenValue(screen, SCROLL_KEY, area.scrollTop);
  };
  area.addEventListener("scroll", onScroll, { passive: true });

  return () => {
    stopRestoring?.();
    area.removeEventListener("scroll", onScroll);
  };
}

/**
 * A rolagem de cada tela: quem volta cai no mesmo ponto da lista, e tela nova abre no
 * topo.
 *
 * Quem rola é o `<main>` da casca, que é um só para todas as telas. O navegador só
 * devolve sozinho a rolagem da janela, e a tela seguinte herdava a da anterior.
 *
 * @returns O `ref` da área que rola.
 */
export function useScreenScroll(): RefCallback<HTMLElement> {
  const screen = useScreenId();
  // Estado, e não `useRef`: a casca monta sem o `<main>` até saber quem está logado.
  const [area, setArea] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (!area) return;
    return restoreAndTrack(area, screen);
  }, [area, screen]);

  return setArea;
}
