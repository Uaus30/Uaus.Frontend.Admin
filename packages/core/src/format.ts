/**
 * Datas.
 *
 * Regra do módulo: data de calendário (competência, dia da venda, filtro de
 * período) NUNCA passa por `toISOString()`. Esse método converte para UTC, e
 * no Brasil isso joga o dia para trás em qualquer horário antes das 21h —
 * "hoje" vira "ontem" no filtro.
 */

/**
 * Data e hora no formato pt-BR — "15/08/2026 14:30".
 *
 * @param dateString Data ISO vinda da API.
 */
export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * Só a data, no formato pt-BR — "15/08/2026".
 *
 * @param dateString Data ISO vinda da API.
 */
export function formatShortDate(dateString: string): string {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

/**
 * Chave de data "yyyy-MM-dd" no fuso LOCAL, para mandar à API como filtro.
 *
 * Use esta função no lugar de `date.toISOString().slice(0, 10)`: o `toISOString`
 * converte para UTC, então às 20h de 15/08 em São Paulo ele devolve "2026-08-15"
 * mas às 22h devolve "2026-08-16" — o relatório do dia passa a incluir o dia
 * seguinte e a excluir horas do próprio dia.
 *
 * @param date Data a converter.
 */
export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * O dia de calendário de uma data da API — `"2026-12-10T14:32:10"` vira
 * `"2026-12-10"`.
 *
 * A API manda a hora de Brasília sem fuso declarado. Lida com `new Date()`, ela
 * seria interpretada no fuso do APARELHO, e perto da meia-noite o dia mudaria
 * (armadilha 8 do CLAUDE.md). O dia está escrito na string: basta lê-lo.
 *
 * @returns `null` quando a string não começa por uma data `yyyy-MM-dd`.
 */
export function apiDateKey(value: string | null | undefined): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "");
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

/** "dd/mm" de uma data da API, sem passar pelo fuso do aparelho. Vazio quando inválida. */
export function formatApiDayMonth(value: string | null | undefined): string {
  const key = apiDateKey(value);
  return key ? `${key.slice(8, 10)}/${key.slice(5, 7)}` : "";
}

/**
 * Dias de calendário desde uma data da API até hoje — 0 é hoje, 1 é ontem.
 *
 * Conta DIAS, não períodos de 24 h: a contagem das 18h de ontem tem "1 dia" às
 * 9h de hoje, que é como a pessoa fala.
 *
 * @param today Hoje, no fuso do aparelho (`toDateKey`). Parâmetro para o teste.
 * @returns `null` quando a data é inválida.
 */
export function daysSinceApiDate(value: string | null | undefined, today: Date = new Date()): number | null {
  const key = apiDateKey(value);
  if (!key) return null;
  const toUtcDay = (dateKey: string) => {
    const [year, month, day] = dateKey.split("-").map(Number);
    return Date.UTC(year!, month! - 1, day!);
  };
  return Math.round((toUtcDay(toDateKey(today)) - toUtcDay(key)) / 86_400_000);
}

/**
 * "hoje", "há 1 dia", "há 12 dias" — para o resultado de {@link daysSinceApiDate}.
 * Vazio quando não há data; dia no futuro (relógio do aparelho atrasado) vira "hoje".
 */
export function formatDaysAgo(days: number | null): string {
  if (days === null) return "";
  if (days <= 0) return "hoje";
  return `há ${days} ${days === 1 ? "dia" : "dias"}`;
}

/**
 * Data e hora no formato que a API espera: horário local da loja, **sem**
 * indicador de fuso — `2026-07-25T17:34:12`.
 *
 * `toISOString()` devolveria UTC (`...T20:34:12Z`), e o backend grava a hora que
 * recebe como horário local: a venda das 17h34 apareceria no painel como 20h34.
 * Toda data do sistema segue esta convenção (ver `ToBrasiliaTime` no backend).
 *
 * O formato também é lexicograficamente ordenável, que é como a fila offline
 * ordena as vendas e como a vigência de uma promoção é conferida
 * (`isPromotionInWindow`), e `new Date()` o interpreta como horário local ao ler
 * de volta — sem fuso declarado, a especificação manda tratar como local.
 *
 * Morava no PDV (`services/sales.service.ts`, que ainda o reexporta) e subiu
 * para cá em 05/10/2026, quando o admin passou a conferir a vigência das
 * promoções — a armadilha 5 do CLAUDE.md pedia exatamente isso, e não uma cópia.
 *
 * @param date Momento a formatar. Por padrão, agora.
 */
export function toLocalTimestamp(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");

  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

/**
 * Data e hora como a API as devolve: horário de Brasília SEM fuso declarado
 * (`2026-10-05T14:32:10`, às vezes com fração de segundo) — a convenção de
 * `toLocalTimestamp` e de toda data gravada pelo backend.
 */
const API_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

/**
 * Data e hora completas no formato pt-BR no fuso horário de Brasília (UTC-3) — "15/08/2026 às 14:30:00".
 *
 * Instante com fuso declarado (`...Z`, `...-03:00`, `Date`, timestamp numérico) é
 * convertido para `America/Sao_Paulo`. String SEM fuso é a data da API e já está
 * no horário de Brasília: sai como veio. Lida pelo `new Date()`, ela seria tomada
 * como hora do APARELHO e a conversão deslocaria o relógio em qualquer máquina
 * fora de Brasília — o fato das 14h32 aparecia às 11h32 no CI (UTC) e às 15h32
 * num celular em Manaus. Por isso ela é lida e escrita em UTC: nenhum fuso entra
 * no caminho e a hora de parede passa intacta.
 *
 * @param dateInput Instância de Date, string ISO ou timestamp numérico.
 */
export function formatBrasiliaDateTime(dateInput: Date | string | number): string {
  const wallClock = typeof dateInput === "string" && API_TIMESTAMP.test(dateInput);
  const date = typeof dateInput === "object" ? dateInput : new Date(wallClock ? `${dateInput}Z` : dateInput);
  if (Number.isNaN(date.getTime())) return "";

  const formatter = new Intl.DateTimeFormat("pt-BR", {
    timeZone: wallClock ? "UTC" : "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const partMap: Record<string, string> = {};
  for (const part of parts) {
    partMap[part.type] = part.value;
  }

  const { day, month, year, hour, minute, second } = partMap;
  if (!day || !month || !year || !hour || !minute || !second) return "";

  return `${day}/${month}/${year} às ${hour}:${minute}:${second}`;
}

/**
 * Formata o rótulo de versão do sistema (ex: "Versão 1.8.9").
 *
 * A versão em si é derivada da contagem de commits no build, em
 * `scripts/version-from-commits.js` — 189 commits viram `1.8.9`. Aqui só entra
 * o rótulo: esta função não interpreta nem reescreve os campos, senão a tela
 * passaria a exibir um número diferente do que está gravado no package.json.
 *
 * @param version String da versão (ex: "1.8.9" ou "v1.8.9").
 */
export function formatVersion(version?: string): string {
  return `Versão ${versionNumber(version)}`;
}

/**
 * Só o número da versão, sem o rótulo (ex: "1.8.9").
 *
 * Existe para a tela que já escreve "Versão" por conta própria — o menu do PDV
 * põe o rótulo à esquerda e o número à direita, em outra cor. Sem isto, ela
 * repetiria a palavra ("VERSÃO  Versão 2.3.1") ou recortaria o prefixo na mão,
 * e a normalização do "v" inicial passaria a ter duas implementações.
 *
 * @param version String da versão (ex: "1.8.9" ou "v1.8.9").
 */
export function versionNumber(version?: string): string {
  if (!version) return "0.0.0";
  return version.startsWith("v") ? version.slice(1) : version;
}

/**
 * Formata o texto descritivo de atualização do sistema com fuso de Brasília.
 * Ex: "Atualizado em 22/08/2026 às 12:45:12".
 *
 * @param timestamp Data/hora da compilação ou deploy.
 */
export function formatUpdatedAt(timestamp?: string | Date | number): string {
  if (!timestamp) return "";
  const formatted = formatBrasiliaDateTime(timestamp);
  if (!formatted) return "";
  return `Atualizado em ${formatted}`;
}
