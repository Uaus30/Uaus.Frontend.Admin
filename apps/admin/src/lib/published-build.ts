/**
 * O build que esta aba está rodando, ou `null` fora do build (dev server e teste),
 * onde não há `version.json` e a atualização automática fica desligada.
 */
export const RUNNING_BUILD: string | null = import.meta.env.PROD
  ? (import.meta.env.VITE_BUILD_ID as string)
  : null;

/**
 * O build publicado agora, lido do `version.json` (`scripts/version-file.ts`).
 *
 * `null` em qualquer dúvida — sem internet, 404, resposta que não é o arquivo:
 * não saber da versão nova custa um minuto; recarregar por engano custa o que a
 * pessoa estava fazendo.
 */
export async function fetchPublishedBuild(): Promise<string | null> {
  try {
    // Arquivo estático do próprio site, não chamada de API: por isso o `fetch`
    // direto, sem o cliente do `api-client` (sessão, 401, `/api`).
    const response = await fetch(`${import.meta.env.BASE_URL}version.json`, { cache: "no-store" });
    if (!response.ok) return null;

    const body = (await response.json()) as { build?: unknown } | null;
    return typeof body?.build === "string" && body.build !== "" ? body.build : null;
  } catch {
    return null;
  }
}
