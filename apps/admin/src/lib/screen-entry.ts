/**
 * O que o Admin anota em cada entrada do histórico do navegador.
 *
 * Mora no `history.state` DA entrada, e não em variável: o F5, o voltar e o avançar
 * continuam certos. Quem usa é o `screen-history.ts`.
 */
export interface EntryMark {
  /** Caminho da tela que levou a esta entrada. `null`: chegou por link ou aba nova. */
  from: string | null;
  /**
   * Identidade da tela. As camadas abertas sobre ela têm a mesma, e é por ela que os
   * filtros e a rolagem são guardados (`screen-state.ts`).
   */
  screen: string;
  /** Quantas camadas estão empilhadas sobre a tela nesta entrada. */
  overlays: number;
}

export interface Entry {
  href: string;
  path: string;
  /** O `history.state` inteiro, com o que as telas guardam nele. */
  state: Record<string, unknown>;
  mark: EntryMark;
}

export const MARK_KEY = "uausScreen";

/** A marca de uma tela que acabou de abrir. */
export function newMark(from: string | null): EntryMark {
  return { from, screen: Math.random().toString(36).slice(2), overlays: 0 };
}

export function readState(): Record<string, unknown> {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null ? (state as Record<string, unknown>) : {};
}

export function writeMark(mark: EntryMark) {
  window.history.replaceState({ ...readState(), [MARK_KEY]: mark }, "");
}

/**
 * Lê a entrada em que o navegador está.
 *
 * @param fallback A marca que ela recebe se ainda não tiver uma: quem escreve no
 *   `history` sem conhecer a marca (os hooks que limpam parâmetro da URL) a apaga.
 */
export function readEntry(fallback: EntryMark): Entry {
  const saved = readState()[MARK_KEY] as Partial<EntryMark> | undefined;
  // A versão 5.8.9 gravava `screen: null` até a primeira camada abrir.
  if (!saved?.screen) writeMark({ ...fallback, ...saved, screen: fallback.screen });
  const state = readState();
  return {
    href: window.location.href,
    path: window.location.pathname,
    state,
    mark: state[MARK_KEY] as EntryMark,
  };
}

/**
 * De onde veio quem chegou por link comum (`<a href>`), que recarrega o app em vez
 * de passar pelo roteador: é o caso de Anomalias e do ranking de lucro no app do
 * iPhone (`adminNewTabProps`). `null` em aba nova e para quem veio de fora.
 */
export function pathFromReferrer(): string | null {
  if (window.history.length < 2 || document.referrer === "") return null;
  const referrer = new URL(document.referrer);
  return referrer.origin === window.location.origin ? referrer.pathname : null;
}
