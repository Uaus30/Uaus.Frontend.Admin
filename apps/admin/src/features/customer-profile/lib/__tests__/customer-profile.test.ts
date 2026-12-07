import { describe, expect, it } from "vitest";
import { CUSTOMER_GENDER_LABEL } from "@workspace/api-client-react";
import { dayLabel, newCustomersSeries, percentOf, periodFor, sliceRows } from "../customer-profile";

describe("periodFor", () => {
  const today = new Date(2026, 11, 6, 22, 30); // 22h30: depois das 21h o UTC já é amanhã

  it("o padrão é o mês corrente até hoje, no relógio da loja", () => {
    expect(periodFor("this-month", today)).toEqual({ from: "2026-12-01", to: "2026-12-06" });
  });

  it("mês passado vai do dia 1 ao último dia", () => {
    expect(periodFor("last-month", today)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
  });

  it("janeiro: o mês passado é dezembro do ano anterior", () => {
    expect(periodFor("last-month", new Date(2027, 0, 10))).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });

  it("30 e 90 dias contam hoje", () => {
    expect(periodFor("30-days", today)).toEqual({ from: "2026-11-07", to: "2026-12-06" });
    expect(periodFor("90-days", today)).toEqual({ from: "2026-09-08", to: "2026-12-06" });
  });
});

describe("percentOf", () => {
  it("arredonda", () => {
    expect(percentOf(2, 3)).toBe("67%");
  });

  it("sem base, traço em vez de 0%", () => {
    expect(percentOf(0, 0)).toBe("—");
  });
});

describe("sliceRows", () => {
  it("põe rótulo e manda o 'sem perfil' para o fim", () => {
    const rows = sliceRows(
      [
        { code: 0, observedSales: 5, registeredSales: 1, revenue: 60, averageTicket: 10 },
        { code: 1, observedSales: 3, registeredSales: 2, revenue: 150, averageTicket: 30 },
        { code: 2, observedSales: 1, registeredSales: 0, revenue: 20, averageTicket: 20 },
      ],
      CUSTOMER_GENDER_LABEL,
      "Sem anotação",
    );

    expect(rows.map((row) => row.label)).toEqual(["Feminino", "Masculino", "Sem anotação"]);
    expect(rows[0]).toMatchObject({ observed: 3, registered: 2, revenue: 150, averageTicket: 30 });
  });

  it("código que o front não conhece não some", () => {
    const [row] = sliceRows(
      [{ code: 9, observedSales: 1, registeredSales: 0, revenue: 5, averageTicket: 5 }],
      CUSTOMER_GENDER_LABEL,
      "Sem anotação",
    );
    expect(row.label).toBe("Código 9");
  });
});

describe("newCustomersSeries", () => {
  it("separa quem saiu com cadastro de quem saiu sem", () => {
    expect(
      newCustomersSeries([{ date: "2026-12-05", sales: 9, newCustomers: 3, newCustomersIdentified: 1 }]),
    ).toEqual([{ date: "2026-12-05", identified: 1, anonymous: 2 }]);
  });
});

describe("dayLabel", () => {
  it("dia e mês", () => {
    expect(dayLabel("2026-12-06")).toBe("06/12");
  });
});
