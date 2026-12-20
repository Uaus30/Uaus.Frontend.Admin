import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PURCHASE_FUNDING_SOURCE } from "@workspace/api-client-react";
import { PurchaseFundingField } from "../PurchaseFundingField";

describe("PurchaseFundingField", () => {
  it("o rótulo ocupa só o próprio texto: clicar no vazio ao lado não abre a lista", () => {
    // O jsdom não mede largura; o que dá para proteger é a classe que a limita.
    // De ponta a ponta, o `htmlFor` fazia a linha inteira abrir o "Pago com".
    render(
      <PurchaseFundingField
        fundingSource={PURCHASE_FUNDING_SOURCE.Cash}
        fundingPartnerId=""
        partners={[]}
        onSourceChange={vi.fn()}
        onPartnerChange={vi.fn()}
        readOnly={false}
      />,
    );

    expect(screen.getByText("Pago com").className.split(" ")).toContain("w-fit");
    expect(screen.getByLabelText("Pago com").id).toBe("purchase-funding-source");
  });
});
