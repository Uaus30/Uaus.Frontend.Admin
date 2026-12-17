/**
 * O endereço da pesquisa no site, para o dono copiar e mandar no grupo
 * (17/12/2026).
 *
 * Segue o ambiente do admin, como o link do PDV (`lib/pdv-links.ts`): o
 * `admin-dev` aponta para a loja de dev. Um endereço fixo de produção faria o
 * teste em dev gravar resposta de mentira na pesquisa de verdade. Host
 * desconhecido devolve `null`, e a tela esconde os botões. O caminho vem da API
 * (`sitePath`): cada pesquisa do site tem o próprio endereço.
 */
export function surveySiteUrl(
  sitePath: string,
  location: Pick<Location, "hostname" | "port"> = window.location,
): string | null {
  if (location.hostname === "admin.uaus.com.br") return `https://uaus.com.br${sitePath}`;
  if (location.hostname === "admin-dev.uaus.com.br") return `https://loja-dev.uaus.com.br${sitePath}`;
  if (location.port === "5173") return `http://${location.hostname}:5175${sitePath}`;
  return null;
}
