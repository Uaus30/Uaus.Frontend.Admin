import { describe, expect, it } from "vitest";
import type { SaleDto } from "@workspace/api-client-react";
import { countIdentifiedSales } from "../identified-sales";

const sale = (
  customerId: number | null,
  paymentStatus: string | number = "Paid",
  extra: Partial<SaleDto> = {},
) => ({ id: 1, customerId, paymentStatus, ...extra }) as unknown as SaleDto;

const ZERO = { total: 0, identified: 0, anonymous: 0, observed: 0, firstPurchases: 0, vouchersHandedOut: 0 };

describe("countIdentifiedSales", () => {
  it("conta as vendas com cliente sobre as vendas do período", () => {
    expect(countIdentifiedSales([sale(7), sale(null), sale(9), sale(null)])).toMatchObject({
      identified: 2,
      anonymous: 2,
      total: 4,
    });
  });

  it("venda cancelada não conta em nada, nem com cliente, perfil, primeira compra ou vale", () => {
    const cancelled = sale(null, "Cancelled", {
      observedGender: "Female",
      observedAgeRange: "From18To34",
      firstPurchase: true,
      voucherHandedOutAt: "2026-12-06T10:00:00",
    });
    expect(countIdentifiedSales([sale(7, "Cancelled"), cancelled, sale(null, 5), sale(3)])).toEqual({
      ...ZERO,
      identified: 1,
      total: 1,
    });
  });

  it("perfil anotado exige sexo e idade, em nome ou em número", () => {
    const counts = countIdentifiedSales([
      sale(null, "Paid", { observedGender: "Female", observedAgeRange: "From35To59" }),
      sale(null, "Paid", { observedGender: 2, observedAgeRange: 4 }),
      sale(null, "Paid", { observedGender: "Male", observedAgeRange: "NotObserved" }),
      sale(null, "Paid", { observedGender: "NotInformed", observedAgeRange: "UpTo17" }),
      // O campo que a API omite por ser o padrão não é perfil.
      sale(null),
    ]);
    expect(counts.observed).toBe(2);
    expect(counts.anonymous).toBe(5);
  });

  it("perfil anotado só conta na venda sem cliente", () => {
    const counts = countIdentifiedSales([sale(7, "Paid", { observedGender: 1, observedAgeRange: 2 })]);
    expect(counts.observed).toBe(0);
  });

  it("conta a primeira compra só quando foi respondida que sim", () => {
    const counts = countIdentifiedSales([
      sale(null, "Paid", { firstPurchase: true }),
      sale(7, "Paid", { firstPurchase: true }),
      sale(null, "Paid", { firstPurchase: false }),
      sale(null, "Paid", { firstPurchase: null }),
      sale(null),
    ]);
    expect(counts.firstPurchases).toBe(2);
  });

  it("conta os vales de volta entregues", () => {
    const counts = countIdentifiedSales([
      sale(null, "Paid", { voucherHandedOutAt: "2026-12-06T10:00:00" }),
      sale(7, "Paid", { voucherHandedOutAt: "2026-12-06T11:00:00" }),
      sale(null, "Paid", { voucherHandedOutAt: null }),
    ]);
    expect(counts.vouchersHandedOut).toBe(2);
  });

  it("sem vendas, tudo zero", () => {
    expect(countIdentifiedSales([])).toEqual(ZERO);
  });
});
