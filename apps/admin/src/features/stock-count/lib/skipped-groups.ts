import { toDateKey } from "@workspace/core";

/**
 * O "Pular" da conferência (10/12/2026): o produto sai da fila até amanhã.
 *
 * Mora no APARELHO, e não no servidor: é a preferência de quem está contando
 * ("esse está no alto, conto depois"), não um dado da loja. Duas pessoas
 * contando ao mesmo tempo não devem pular uma pela outra. Vira a lista
 * `excludeGroupIds` da fila.
 *
 * Sem `localStorage` (navegação privada, armazenamento cheio), o pulo vale
 * enquanto a tela estiver aberta.
 */
const STORAGE_KEY = "uaus.admin.conferencia.pulados";

/** O servidor aceita até 500; mais do que isso, os mais antigos caem. */
export const MAX_SKIPPED = 500;

interface StoredSkips {
  day: string;
  ids: number[];
}

/** Os pulados de HOJE. Os de outro dia e o lixo no armazenamento viram lista vazia. */
export function loadSkippedGroups(today: Date = new Date()): number[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (typeof raw !== "object" || raw === null) return [];
    const stored = raw as Partial<StoredSkips>;
    if (stored.day !== toDateKey(today) || !Array.isArray(stored.ids)) return [];
    return stored.ids.filter((id): id is number => Number.isInteger(id) && id > 0);
  } catch {
    return [];
  }
}

/** Grava os pulados de hoje. Falha de armazenamento é ignorada: o estado em memória segue. */
export function saveSkippedGroups(ids: number[], today: Date = new Date()): void {
  try {
    const stored: StoredSkips = { day: toDateKey(today), ids: ids.slice(-MAX_SKIPPED) };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // Sem armazenamento: o pulo vale enquanto a tela estiver aberta.
  }
}

/** Acrescenta um pulado, sem repetir e sem passar do teto. */
export function addSkipped(ids: number[], groupId: number): number[] {
  return [...ids.filter((id) => id !== groupId), groupId].slice(-MAX_SKIPPED);
}

/** O departamento escolhido no "onde estou" — também é do aparelho. */
const DEPARTMENT_KEY = "uaus.admin.conferencia.departamento";

export function loadDepartment(): number | null {
  try {
    const value = Number(localStorage.getItem(DEPARTMENT_KEY));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function saveDepartment(departmentId: number | null): void {
  try {
    if (departmentId === null) localStorage.removeItem(DEPARTMENT_KEY);
    else localStorage.setItem(DEPARTMENT_KEY, String(departmentId));
  } catch {
    // Sem armazenamento: a escolha vale enquanto a tela estiver aberta.
  }
}
