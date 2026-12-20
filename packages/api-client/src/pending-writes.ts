/**
 * Sabe se há gravação a caminho da API (19/12/2026).
 *
 * Existe para a atualização automática do admin não recarregar a página no meio de
 * um salvar. O `isMutating` do React Query não basta: o salvar do produto encadeia
 * várias chamadas sem `useMutation` (cadastro, fotos, etiquetas), e continua
 * correndo depois que a pessoa saiu da tela. Cortado ali, o produto fica sem as
 * fotos e ninguém é avisado.
 */

let inFlight = 0;
let lastFinishedAt = -Infinity;

/** Conta a gravação enquanto ela dura, dê certo ou não. */
export async function trackWrite<T>(write: () => Promise<T>): Promise<T> {
  inFlight += 1;
  try {
    return await write();
  } finally {
    inFlight -= 1;
    lastFinishedAt = Date.now();
  }
}

/**
 * Há gravação em andamento, ou alguma terminou há menos de `quietMs`?
 *
 * O intervalo cobre o vão entre uma chamada e a próxima de um mesmo salvar.
 */
export function hasRecentWrite(quietMs: number): boolean {
  return inFlight > 0 || Date.now() - lastFinishedAt < quietMs;
}
