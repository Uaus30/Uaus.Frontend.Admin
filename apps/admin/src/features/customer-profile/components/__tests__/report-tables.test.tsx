import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OperatorFillTable } from "../OperatorFillTable";
import { ProfileSliceTable } from "../ProfileSliceTable";
import { VoucherTable } from "../VoucherTable";

/** O `Intl` separa o "R$" do número com espaço que não quebra. */
const brl = (text: string) => text.replace(" ", " ");

describe("ProfileSliceTable", () => {
  it("fatia sem venda nenhuma não inventa valor médio", () => {
    render(
      <ProfileSliceTable
        title="Sexo"
        description="d"
        rows={[
          { code: 1, label: "Feminino", observed: 3, registered: 1, revenue: 160, averageTicket: 40 },
          { code: 2, label: "Masculino", observed: 0, registered: 0, revenue: 0, averageTicket: 0 },
        ]}
      />,
    );

    expect(screen.getByText("Masculino").closest("tr")?.textContent).toContain("—");
    expect(screen.getByText("Feminino").closest("tr")?.textContent).toContain(brl("R$ 40,00"));
  });
});

describe("VoucherTable", () => {
  it("sem campanha com vale: aponta onde configurar", () => {
    render(<VoucherTable vouchers={[]} />);

    expect(screen.getByText(/Marketing › Campanhas/)).toBeTruthy();
  });

  it("campanha que deixou de ter valor de vale (campo omitido) mostra traço, não R$ 0", () => {
    render(
      <VoucherTable
        vouchers={[
          {
            campaignId: 2,
            campaignName: "NATAL2026",
            handedOut: 4,
            redeemed: 0,
            redeemedDiscount: 0,
            coupons: [],
          },
        ]}
      />,
    );

    expect(screen.getByText("NATAL2026").closest("tr")?.children[1]?.textContent).toBe("—");
    expect(screen.getByText("Nenhum cupom da campanha usado no período.")).toBeTruthy();
  });

  it("cada cupom da campanha tem a sua linha: o vale não se mistura com o cupom de rua", () => {
    render(
      <VoucherTable
        vouchers={[
          {
            campaignId: 2,
            campaignName: "Natal",
            voucherValue: 5,
            handedOut: 40,
            redeemed: 37,
            redeemedDiscount: 185,
            coupons: [
              { code: "NATAL2026", redeemed: 25, redeemedDiscount: 125 },
              { code: "VOLTA5", redeemed: 12, redeemedDiscount: 60 },
            ],
          },
        ]}
      />,
    );

    const volta = screen.getByText("Cupom VOLTA5").closest("tr")?.textContent;
    expect(volta).toContain("12");
    expect(volta).toContain(brl("R$ 60,00"));
    expect(screen.getByText("Cupom NATAL2026").closest("tr")?.textContent).toContain("25");
    expect(screen.queryByText("37")).toBeNull();
  });
});

describe("OperatorFillTable", () => {
  it("operador sem venda sem cliente: percentual é traço, não 0%", () => {
    render(
      <OperatorFillTable
        operators={[
          {
            name: "Cris",
            sales: 2,
            salesWithoutCustomer: 0,
            observedProfiles: 0,
            newCustomers: 0,
            vouchersHandedOut: 0,
          },
        ]}
      />,
    );

    expect(screen.getByText("Cris").closest("tr")?.textContent).toContain("(—)");
  });
});
