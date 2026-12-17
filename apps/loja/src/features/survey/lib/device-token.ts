/**
 * O código secreto deste aparelho para uma pesquisa (17/12/2026): é o que faz
 * "um preenchimento por aparelho" e o que deixa a pessoa mudar a própria
 * resposta depois. Fica só no navegador dela; a API o trata como chave.
 *
 * É um freio para o uso normal, não uma tranca: outro navegador, aba anônima ou
 * dados limpos abrem um formulário novo. Impedir isso pediria nome ou telefone,
 * e a pesquisa promete não pedir.
 */
const tokenKey = (surveyKey: string) => `uaus-pesquisa-${surveyKey}`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O código gravado, ou `null` (nunca respondeu, armazenamento bloqueado ou valor estragado). */
export function readDeviceToken(surveyKey: string): string | null {
  try {
    const stored = window.localStorage.getItem(tokenKey(surveyKey));
    return stored && UUID.test(stored) ? stored : null;
  } catch {
    return null;
  }
}

/** Guarda o código. Armazenamento bloqueado não impede responder: só não dá para mudar depois. */
export function saveDeviceToken(surveyKey: string, token: string): void {
  try {
    window.localStorage.setItem(tokenKey(surveyKey), token);
  } catch {
    // Modo privado estrito: a resposta vai, o aparelho só não lembra dela.
  }
}

/**
 * UUID v4. O `randomUUID` não existe em navegador antigo (Safari antes do 15.4),
 * e no grupo há celular de toda idade; o `getRandomValues` existe em todos.
 */
export function createDeviceToken(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
