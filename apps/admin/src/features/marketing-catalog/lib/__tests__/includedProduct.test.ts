import { describe, expect, it } from "vitest";
import { CATALOG_THEME, type CatalogSelectionDto } from "@workspace/api-client-react";
import { catalogForProductPath, includedProductFromSearch } from "../../catalog-route";
import { includedBlocker } from "../includedProduct";
import type { CatalogThemeOption } from "../themes";

/** O produto que a "Sugestão inteligente" manda para o catálogo (25/12/2026). */

const POTE = { productGroupId: 7, name: "POTE OVAL" };

const theme = (code: number) => ({ key: String(code), theme: code }) as CatalogThemeOption;
const GENERAL = theme(CATALOG_THEME.General);
const UAUS_PLUS = theme(CATALOG_THEME.UausPlus);

function selectionWith(isUausPlus = false): CatalogSelectionDto {
  return {
    items: [
      {
        role: "New",
        isUausPlus,
        product: {
          productGroupId: 7,
          name: "POTE OVAL",
          price: 10,
          hasVariations: false,
          categoryName: "Cozinha",
          tags: [],
        },
      },
    ],
    unavailable: [],
  };
}

describe("o produto na URL", () => {
  it("vai e volta, com acento e símbolo no nome", () => {
    const path = catalogForProductPath(7, " Boné & Cia 100% ");

    expect(includedProductFromSearch(path.split("?")[1])).toEqual({
      productGroupId: 7,
      name: "Boné & Cia 100%",
    });
  });

  it("sem produto, ou com lixo no lugar do id, a tela abre como pelo menu", () => {
    for (const search of ["", "produto=", "produto=abc", "produto=0", "produto=-3", "produto=1.5"]) {
      expect(includedProductFromSearch(search)).toBeNull();
    }
  });

  it("sem o nome ainda vale: quem manda é o id", () => {
    expect(includedProductFromSearch("produto=7")?.productGroupId).toBe(7);
  });
});

describe("includedBlocker", () => {
  it("quem pode entrar não barra", () => {
    expect(includedBlocker(POTE, selectionWith(), GENERAL)).toBeNull();
  });

  it("quem não pode entrar barra, com o motivo", () => {
    const refused = { items: [], unavailable: [{ productGroupId: 7, reason: "NotOnSite" }] };

    expect(includedBlocker(POTE, refused, GENERAL)).toBe("POTE OVAL não pode entrar: fora do site.");
  });

  it("a Uaus+ só entra no tema dela, e só ela: o cabeçalho dos outros diz Máximo 30", () => {
    const plus = selectionWith(true);

    expect(includedBlocker(POTE, plus, UAUS_PLUS)).toBeNull();
    expect(includedBlocker(POTE, plus, GENERAL)).toMatch(/só entra no tema Uaus\+/);
    expect(includedBlocker(POTE, selectionWith(), UAUS_PLUS)).toMatch(/não é da linha Uaus\+/);
  });
});
