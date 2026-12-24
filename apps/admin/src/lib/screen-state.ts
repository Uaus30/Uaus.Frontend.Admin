/**
 * O que cada tela aberta guarda para quando a pessoa voltar: filtros, busca, página,
 * aba e rolagem (23/12/2026, pedido do dono).
 *
 * A chave é a identidade da TELA (`screenHistory.getScreen`), e não o endereço: o
 * menu abre Vendas limpa, e o voltar devolve a Vendas de antes, filtrada. As duas
 * convivem no histórico com o mesmo endereço.
 *
 * Vive na memória e só vai para o `sessionStorage` quando a página sai de cena, para
 * sobreviver ao F5, à atualização automática depois de um deploy e ao link que
 * recarrega o app do iPhone. No `history.state`, onde mora a marca da entrada, não
 * serviria: o Safari recusa mais de 100 escritas em 30 segundos, e uma busca digitada
 * faz uma por letra.
 */

/** Cada valor vai embrulhado para `undefined` (filtro limpo) não virar "nada guardado". */
interface SavedValue {
  value: unknown;
}

type ScreenValues = Record<string, SavedValue>;

const STORAGE_KEY = "uaus-admin-telas";

/** Telas guardadas por aba. Passou disso, sai a que está há mais tempo sem uso. */
const MAX_SCREENS = 50;

const DATE_TAG = "$date";

let screens = new Map<string, ScreenValues>();

/** O JSON transforma `Date` em texto, e o período escolhido voltaria sem funcionar. */
function serialize(): string {
  return JSON.stringify([...screens], function (this: Record<string, unknown>, key: string, value: unknown) {
    const original = this[key];
    return original instanceof Date ? { [DATE_TAG]: original.getTime() } : value;
  });
}

function deserialize(text: string): Map<string, ScreenValues> {
  return new Map(
    JSON.parse(text, (_key, value: unknown) =>
      typeof value === "object" && value !== null && DATE_TAG in value
        ? new Date(value[DATE_TAG] as number)
        : value,
    ) as [string, ScreenValues][],
  );
}

function save() {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, serialize());
  } catch {
    // Armazenamento cheio ou bloqueado: vale a memória, até a página recarregar.
  }
}

function load() {
  try {
    const text = window.sessionStorage.getItem(STORAGE_KEY);
    if (text) screens = deserialize(text);
  } catch {
    // Bloqueado ou ilegível: começa sem nada guardado, como numa aba nova.
  }
}

/** O valor guardado, ou `undefined` se a tela não guardou esse. */
export function readScreenValue<T>(screen: string, key: string): { value: T } | undefined {
  return screens.get(screen)?.[key] as { value: T } | undefined;
}

export function writeScreenValue(screen: string, key: string, value: unknown) {
  keep(screen, { ...screens.get(screen), [key]: { value } });
}

function keep(screen: string, values: ScreenValues) {
  // Tira e põe de volta: a tela em uso vai para o fim da fila de descarte.
  screens.delete(screen);
  screens.set(screen, values);
  if (screens.size > MAX_SCREENS) screens.delete(screens.keys().next().value!);
}

/** A tela já esteve aberta, mesmo que ninguém tenha escolhido nada nela. */
export function isKnownScreen(screen: string): boolean {
  return screens.has(screen);
}

export function rememberScreen(screen: string) {
  if (!screens.has(screen)) keep(screen, {});
}

/**
 * Esquece tudo. É o que a tela de erro faz: um valor guardado que derrube a tela a
 * derrubaria de novo a cada recarga.
 */
export function clearScreenState() {
  screens = new Map();
  save();
}

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  load();
  window.addEventListener("pagehide", save);
  // O celular mata a aba em segundo plano sem avisar com `pagehide`.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") save();
  });
  // A página que volta inteira da memória do navegador não viu o que as outras
  // guardaram depois dela, e apagaria tudo ao sair.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) load();
  });
}
