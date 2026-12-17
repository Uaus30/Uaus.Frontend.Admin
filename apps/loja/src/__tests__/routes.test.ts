import { describe, expect, it } from "vitest";
import { isBareRoute, NAV_LINKS, SURVEY_ROUTE, surveyPath } from "../routes";

describe("rota da pesquisa", () => {
  it("ocupa a tela inteira, com ou sem barra no fim", () => {
    expect(isBareRoute(SURVEY_ROUTE)).toBe(true);
    expect(isBareRoute(`${SURVEY_ROUTE}/`)).toBe(true);
    expect(isBareRoute(surveyPath("uaus-mais"))).toBe(true);
    expect(isBareRoute("/pesquisas")).toBe(false);
    expect(isBareRoute("/")).toBe(false);
    expect(isBareRoute("/produtos")).toBe(false);
  });

  it("fica fora do menu: só chega quem recebeu o link", () => {
    expect(NAV_LINKS.map((link) => link.path)).toEqual(["/", "/produtos", "/contato"]);
  });
});
