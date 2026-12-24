// O import garante o remendo do wouter no `history`: é ele que dispara os eventos
// `pushState` e `replaceState` que este arquivo escuta.
import "wouter/use-browser-location";
import type { AroundNavHandler } from "wouter";

/**
 * O histórico do navegador a serviço do "voltar" (23/12/2026, pedido do dono).
 *
 * No celular o diálogo ocupa a tela toda e parece uma página, mas o navegador não
 * sabia que ele existia: o voltar pulava a listagem e caía na Início. Aqui cada
 * camada aberta (diálogo, confirmação, menu lateral) ganha UMA entrada no
 * histórico, com o mesmo endereço da tela.
 *
 * ## A regra: entradas de camada == camadas abertas
 *
 * Ninguém empurra ou devolve entrada por conta própria; tudo passa pelo `sync`,
 * que compara os dois números e corrige a diferença. É isso que cobre sem caso
 * especial o diálogo que fecha para outro abrir, o que se recusa a fechar ("há
 * alterações não salvas") e o que sobrevive à troca de tela.
 *
 * ## A marca em cada entrada
 *
 * O que se sabe de uma entrada mora no `history.state` DELA, e não em variável: o
 * F5 e o avançar continuam certos. Quem escreve no `history` sem conhecer a marca
 * (o wouter, os hooks que limpam parâmetro da URL) não a perde — os ouvintes a
 * repõem.
 */
interface EntryMark {
  /** Caminho da tela que levou a esta entrada. `null`: chegou por link ou aba nova. */
  from: string | null;
  /** Identidade da tela; as camadas abertas sobre ela têm a mesma. */
  screen: string | null;
  /** Quantas camadas estão empilhadas sobre a tela nesta entrada. */
  overlays: number;
}

interface Entry {
  href: string;
  path: string;
  /** O `history.state` inteiro, com o que as telas guardam nele. */
  state: Record<string, unknown>;
  mark: EntryMark;
}

const MARK_KEY = "uausScreen";
const NO_MARK: EntryMark = { from: null, screen: null, overlays: 0 };

/**
 * Quanto esperar o navegador confirmar um `history.go`. A entrada pedida sempre
 * existe; o prazo é a rede de segurança para a navegação do app não ficar presa se
 * a confirmação não vier.
 */
const TRAVEL_TIMEOUT_MS = 1_000;

function readState(): Record<string, unknown> {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null ? (state as Record<string, unknown>) : {};
}

function hasMark(): boolean {
  return MARK_KEY in readState();
}

function readEntry(): Entry {
  const state = readState();
  return {
    href: window.location.href,
    path: window.location.pathname,
    state,
    mark: { ...NO_MARK, ...(state[MARK_KEY] as Partial<EntryMark> | undefined) },
  };
}

/**
 * De onde veio quem chegou por link comum (`<a href>`), que recarrega o app em vez
 * de passar pelo roteador: é o caso de Anomalias e do ranking de lucro no app do
 * iPhone (`adminNewTabProps`). `null` em aba nova e para quem veio de fora.
 */
function pathFromReferrer(): string | null {
  if (window.history.length < 2 || document.referrer === "") return null;
  const referrer = new URL(document.referrer);
  return referrer.origin === window.location.origin ? referrer.pathname : null;
}

function createScreenHistory() {
  /** As camadas abertas, de baixo para cima. */
  let overlays: { close: () => void }[] = [];
  let current = readEntry();
  if (!hasMark()) {
    writeMark({ ...NO_MARK, from: pathFromReferrer() });
    current = readEntry();
  }

  /** Um `history.go` nosso está no ar; o que chegar enquanto isso espera a vez. */
  let isTravelling = false;
  const waiting: (() => void)[] = [];
  let travelTimer: ReturnType<typeof setTimeout> | undefined;
  let syncTimer: ReturnType<typeof setTimeout> | undefined;

  function writeMark(mark: EntryMark) {
    window.history.replaceState({ ...readState(), [MARK_KEY]: mark }, "");
  }

  function travel(delta: number) {
    isTravelling = true;
    travelTimer = setTimeout(() => {
      // Não houve entrada para onde voltar: a marca estava errada, e mantê-la
      // repetiria a tentativa para sempre.
      writeMark({ ...current.mark, overlays: 0 });
      arrive();
    }, TRAVEL_TIMEOUT_MS);
    window.history.go(delta);
  }

  function arrive() {
    clearTimeout(travelTimer);
    isTravelling = false;
    while (!isTravelling && waiting.length > 0) waiting.shift()!();
    scheduleSync();
  }

  function whenSettled(action: () => void) {
    if (isTravelling) waiting.push(action);
    else action();
  }

  /** Iguala as entradas de camada às camadas abertas. */
  function sync() {
    if (isTravelling) return; // a chegada agenda outro
    const missing = overlays.length - current.mark.overlays;
    if (missing < 0) {
      travel(missing);
      return;
    }
    for (let i = 0; i < missing; i += 1) {
      if (current.mark.screen === null) {
        writeMark({ ...current.mark, screen: Math.random().toString(36).slice(2) });
      }
      const mark: EntryMark = { ...current.mark, overlays: current.mark.overlays + 1 };
      window.history.pushState({ ...readState(), [MARK_KEY]: mark }, "", window.location.href);
    }
  }

  /**
   * Fechar espera um instante, e abrir não: entre um diálogo que fecha e a
   * navegação (ou o diálogo) que vem em seguida, a entrada é reaproveitada.
   */
  function scheduleSync() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(sync, 0);
  }

  // `pushState` nunca herda a marca: entrada nova é tela nova, vinda da anterior.
  function onPush() {
    if (!hasMark()) writeMark({ ...NO_MARK, from: current.path });
    current = readEntry();
  }

  // `replaceState` herda: é a mesma entrada com outro endereço.
  function onReplace() {
    if (!hasMark()) writeMark(current.mark);
    current = readEntry();
  }

  function onPopState(event: PopStateEvent) {
    const previous = current;
    current = readEntry();

    const isSameScreen = previous.mark.screen !== null && previous.mark.screen === current.mark.screen;
    if (isSameScreen) {
      // A tela não mudou: o wouter e o detalhe do produto não podem ler isto como
      // "voltei" — o detalhe se fecharia junto com o diálogo aberto dentro dele.
      event.stopImmediatePropagation();
      // O endereço e o estado são da TELA. O que mudou com a camada aberta (o produto
      // novo que ganhou id, a compra que saiu da URL, o detalhe que virou listagem)
      // vale também na entrada de baixo.
      window.history.replaceState({ ...previous.state, [MARK_KEY]: current.mark }, "", previous.href);
      const closed = previous.mark.overlays - current.mark.overlays;
      if (!isTravelling && closed > 0) {
        overlays
          .slice(-closed)
          .reverse()
          .forEach((overlay) => overlay.close());
      }
    }

    if (isTravelling) arrive();
    else scheduleSync();
  }

  if (typeof window.addEventListener === "function") {
    // Captura: precisa rodar antes dos outros ouvintes de `popstate`.
    window.addEventListener("popstate", onPopState, true);
    window.addEventListener("pushState", onPush, true);
    window.addEventListener("replaceState", onReplace, true);
    // F5 com um diálogo aberto: ele não reabre, e a entrada dele sobraria.
    if (current.mark.overlays > 0) scheduleSync();
  }

  function track(overlay: { close: () => void }, stack: { close: () => void }[]): () => void {
    overlays = stack;
    sync();
    return () => {
      overlays = overlays.filter((item) => item !== overlay);
      scheduleSync();
    };
  }

  /** Uma camada abriu. Devolve o aviso de que ela fechou. */
  function registerOverlay(close: () => void): () => void {
    const overlay = { close };
    return track(overlay, [...overlays, overlay]);
  }

  /**
   * A tela tem alterações não salvas: o voltar chama `ask` em vez de sair dela.
   *
   * É uma camada que nunca fecha sozinha, e fica EMBAIXO das outras: com um diálogo
   * aberto por cima, o voltar é dele — mesmo que ele tenha aberto antes da
   * primeira alteração.
   */
  function guardScreen(ask: () => void): () => void {
    const guard = { close: ask };
    return track(guard, [guard, ...overlays]);
  }

  /**
   * A navegação do wouter (`aroundNav`), ciente das camadas abertas.
   *
   * Navegar com um diálogo aberto (o recebimento da compra que leva ao produto, o
   * item do menu lateral) põe a tela nova NO LUGAR da entrada da camada: por cima
   * dela, o voltar pararia num passo morto. Ir para o endereço em que já se está
   * também não empilha, pelo mesmo motivo.
   */
  const aroundNav: AroundNavHandler = (navigate, to, options) => {
    whenSettled(() => {
      const isSameAddress = new URL(to, window.location.href).href === window.location.href;
      const replace = options?.replace === true || isSameAddress;
      const depth = current.mark.overlays;

      const go = () => {
        const mark: EntryMark = { ...NO_MARK, from: replace ? current.mark.from : current.path };
        navigate(to, {
          ...options,
          replace: replace || depth > 0,
          state: { ...(options?.state as object | undefined), [MARK_KEY]: mark },
        });
        scheduleSync();
      };

      const surplus = replace ? depth : depth - 1;
      if (surplus > 0) {
        waiting.unshift(go);
        travel(-surplus);
      } else {
        go();
      }
    });
  };

  /** Sai da tela: devolve a entrada dela e as das camadas ainda abertas sobre ela. */
  function leaveScreen() {
    whenSettled(() => travel(-(current.mark.overlays + 1)));
  }

  /**
   * O "Voltar" da própria tela: vai para onde a pessoa estava, como o do celular.
   *
   * @param fallback Para quem chegou por link ou aba nova, sem tela anterior no
   *   Admin: aí o voltar do navegador sairia do sistema.
   */
  function goBack(fallback: () => void) {
    if (current.mark.from === null) fallback();
    else leaveScreen();
  }

  /**
   * Volta só se a tela anterior for ESTA — para o botão que diz aonde leva
   * ("Voltar ao ranking") e para o salvar que devolve à lista.
   *
   * @param path Caminho como nas rotas, sem o base do Vite.
   * @returns `false` se a anterior é outra; aí quem chama navega.
   */
  function goBackTo(path: string): boolean {
    if (current.mark.from !== `${import.meta.env.BASE_URL.replace(/\/$/, "")}${path}`) return false;
    leaveScreen();
    return true;
  }

  return { registerOverlay, guardScreen, aroundNav, goBack, goBackTo };
}

/** Uma por aba: o histórico do navegador também é um só. */
export const screenHistory = createScreenHistory();
