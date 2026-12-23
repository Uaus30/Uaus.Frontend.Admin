import { useEffect, useState } from "react";
import { isFocusedFieldFilled } from "@/lib/focused-field";

/** De quanto em quanto tempo o PDV olha se está parado. */
const TICK_MS = 1_000;

/**
 * O relógio pulou mais que isto entre duas olhadas: a página ficou congelada (a
 * caixa de impressão aberta, o computador suspenso). Alguém acabou de voltar.
 */
const FROZEN_MS = 5_000;

/** Quantos pixels o mouse precisa andar para contar como uso. */
const MOVE_THRESHOLD_PX = 4;

/**
 * Logo depois de acordar pelo mouse, o clique ainda é de quem não viu a tela:
 * pegar no mouse e clicar é um gesto só, com o cursor escondido em cima sabe-se
 * lá de que botão.
 */
export const CLICK_GUARD_MS = 400;

/** O teto para engolir o resto de um toque (soltar, clique), se o soltar não vier. */
const GESTURE_MS = 2_000;
/** Depois de soltar, o clique do mesmo toque chega em até ~300 ms. */
const AFTER_RELEASE_MS = 500;

/**
 * A tecla começa um texto, e quem acorda a tela com ela precisa que chegue ao
 * PDV? É o leitor de código: engolir o primeiro dígito perderia o produto bipado.
 *
 * Num campo já preenchido, não: ali é um valor pela metade (o recebido em
 * dinheiro, o preço de um item), e a tecla de acordar o estragaria. A exceção é o
 * campo com `data-scan-replaces`, a busca de vendas: ela deixa o bipe anterior
 * selecionado, à espera de que o próximo o substitua.
 */
function startsText(event: KeyboardEvent): boolean {
  if (event.ctrlKey || event.altKey || event.metaKey) return false;
  if (event.key?.length !== 1 || event.key === " ") return false;
  return !isFocusedFieldFilled() || document.activeElement?.hasAttribute("data-scan-replaces") === true;
}

/** Tira o evento do caminho sem calar os outros ouvintes da `window` (`useAppUpdate`). */
function swallow(event: Event) {
  event.preventDefault();
  event.stopPropagation();
}

interface IdleScreenOptions {
  enabled: boolean;
  idleMs: number;
}

/**
 * O PDV está parado há `idleMs`? Vira `false` na hora em que alguém volta.
 *
 * Quem acorda a tela não pode, com o mesmo gesto, mexer na venda que está
 * embaixo — o PDV continua montado, com o foco onde estava. Por isso o clique, o
 * toque e as teclas de ação (Enter, Espaço, Esc, F2...) que acordam são
 * engolidos: um Enter no "Confirmar Pagamento" fecharia a venda. O bipe do leitor
 * é a exceção, e passa inteiro (`startsText`).
 *
 * **Não tem como a tela ficar presa:** o `true` só nasce dentro deste efeito, com
 * os ouvintes já na `window` (na captura, antes de qualquer diálogo), e a limpeza
 * do efeito volta para `false`.
 */
export function useIdleScreen({ enabled, idleMs }: IdleScreenOptions): boolean {
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    let active = false;
    let lastUse = Date.now();
    let lastTick = lastUse;
    let lastPoint: { x: number; y: number } | null = null;
    let guardUntil = 0;
    let swallowUntil = 0;
    /** A tecla que acordou e foi engolida, até ser solta: segurar o Enter o repete. */
    let heldKey: string | null = null;

    const registerUse = () => {
      lastUse = Date.now();
      if (!active) return;
      active = false;
      setIdle(false);
    };

    const onMove = (event: MouseEvent) => {
      const point = { x: event.screenX, y: event.screenY };
      // O navegador dispara um movimento sem o mouse andar quando algo aparece
      // embaixo dele: sem o limiar, o descanso se fecharia ao abrir.
      if (lastPoint === null) {
        lastPoint = point;
        return;
      }
      if (Math.abs(point.x - lastPoint.x) + Math.abs(point.y - lastPoint.y) < MOVE_THRESHOLD_PX) return;
      lastPoint = point;
      if (active) guardUntil = Date.now() + CLICK_GUARD_MS;
      registerUse();
    };

    const onPress = (event: MouseEvent) => {
      const now = Date.now();
      if (event.type === "pointerdown") {
        swallowUntil = active || now < guardUntil ? now + GESTURE_MS : 0;
        registerUse();
      }
      if (now >= swallowUntil) return;
      if (event.type === "pointerup") swallowUntil = now + AFTER_RELEASE_MS;
      swallow(event);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const waking = active;
      registerUse();
      if (waking && !startsText(event)) {
        heldKey = event.code;
        swallow(event);
      } else if (heldKey !== null && event.repeat && event.code === heldKey) {
        swallow(event);
      } else {
        heldKey = null;
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (heldKey === null || event.code !== heldKey) return;
      heldKey = null;
      swallow(event);
    };

    const onVisibility = () => {
      if (!document.hidden) registerUse();
    };

    const tick = () => {
      const now = Date.now();
      if (now - lastTick > FROZEN_MS) lastUse = now;
      lastTick = now;
      if (active || document.hidden || now - lastUse < idleMs) return;
      active = true;
      setIdle(true);
    };

    const moves = ["pointermove", "mousemove"] as const;
    const presses = ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "contextmenu"] as const;

    moves.forEach((type) => window.addEventListener(type, onMove, true));
    presses.forEach((type) => window.addEventListener(type, onPress, true));
    window.addEventListener("wheel", registerUse, { capture: true, passive: true });
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("focus", registerUse);
    document.addEventListener("visibilitychange", onVisibility);
    const timer = setInterval(tick, TICK_MS);

    return () => {
      moves.forEach((type) => window.removeEventListener(type, onMove, true));
      presses.forEach((type) => window.removeEventListener(type, onPress, true));
      window.removeEventListener("wheel", registerUse, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("focus", registerUse);
      document.removeEventListener("visibilitychange", onVisibility);
      clearInterval(timer);
      setIdle(false);
    };
  }, [enabled, idleMs]);

  return idle;
}
