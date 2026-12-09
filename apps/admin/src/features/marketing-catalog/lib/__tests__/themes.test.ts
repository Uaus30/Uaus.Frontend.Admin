import { describe, expect, it } from "vitest";
import type { CatalogThemeDto } from "@workspace/api-client-react";
import { buildThemeOptions, DEFAULT_THEME_KEY, describeProductCount, themeLabel } from "../themes";

/** A lista como a API manda: enum pelo nome, campos de departamento só no tema dele. */
const fromApi: CatalogThemeDto[] = [
  { theme: "General", products: 608, productsWithLargePhoto: 304 },
  { theme: "NewsAndOffers", products: 22, productsWithLargePhoto: 11 },
  { theme: "BestSellers", products: 128, productsWithLargePhoto: 64 },
  { theme: "Finds", products: 285, productsWithLargePhoto: 142 },
  {
    theme: "Department",
    departmentId: 7,
    departmentName: "Brinquedos",
    products: 82,
    productsWithLargePhoto: 41,
  },
  {
    theme: "Department",
    departmentId: 3,
    departmentName: "Cozinha",
    products: 199,
    productsWithLargePhoto: 99,
  },
];

describe("buildThemeOptions", () => {
  it("monta os quatro temas fixos e um por departamento, na ordem da API", () => {
    const options = buildThemeOptions(fromApi);

    expect(options.map((option) => option.label)).toEqual([
      "Geral (mistura inteligente)",
      "Novidades e promoções",
      "Mais vendidos",
      "Achados",
      "Brinquedos",
      "Cozinha",
    ]);
  });

  it("o título sugerido do departamento é o nome dele", () => {
    const cozinha = buildThemeOptions(fromApi).find((option) => option.label === "Cozinha");

    expect(cozinha).toEqual({
      key: "5:3",
      theme: 5,
      departmentId: 3,
      label: "Cozinha",
      title: "Cozinha",
      products: 199,
      productsWithLargePhoto: 99,
    });
  });

  it("cada opção tem chave própria, inclusive os departamentos entre si", () => {
    const keys = buildThemeOptions(fromApi).map((option) => option.key);

    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(DEFAULT_THEME_KEY);
  });

  it("o tema geral leva um título de vitrine, e não o rótulo do seletor", () => {
    const geral = buildThemeOptions(fromApi)[0];

    expect(geral.title).toBe("Promoções e Novidades");
    expect(geral.departmentId).toBeUndefined();
  });

  it("tema que esta versão da tela não conhece fica de fora", () => {
    const options = buildThemeOptions([
      { theme: "Sazonal", products: 9, productsWithLargePhoto: 4 },
      ...fromApi,
    ]);

    expect(options).toHaveLength(6);
  });

  it("departamento sem id ou sem nome não vira opção sem rótulo", () => {
    const options = buildThemeOptions([
      { theme: "Department", products: 9, productsWithLargePhoto: 4 },
      { theme: "Department", departmentId: 4, products: 9, productsWithLargePhoto: 4 },
    ]);

    expect(options).toEqual([]);
  });

  it("tema sem produto continua na lista — quem o desabilita é a tela", () => {
    const options = buildThemeOptions([{ theme: "NewsAndOffers", products: 0, productsWithLargePhoto: 0 }]);

    expect(options).toHaveLength(1);
    expect(options[0].products).toBe(0);
  });

  it("Novidades, Reposição e Natal (05/11/2026) têm rótulo e título, na ordem da API", () => {
    const options = buildThemeOptions([
      { theme: "NewArrivals", products: 14, productsWithLargePhoto: 9 },
      { theme: "Restock", products: 6, productsWithLargePhoto: 2 },
      { theme: "Christmas", products: 0, productsWithLargePhoto: 0 },
    ]);

    expect(options.map(({ key, label, title, products }) => ({ key, label, title, products }))).toEqual([
      { key: "10", label: "Novidades", title: "Novidades", products: 14 },
      { key: "9", label: "Reposição", title: "Reposição", products: 6 },
      // Fora da época o Natal fica zerado, e continua na lista.
      { key: "8", label: "Natal", title: "Natal", products: 0 },
    ]);
  });

  it("Uaus+ (09/12/2026) tem rótulo próprio, e o título sugerido não repete o nome que está na arte", () => {
    const options = buildThemeOptions([{ theme: "UausPlus", products: 24, productsWithLargePhoto: 20 }]);

    expect(options).toEqual([
      {
        key: "11",
        theme: 11,
        label: "Uaus+",
        title: "Super Novidades",
        products: 24,
        productsWithLargePhoto: 20,
      },
    ]);
  });
});

describe("themeLabel", () => {
  it("o histórico dá nome aos temas novos, e não 'Tema'", () => {
    expect(themeLabel("Christmas")).toBe("Natal");
    expect(themeLabel("Restock")).toBe("Reposição");
    expect(themeLabel("NewArrivals")).toBe("Novidades");
    expect(themeLabel("NewsAndOffers")).toBe("Novidades e promoções");
    expect(themeLabel("UausPlus")).toBe("Uaus+");
  });
});

describe("describeProductCount", () => {
  it("concorda o plural", () => {
    expect(describeProductCount(0)).toBe("0 produtos");
    expect(describeProductCount(1)).toBe("1 produto");
    expect(describeProductCount(22)).toBe("22 produtos");
  });
});
