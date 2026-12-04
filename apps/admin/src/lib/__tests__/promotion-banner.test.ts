import { describe, expect, it } from "vitest";
import {
  BANNER_MAX_COPIES,
  BANNER_NAME_FONT_PT,
  bannerNameFits,
  bannerNameLineCount,
  bannerNameStyle,
  bannerTitleOf,
  clampBannerCopies,
} from "../promotion-banner";

describe("bannerTitleOf", () => {
  it("campo vazio ou só espaços volta para 'PROMOÇÃO'; o digitado vai como está", () => {
    expect(bannerTitleOf("")).toBe("PROMOÇÃO");
    expect(bannerTitleOf("   ")).toBe("PROMOÇÃO");
    expect(bannerTitleOf(" Oferta ")).toBe("Oferta");
  });
});

describe("clampBannerCopies", () => {
  it("campo vazio, zero e bobagem viram 1; fração arredonda para baixo; acima do teto, o teto", () => {
    expect(clampBannerCopies(0)).toBe(1);
    expect(clampBannerCopies(Number.NaN)).toBe(1);
    expect(clampBannerCopies(-3)).toBe(1);
    expect(clampBannerCopies(2.7)).toBe(2);
    expect(clampBannerCopies(99)).toBe(BANNER_MAX_COPIES);
  });
});

describe("bannerNameStyle", () => {
  it("um corpo só, em duas linhas, para o nome curto e o longo", () => {
    // Pedido do dono (20/10/2026): o mesmo tamanho com uma ou duas linhas.
    for (const nome of [
      "COPO AMERICANO",
      "NOME DO PRODUTO COMPLETO",
      "CONJUNTO DE POTES DE VIDRO HERMETICO 3 PECAS",
    ]) {
      expect(bannerNameStyle(nome)).toEqual({ fontSizePt: BANNER_NAME_FONT_PT, lines: 2 });
    }
  });

  it("só a palavra que sozinha não cabe numa linha encolhe", () => {
    expect(bannerNameStyle("DESENGORDURANTE CONCENTRADO")).toEqual({ fontSizePt: 15, lines: 2 });
    expect(bannerNameStyle("SUPERDESENGORDURANTEPLUS")).toEqual({ fontSizePt: 12, lines: 2 });
  });
});

describe("bannerNameLineCount e bannerNameFits", () => {
  // Régua de mentira: 4mm por caractere, ~21 por linha nos 84,7mm.
  const regua = (texto: string) => texto.length * 4;

  it("quebra entre as palavras, como o papel", () => {
    expect(bannerNameLineCount("COPO AMERICANO", regua)).toBe(1);
    expect(bannerNameLineCount("ESMALTE RISQUE CREMOSO", regua)).toBe(2);
    expect(bannerNameLineCount("", regua)).toBe(0);
  });

  it("nome de 37 caracteres que quebra em três não cabe (revisão de 20/10/2026)", () => {
    // "FORMA REDONDA" / "ANTIADERENTE PRETA" / "24CM": o tamanho sumiria.
    expect(bannerNameLineCount("FORMA REDONDA ANTIADERENTE PRETA 24CM", regua)).toBe(3);
    expect(bannerNameFits("FORMA REDONDA ANTIADERENTE PRETA 24CM", regua)).toBe(false);
    expect(bannerNameFits("FORMA REDONDA ANTIADERENTE 24CM", regua)).toBe(true);
  });

  it("a palavra que sozinha passa da linha é medida no corpo menor em que ela sai", () => {
    // 24 letras encolhem para 12pt (309 / 24): na escala dela, cabe.
    expect(bannerNameFits("SUPERDESENGORDURANTEPLUS", regua)).toBe(true);
    expect(bannerNameLineCount("SUPERDESENGORDURANTEPLUS", regua)).toBe(2);
  });
});
