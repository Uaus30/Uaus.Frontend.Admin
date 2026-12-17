/**
 * O endereço da pesquisa no site, para o dono copiar e mandar no grupo
 * (17/12/2026).
 *
 * Segue o ambiente do admin, como o link do PDV (`lib/pdv-links.ts`): o
 * `admin-dev` aponta para a loja de dev. Um endereço fixo de produção faria o
 * teste em dev gravar resposta de mentira na pesquisa de verdade. Host
 * desconhecido devolve `null`, e a tela esconde os botões.
 */
export function surveySiteUrl(
  location: Pick<Location, "hostname" | "port"> = window.location,
): string | null {
  const PATH = "/pesquisa";
  if (location.hostname === "admin.uaus.com.br") return `https://uaus.com.br${PATH}`;
  if (location.hostname === "admin-dev.uaus.com.br") return `https://loja-dev.uaus.com.br${PATH}`;
  if (location.port === "5173") return `http://${location.hostname}:5175${PATH}`;
  return null;
}
