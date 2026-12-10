// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  MAX_SKIPPED,
  addSkipped,
  loadDepartment,
  loadSkippedGroups,
  saveDepartment,
  saveSkippedGroups,
} from "../skipped-groups";
import { stockCountGroupFromSearch, stockCountPathname } from "../../stock-count-route";

afterEach(() => localStorage.clear());

describe("pulados da conferência", () => {
  it("valem só no dia: amanhã o produto volta à fila", () => {
    const hoje = new Date(2026, 11, 10, 9, 0);
    saveSkippedGroups([4, 8], hoje);

    expect(loadSkippedGroups(new Date(2026, 11, 10, 18, 30))).toEqual([4, 8]);
    expect(loadSkippedGroups(new Date(2026, 11, 11, 8, 0))).toEqual([]);
  });

  it("lixo no armazenamento vira lista vazia, e id inválido é descartado", () => {
    localStorage.setItem("uaus.admin.conferencia.pulados", "{quebrado");
    expect(loadSkippedGroups()).toEqual([]);

    const hoje = new Date(2026, 11, 10);
    localStorage.setItem(
      "uaus.admin.conferencia.pulados",
      JSON.stringify({ day: "2026-12-10", ids: [3, -1, "x", 2.5, 9] }),
    );
    expect(loadSkippedGroups(hoje)).toEqual([3, 9]);
  });

  it("pular de novo não repete, e o teto derruba os mais antigos", () => {
    expect(addSkipped([1, 2, 3], 2)).toEqual([1, 3, 2]);

    const cheia = Array.from({ length: MAX_SKIPPED }, (_, index) => index + 1);
    const depois = addSkipped(cheia, 9999);
    expect(depois).toHaveLength(MAX_SKIPPED);
    expect(depois[0]).toBe(2);
    expect(depois.at(-1)).toBe(9999);
  });
});

describe("departamento do 'onde estou'", () => {
  it("guarda e limpa a escolha", () => {
    saveDepartment(3);
    expect(loadDepartment()).toBe(3);

    saveDepartment(null);
    expect(loadDepartment()).toBeNull();
  });
});

describe("rota da conferência", () => {
  it("abre no cartão do produto pelo ?produto=", () => {
    expect(stockCountPathname(851)).toBe("/estoque/conferencia?produto=851");
    expect(stockCountPathname(null)).toBe("/estoque/conferencia");
    expect(stockCountPathname(0)).toBe("/estoque/conferencia");
  });

  it("lixo no parâmetro não fixa produto nenhum", () => {
    expect(stockCountGroupFromSearch("?produto=851")).toBe(851);
    expect(stockCountGroupFromSearch("produto=abc")).toBeNull();
    expect(stockCountGroupFromSearch("produto=-2")).toBeNull();
    expect(stockCountGroupFromSearch("")).toBeNull();
  });
});
