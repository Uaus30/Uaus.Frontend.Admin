/**
 * Recuperação automática de chunk desatualizado pós-deploy.
 *
 * Todo deploy troca o hash dos chunks; uma aba aberta desde antes do deploy
 * falha ao carregar a rota lazy seguinte ("Failed to fetch dynamically imported
 * module") e ficaria morta sem este reload. Mora no pacote — e não num app —
 * porque o site público (apps/loja) sofre disso mais que o admin: visitante não
 * recarrega aba por conta própria.
 */

/**
 * Chave utilizada no sessionStorage para evitar loop infinito de recargas
 * caso o erro persista (ex: servidor indisponível ou queda real de conexão).
 */
export const CHUNK_RELOAD_STORAGE_KEY = "uaus:chunk-reload-ts";

/** Janela de tempo (em milissegundos) para suprimir reloads repetidos. */
export const CHUNK_RELOAD_INTERVAL_MS = 10_000;

/**
 * Falhas que o próprio Vite apontou como de chunk (evento `vite:preloadError`).
 *
 * O texto não basta para reconhecê-las: a Vercel devolve o `index.html` no lugar do
 * arquivo que o deploy trocou, e aí cada navegador reclama de um jeito — o Safari
 * fala em MIME type, sem citar módulo nem importação.
 */
const chunkErrorsFromVite = new WeakSet<object>();

/**
 * Quando ESTA página pediu a recarga. Fica em memória, e não no sessionStorage, para
 * a página nova nascer sem ela: lá a pergunta é outra (a recarga já não resolveu?).
 */
let reloadRequestedAt: number | null = null;

/**
 * Identifica se uma exceção decorre de falha no download de um chunk JavaScript/CSS
 * gerado por importação dinâmica (React.lazy / dynamic import) pós-deploy.
 *
 * Diferentes motores e navegadores utilizam textos ligeiramente distintos:
 * - Chromium/Chrome/Edge: "Failed to fetch dynamically imported module"
 * - Safari/WebKit: "Importing a module script failed" / "Load failed"
 * - Firefox/outros: "error loading dynamically imported module" / "Loading chunk [...] failed"
 */
export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  if (typeof error === "object" && chunkErrorsFromVite.has(error)) return true;

  const message =
    error instanceof Error ? `${error.name}: ${error.message}` : typeof error === "string" ? error : "";

  return (
    /failed to fetch dynamically imported module/i.test(message) ||
    /importing a module script failed/i.test(message) ||
    /error loading dynamically imported module/i.test(message) ||
    /loading chunk .* failed/i.test(message) ||
    /loading css chunk .* failed/i.test(message) ||
    isCssPreloadError(message)
  );
}

/** O CSS da tela que o Vite não conseguiu baixar ("Unable to preload CSS for ..."). */
function isCssPreloadError(message: string): boolean {
  return /unable to preload css/i.test(message);
}

/** A recarga pedida por esta página ainda está para acontecer. */
function isReloadUnderway(): boolean {
  return reloadRequestedAt !== null && Date.now() - reloadRequestedAt < CHUNK_RELOAD_INTERVAL_MS;
}

/**
 * Verifica se uma recarga automática de página foi acionada recentemente.
 *
 * O acesso ao `sessionStorage` fica dentro do `try` porque com o armazenamento
 * bloqueado ele LANÇA, e quem chama daqui é a barreira de erro: exceção nela deixa a
 * página em branco, sem nem o botão de recarregar.
 */
function hasRecentChunkReload(): boolean {
  try {
    const raw = window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY);
    if (!raw) return false;

    const timestamp = Number(raw);
    if (Number.isNaN(timestamp)) return false;

    return Date.now() - timestamp < CHUNK_RELOAD_INTERVAL_MS;
  } catch {
    return false;
  }
}

/**
 * Registra a tentativa de recarga atual no sessionStorage.
 *
 * @returns `false` se não deu para gravar — sem a marca não há trava contra laço.
 */
function recordChunkReload(): boolean {
  try {
    window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

/**
 * Dispara uma recarga segura da página caso a falha seja de chunk e ainda não
 * tenha havido recarga recente.
 *
 * A mesma falha chega aqui mais de uma vez: pelo evento do Vite e, em seguida, pela
 * barreira de erro do app. Da segunda em diante a resposta continua `true` — respondendo
 * `false`, a barreira registraria um crash crítico de algo que já está se resolvendo.
 *
 * @param error Erro capturado opcional para validação prévia.
 * @returns `true` se a página vai recarregar, `false` se ignorado ou bloqueado pela trava.
 */
export function reloadOnChunkLoadError(error?: unknown): boolean {
  if (error !== undefined && !isChunkLoadError(error)) {
    return false;
  }

  if (typeof window === "undefined") {
    return false;
  }

  if (isReloadUnderway()) {
    return true;
  }

  if (hasRecentChunkReload()) {
    // Já tentou recarregar nos últimos segundos e o erro persistiu.
    // Não recarrega novamente para não travar o navegador em loop.
    return false;
  }

  if (!recordChunkReload()) {
    // A página nova não saberia desta recarga, e a falha que persiste recarregaria sem parar.
    return false;
  }

  reloadRequestedAt = Date.now();
  window.location.reload();
  return true;
}

/**
 * Registra o ouvinte para o evento nativo `vite:preloadError` disparado pelo Vite
 * quando um dynamic import falha durante a execução do aplicativo.
 *
 * O erro de JavaScript segue adiante de propósito. Com `preventDefault` o Vite o engole
 * e o `import()` resolve `undefined`: o `React.lazy` quebra em "Cannot read properties
 * of undefined (reading 'default')", texto que nenhuma barreira reconhece como chunk —
 * foi a tela de erro e o crash crítico falso de 12 logs entre 12/09 e 22/12/2026.
 */
export function setupChunkLoadErrorHandler(): void {
  if (typeof window === "undefined") return;

  window.addEventListener("vite:preloadError", (event) => {
    const error = (event as Event & { payload?: unknown }).payload;

    if (error instanceof Error && isCssPreloadError(error.message)) {
      // Sem o CSS o módulo da tela ainda carrega: melhor sem estilo do que sem tela.
      event.preventDefault();
    } else if (typeof error === "object" && error !== null) {
      chunkErrorsFromVite.add(error);
    }

    reloadOnChunkLoadError();
  });
}
