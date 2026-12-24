import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BuyerAnswersForm } from "../buyer-answers";

function renderForm(overrides: Partial<Parameters<typeof BuyerAnswersForm>[0]> = {}) {
  const props = {
    value: { firstPurchase: true as boolean | null, gender: 2, ageRange: 2 },
    onChange: vi.fn(),
    genderOptions: [
      { value: 1, label: "Feminino" },
      { value: 2, label: "Masculino" },
    ],
    ageOptions: [
      { value: 2, label: "18–34" },
      { value: 3, label: "35–59" },
    ],
    hasCustomer: false,
    ...overrides,
  };
  render(<BuyerAnswersForm {...props} />);
  return props;
}

const checked = (name: string) => screen.getByRole("radio", { name }).getAttribute("aria-checked");

describe("BuyerAnswersForm", () => {
  it("mostra o que foi respondido e troca só a resposta tocada", () => {
    const props = renderForm();
    expect(checked("Primeira compra")).toBe("true");
    expect(checked("Masculino")).toBe("true");
    expect(checked("18–34")).toBe("true");

    fireEvent.click(screen.getByRole("radio", { name: "Já comprou aqui" }));

    expect(props.onChange).toHaveBeenCalledWith({ firstPurchase: false, gender: 2, ageRange: 2 });
  });

  it("a primeira compra não desmarca; o perfil, sim", () => {
    const props = renderForm();

    fireEvent.click(screen.getByRole("radio", { name: "Primeira compra" }));
    fireEvent.click(screen.getByRole("radio", { name: "Masculino" }));

    expect(props.onChange).toHaveBeenNthCalledWith(1, { firstPurchase: true, gender: 2, ageRange: 2 });
    expect(props.onChange).toHaveBeenNthCalledWith(2, { firstPurchase: true, gender: 0, ageRange: 2 });
  });

  it("sem resposta gravada, nada vem marcado e a tela diz isso", () => {
    renderForm({ value: { firstPurchase: null, gender: 0, ageRange: 0 } });
    // "Nulo" lido como "já comprou" gravaria uma resposta que ninguém deu.
    expect(checked("Já comprou aqui")).toBe("false");
    expect(screen.getByText("Não foi respondida nesta venda.")).toBeTruthy();
    expect(screen.getByText("Não foi marcado nesta venda.")).toBeTruthy();
  });

  it("com cliente identificado, o perfil não se marca aqui", () => {
    renderForm({ hasCustomer: true });
    expect(screen.queryByRole("radio", { name: "Feminino" })).toBeNull();
    expect(screen.getByText(/vêm do cadastro/)).toBeTruthy();
  });
});
