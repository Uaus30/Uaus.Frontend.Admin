import { describe, expect, it } from "vitest";
import { describeVoucherRedemption, type VoucherRedemption } from "./voucher";

describe("describeVoucherRedemption", () => {
  const natal = (overrides: Partial<VoucherRedemption> = {}): VoucherRedemption => ({
    from: "2027-01-01T00:00:00",
    until: "2027-02-28T23:59:59",
    minimum: 30,
    ...overrides,
  });

  it("o Natal de 2026: de janeiro a fevereiro, em compras a partir de R$ 30", () => {
    expect(describeVoucherRedemption(natal())).toEqual({
      period: "Para usar de 01/01 a 28/02/2027",
      // O Intl põe espaço não separável depois do "R$": a tela não quebra a linha ali.
      condition: "Na próxima compra a partir de R$ 30,00",
    });
  });

  it("prazo que atravessa o ano diz os dois anos", () => {
    expect(describeVoucherRedemption(natal({ from: "2026-12-15T00:00:00" })).period).toBe(
      "Para usar de 15/12/2026 a 28/02/2027",
    );
  });

  it("cupom sem fim: só o começo", () => {
    expect(describeVoucherRedemption(natal({ until: null })).period).toBe("Para usar a partir de 01/01/2027");
  });

  it("cupom sem mínimo (ou mínimo zero): qualquer valor", () => {
    expect(describeVoucherRedemption(natal({ minimum: null })).condition).toBe(
      "Na próxima compra, de qualquer valor",
    );
    expect(describeVoucherRedemption(natal({ minimum: 0 })).condition).toBe(
      "Na próxima compra, de qualquer valor",
    );
  });

  it("sem cupom do vale: não promete prazo nem valor", () => {
    expect(describeVoucherRedemption({ from: null, until: null, minimum: null })).toEqual({
      period: null,
      condition: "Na próxima compra",
    });
  });

  it("a data da API, sem fuso, sai igual em qualquer fuso do aparelho", () => {
    // Armadilha 8 do CLAUDE.md: o CI roda em UTC, o celular pode estar fora de Brasília.
    const original = process.env.TZ;
    try {
      for (const zone of ["UTC", "America/Sao_Paulo", "Asia/Tokyo"]) {
        process.env.TZ = zone;
        expect(describeVoucherRedemption(natal()).period).toBe("Para usar de 01/01 a 28/02/2027");
      }
    } finally {
      process.env.TZ = original;
    }
  });
});
