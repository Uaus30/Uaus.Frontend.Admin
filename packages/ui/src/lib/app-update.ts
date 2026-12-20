/**
 * As peças comuns da atualização automática pós-deploy (19/12/2026, tarefa 20 do
 * dono: "Forçar atualização imediata do front após deploy").
 *
 * Quem descobre que saiu versão nova é cada app, do jeito dele: o admin compara o
 * `version.json` publicado, o PDV é avisado pelo service worker. O que os dois
 * precisam igual mora aqui: saber se há algo aberto por cima da tela e recarregar
 * sem risco de ficar recarregando para sempre.
 *
 * O `chunk-reload` ao lado é outra coisa: recupera a aba que já quebrou por causa
 * do deploy. Este aqui existe para ela não chegar a quebrar — nem ficar dias
 * rodando a versão velha em silêncio.
 */

/** De quanto em quanto tempo a aba aberta procura versão nova. */
export const UPDATE_CHECK_INTERVAL_MS = 60_000;

/** Chave do `sessionStorage` (por aba) com a hora da última recarga automática. */
export const UPDATE_RELOAD_STORAGE_KEY = "uaus:update-reload-ts";

/**
 * Trava contra laço: no máximo uma recarga automática por aba a cada 10 minutos.
 * Sem ela, uma borda da CDN servindo o `index.html` velho com o `version.json`
 * novo faria a tela recarregar sem parar.
 */
export const UPDATE_RELOAD_INTERVAL_MS = 10 * 60_000;

/** A trava deixa recarregar agora? Sem `sessionStorage` não há trava, então não. */
export function canReloadForUpdate(): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(UPDATE_RELOAD_STORAGE_KEY) ?? 0);
    return !Number.isFinite(last) || Date.now() - last >= UPDATE_RELOAD_INTERVAL_MS;
  } catch {
    return false;
  }
}

/**
 * Recarrega a página para pegar a versão nova, respeitando a trava.
 *
 * @returns `true` se mandou recarregar.
 */
export function reloadForUpdate(): boolean {
  if (!canReloadForUpdate()) return false;

  try {
    window.sessionStorage.setItem(UPDATE_RELOAD_STORAGE_KEY, String(Date.now()));
  } catch {
    // Sem conseguir marcar a recarga, a próxima não saberia desta: não arrisca.
    return false;
  }

  window.location.reload();
  return true;
}

/**
 * Há diálogo, menu ou lista aberta por cima da tela? É onde mora o que ainda não
 * foi salvo. Vale para todo overlay do kit: o Radix tira do DOM o que fechou.
 */
export function hasOpenOverlay(): boolean {
  return (
    document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]') !== null
  );
}
