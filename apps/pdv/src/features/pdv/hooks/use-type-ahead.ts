import { useCallback, useEffect, useRef, type KeyboardEvent } from "react";

/** Pausa, em ms, que encerra uma digitação sem Enter. */
export const TYPE_AHEAD_IDLE_MS = 700;

interface TypeAheadOptions {
  /** A tela está aberta. Fechada, nada é juntado e o que estava pela metade some. */
  active: boolean;
  /** O texto digitado ou bipado, entregue de uma vez (ver abaixo). */
  onForward: (text: string, submit: boolean) => void;
  /** Enter sem nada digitado: a ação principal da tela ("Nova venda"). */
  onEnter: () => void;
}

/**
 * O que o operador digita (ou o leitor bipa) com a tela de encerramento aberta
 * vai para a busca do balcão, em vez de se perder (06/12/2026).
 *
 * O leitor de código de barras digita no elemento focado — com a tela de
 * encerramento na frente, um botão. Sem isto, o primeiro produto do cliente
 * seguinte sumia: os dígitos caíam no botão e o Enter do leitor só fechava a
 * tela. Aqui eles são juntados e entregues de uma vez:
 *
 * - **com Enter** (o leitor sempre manda), `onForward(texto, true)`: a busca roda
 *   na hora, e o código exato vai direto para o carrinho, como no balcão;
 * - **sem Enter**, depois de uma pausa, `onForward(texto, false)`: alguém
 *   começou a digitar um nome, e a busca segue pela digitação normal.
 *
 * **Enter sem nada digitado é sempre `onEnter`**, seja qual for o botão focado
 * (revisão de 06/12/2026): depois de tocar em "Carimbei" ou "Imprimir" o foco
 * fica neles, e o Enter dado para a próxima venda desfazia o Carimbei ou
 * imprimia a segunda via. Para acionar outro botão pelo teclado, Espaço.
 *
 * Tecla com Ctrl, Alt ou Cmd e digitação dentro de um campo de texto ficam de fora.
 *
 * @returns O tratador para o `onKeyDownCapture` do diálogo.
 */
export function useTypeAhead({ active, onForward, onEnter }: TypeAheadOptions) {
  const buffer = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbacks = useRef({ onForward, onEnter });
  useEffect(() => {
    callbacks.current = { onForward, onEnter };
  });

  const stopTimer = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };

  // A tela fechou por outro caminho (Esc, clique fora, "Nova venda") no meio de
  // uma digitação: nada sai depois. Sem isto, o "bo" que ficou pela metade
  // chegava à busca 700 ms depois, por cima do bipe seguinte.
  useEffect(() => {
    if (active) return;
    stopTimer();
    buffer.current = "";
  }, [active]);
  useEffect(() => stopTimer, []);

  const flush = useCallback((submit: boolean) => {
    stopTimer();
    const text = buffer.current.trim();
    buffer.current = "";
    if (text) callbacks.current.onForward(text, submit);
  }, []);

  return useCallback(
    (event: KeyboardEvent) => {
      // Na animação de saída o foco ainda está no botão: a tecla é da busca.
      if (!active) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;

      if (event.key === "Enter") {
        // Sem isto o mesmo Enter ainda "clicaria" o botão focado.
        event.preventDefault();
        event.stopPropagation();
        if (buffer.current.trim()) flush(true);
        else callbacks.current.onEnter();
        return;
      }

      if (event.key.length !== 1) return;
      // O espaço no começo é o do botão focado; no meio, faz parte do nome.
      if (event.key === " " && !buffer.current) return;

      event.preventDefault();
      buffer.current += event.key;
      stopTimer();
      timer.current = setTimeout(() => flush(false), TYPE_AHEAD_IDLE_MS);
    },
    [active, flush],
  );
}
