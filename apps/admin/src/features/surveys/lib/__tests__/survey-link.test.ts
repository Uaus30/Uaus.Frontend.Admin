import { describe, expect, it } from "vitest";
import { surveySiteUrl } from "../survey-link";

describe("surveySiteUrl", () => {
  it.each([
    ["admin.uaus.com.br", "", "https://uaus.com.br/pesquisa"],
    ["admin-dev.uaus.com.br", "", "https://loja-dev.uaus.com.br/pesquisa"],
    ["localhost", "5173", "http://localhost:5175/pesquisa"],
  ])("%s aponta para o site do mesmo ambiente", (hostname, port, expected) => {
    expect(surveySiteUrl("/pesquisa", { hostname, port })).toBe(expected);
  });

  it("leva o caminho da pesquisa, cada uma com o seu", () => {
    expect(surveySiteUrl("/pesquisa/uaus-mais", { hostname: "admin.uaus.com.br", port: "" })).toBe(
      "https://uaus.com.br/pesquisa/uaus-mais",
    );
  });

  it("host desconhecido não inventa endereço", () => {
    expect(surveySiteUrl("/pesquisa", { hostname: "front-admin-abc.vercel.app", port: "" })).toBeNull();
  });
});
