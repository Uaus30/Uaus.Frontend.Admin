import { describe, expect, it } from "vitest";
import {
  promotionCreateForProductPathname,
  promotionProductFromSearch,
  promotionScreenFromPathname,
} from "../../promotion-route";

describe("promotionCreateForProductPathname — o 'Cadastrar promoção' do menu do produto", () => {
  it("leva ao cadastro novo com o id e o nome do produto na URL", () => {
    const path = promotionCreateForProductPathname(42, "Pote Redondo 500 ml");
    const [pathname, search] = path.split("?");

    expect(pathname).toBe("/marketing/promocoes/nova");
    expect(promotionScreenFromPathname(pathname)).toEqual({ kind: "nova" });
    expect(promotionProductFromSearch(`?${search}`)).toEqual({ id: 42, name: "Pote Redondo 500 ml" });
  });

  it("codifica o nome: & e # no nome do produto não quebram a URL", () => {
    const path = promotionCreateForProductPathname(7, "Copo & Taça #2");

    expect(promotionProductFromSearch(path.slice(path.indexOf("?")))).toEqual({
      id: 7,
      name: "Copo & Taça #2",
    });
  });

  it("sem nome, só o id vai na URL", () => {
    expect(promotionCreateForProductPathname(5)).toBe("/marketing/promocoes/nova?produto=5");
  });
});

describe("promotionProductFromSearch", () => {
  it("ignora id inválido na barra de endereços", () => {
    expect(promotionProductFromSearch("?produto=abc")).toBeUndefined();
    expect(promotionProductFromSearch("?produto=0")).toBeUndefined();
    expect(promotionProductFromSearch("?produto=-3")).toBeUndefined();
    expect(promotionProductFromSearch("?produto=1.5")).toBeUndefined();
    expect(promotionProductFromSearch("")).toBeUndefined();
  });

  it("aceita o id sem nome", () => {
    expect(promotionProductFromSearch("?produto=9")).toEqual({ id: 9, name: "" });
  });
});
