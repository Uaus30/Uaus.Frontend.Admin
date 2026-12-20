import { describe, expect, it } from "vitest";
import { lastSoldLabel } from "../recent-products";

describe("lastSoldLabel", () => {
  const today = "2026-12-20";
  const yesterday = "2026-12-19";

  it("diz 'hoje' com a hora que a API mandou, sem deslocar o fuso", () => {
    expect(lastSoldLabel("2026-12-20T14:32:10", today, yesterday)).toBe("hoje 14:32");
  });

  it("diz 'ontem' para o dia anterior", () => {
    expect(lastSoldLabel("2026-12-19T18:05:00", today, yesterday)).toBe("ontem 18:05");
  });

  it("usa dia/mês nos dias mais antigos", () => {
    expect(lastSoldLabel("2026-12-17T09:40:59", today, yesterday)).toBe("17/12 09:40");
  });

  it("não quebra com data inválida", () => {
    expect(lastSoldLabel("", today, yesterday)).toBe("");
  });

  it("não depende do fuso do aparelho", () => {
    const original = process.env.TZ;
    process.env.TZ = "Asia/Tokyo";
    try {
      expect(lastSoldLabel("2026-12-20T23:50:00", today, yesterday)).toBe("hoje 23:50");
    } finally {
      process.env.TZ = original;
    }
  });
});
