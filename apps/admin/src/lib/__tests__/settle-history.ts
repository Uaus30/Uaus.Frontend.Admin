import { act } from "@testing-library/react";

/** Voltas sem mudança para dar por encerrado. O passo mais longo da corrente leva duas ou três. */
const QUIET_TURNS = 5;

/**
 * Espera o histórico do navegador assentar depois de um voltar, abrir ou fechar.
 *
 * Conta VOLTAS da fila de timers sem mudança, e não milissegundos: cada
 * `history.go` do jsdom e cada acerto do `screenHistory` é um timer de zero, que
 * anda um por volta. Uma espera de 60 ms passava sozinha e falhava com a suíte
 * inteira rodando (23/12/2026): com a máquina ocupada, ela vencia antes de a
 * corrente acabar.
 */
export function settleHistory(): Promise<void> {
  const snapshot = () => `${window.location.href} ${JSON.stringify(window.history.state)}`;
  return act(async () => {
    let last = snapshot();
    for (let quiet = 0; quiet < QUIET_TURNS; quiet += 1) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      const now = snapshot();
      if (now !== last) quiet = -1;
      last = now;
    }
  });
}
