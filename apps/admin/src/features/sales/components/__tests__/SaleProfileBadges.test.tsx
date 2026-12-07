import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { describeObservedProfile } from "../../lib/observed-profile";
import { SaleProfileBadges } from "../SaleProfileBadges";

describe("describeObservedProfile", () => {
  it("junta sexo e faixa anotados no caixa", () => {
    expect(describeObservedProfile({ customerId: null, observedGender: 1, observedAgeRange: 3 })).toBe(
      "Feminino · 35–59",
    );
  });

  it("aceita o enum pelo nome, como a API pode mandar", () => {
    expect(
      describeObservedProfile({ customerId: null, observedGender: "Male", observedAgeRange: "From18To34" }),
    ).toBe("Masculino · 18–34");
  });

  it("só um dos dois anotado: mostra o que tem", () => {
    expect(describeObservedProfile({ customerId: null, observedGender: 0, observedAgeRange: 4 })).toBe("60+");
  });

  it("nada anotado, ou campos omitidos pela API: nada a mostrar", () => {
    expect(describeObservedProfile({ customerId: null, observedGender: 0, observedAgeRange: 0 })).toBeNull();
    expect(describeObservedProfile({ customerId: null })).toBeNull();
  });

  it("venda com cliente vale pela ficha: a anotação que sobrou da reedição não aparece", () => {
    expect(describeObservedProfile({ customerId: 5, observedGender: 1, observedAgeRange: 2 })).toBeNull();
  });
});

describe("SaleProfileBadges", () => {
  it("primeira compra e perfil anotado viram selos", () => {
    render(
      <SaleProfileBadges
        sale={{ customerId: null, firstPurchase: true, observedGender: 1, observedAgeRange: 2 }}
      />,
    );

    expect(screen.getByText("1ª compra")).toBeTruthy();
    expect(screen.getByText("Feminino · 18–34").getAttribute("title")).toBe("Perfil anotado no caixa");
  });

  it("cliente de volta (não é a primeira compra) e sem anotação: nenhum selo", () => {
    const { container } = render(<SaleProfileBadges sale={{ customerId: 3, firstPurchase: false }} />);

    expect(container.innerHTML).toBe("");
  });
});
