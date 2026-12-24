import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type SetStateAction,
} from "react";
import { screenHistory } from "@/lib/screen-history";
import { isKnownScreen, readScreenValue, rememberScreen, writeScreenValue } from "@/lib/screen-state";

interface Held<T> {
  value: T;
  /** Alguém escolheu este valor, nesta visita ou na que foi restaurada. */
  isChosen: boolean;
}

/** A identidade da tela em que se está. Muda a cada navegação; o voltar traz a de antes. */
export function useScreenId(): string {
  return useSyncExternalStore(screenHistory.subscribe, screenHistory.getScreen);
}

/**
 * Um `useState` que o voltar devolve como estava.
 *
 * É o estado de filtro, busca, ordem, aba e página de toda tela do Admin. Aberta
 * pelo menu, a tela começa no valor inicial; pelo voltar, no que a pessoa deixou.
 * Formulário e diálogo continuam no `useState`: voltar para um cadastro pela metade
 * não é o que se espera.
 *
 * Só guarda o que foi ESCOLHIDO. O valor inicial costuma depender do dia (o mês
 * corrente, os últimos 7 dias), e guardado ele voltaria vencido.
 *
 * @param key Com o nome da feature na frente (`"sales.search"`): duas telas que
 *   dividem a entrada do histórico não podem ler uma o valor da outra.
 */
export function useScreenState<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const screen = useScreenId();
  function restore(): Held<T> {
    const saved = readScreenValue<T>(screen, key);
    if (saved) return { value: saved.value, isChosen: true };
    return { value: initial instanceof Function ? initial() : initial, isChosen: false };
  }
  const [held, setHeld] = useState<Held<T>>(restore);

  // Produtos e Promoções continuam montadas entre a listagem e o detalhe: a tela muda
  // sem o componente nascer de novo. A que acabou de abrir herda o valor; a que já
  // existia volta ao que era, inclusive a "sem filtro nenhum".
  const [seenScreen, setSeenScreen] = useState(screen);
  if (seenScreen !== screen) {
    setSeenScreen(screen);
    if (isKnownScreen(screen)) setHeld(restore());
  }

  useEffect(() => {
    if (held.isChosen) writeScreenValue(screen, key, held.value);
    else rememberScreen(screen);
  }, [screen, key, held]);

  const setValue = useCallback((next: SetStateAction<T>) => {
    setHeld((current) => {
      const value = next instanceof Function ? next(current.value) : next;
      return Object.is(value, current.value) ? current : { value, isChosen: true };
    });
  }, []);

  return [held.value, setValue];
}

/**
 * A página de uma listagem que volta à 1 quando um filtro muda.
 *
 * O `useEffect(() => setPage(1), [busca])` que as telas usavam não serve com
 * `useScreenState`: ele também roda ao montar, e apagaria a página restaurada. Aqui a
 * página carrega os filtros a que pertence, e só recomeça se eles forem outros.
 *
 * @param filters O que entra na consulta (a busca já com o debounce).
 */
export function useScreenPage(
  key: string,
  filters: readonly unknown[],
): [number, Dispatch<SetStateAction<number>>] {
  const filterKey = JSON.stringify(filters);
  const [held, setHeld] = useScreenState(key, { page: 1, filterKey });
  if (held.filterKey !== filterKey) setHeld({ page: 1, filterKey });

  const setPage = useCallback(
    (next: SetStateAction<number>) =>
      setHeld((current) => {
        const page = next instanceof Function ? next(current.page) : next;
        return page === current.page ? current : { ...current, page };
      }),
    [setHeld],
  );

  return [held.page, setPage];
}

/**
 * Recua para a última página quando a atual deixou de existir.
 *
 * A pessoa sai da página 2 do estoque baixo para comprar o único item dela; ao voltar,
 * o servidor responde uma lista vazia, e a tela diria "nada para repor" com 20 itens na
 * página 1. Toda listagem que guarda a página precisa disto.
 *
 * @param totalPages O da RESPOSTA, `undefined` enquanto ela não chega: um "1" de
 *   enfeite apagaria a página restaurada antes de a lista carregar.
 */
export function usePageInRange(
  page: number,
  setPage: Dispatch<SetStateAction<number>>,
  totalPages: number | undefined,
) {
  // Durante o render, e não num efeito: a lista vazia nem chega a aparecer.
  if (totalPages !== undefined && page > Math.max(1, totalPages)) setPage(Math.max(1, totalPages));
}
