import { describe, expect, it } from "vitest";
import { CATALOG_THEME } from "@workspace/api-client-react";
import { HEADER_ART, headerArtFor, headerVariantForTheme } from "../art";

describe("cabeçalho da peça", () => {
  it("só o tema Uaus+ (09/12/2026) foge do 'Máximo 30'", () => {
    expect(headerVariantForTheme(CATALOG_THEME.UausPlus)).toBe("uausPlus");

    for (const theme of [
      CATALOG_THEME.General,
      CATALOG_THEME.NewsAndOffers,
      CATALOG_THEME.NewArrivals,
      CATALOG_THEME.Restock,
      CATALOG_THEME.BestSellers,
      CATALOG_THEME.Finds,
      CATALOG_THEME.Christmas,
      CATALOG_THEME.Department,
      CATALOG_THEME.Custom,
      CATALOG_THEME.Spotlight,
    ]) {
      expect(headerVariantForTheme(theme)).toBe("standard");
    }
  });

  it("cada peça tem a arte Uaus+ do próprio tamanho, e o padrão continua o de sempre", () => {
    for (const kind of ["story", "feed", "page"] as const) {
      expect(headerArtFor(kind)).toBe(HEADER_ART[kind]);
      expect(headerArtFor(kind, "standard")).toBe(HEADER_ART[kind]);
      expect(headerArtFor(kind, "uausPlus")).toContain(`${kind}-header-uaus-mais`);
    }
  });
});
