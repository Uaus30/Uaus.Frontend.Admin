import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CustomerQuickForm, type QuickFormPrefill } from "../customer-quick-form";

function renderForm(prefill: QuickFormPrefill = {}) {
  const onSubmit = vi.fn();
  render(
    <CustomerQuickForm
      prefill={prefill}
      defaultAreaCode={44}
      defaultCity="Tapira"
      isSaving={false}
      onSubmit={onSubmit}
      onBack={vi.fn()}
    />,
  );
  return { onSubmit };
}

const submit = () => fireEvent.click(screen.getByRole("button", { name: /Cadastrar e usar na venda/ }));
const radio = (group: string, name: string) =>
  fireEvent.click(within(screen.getByRole("radiogroup", { name: group })).getByRole("radio", { name }));
const more = () => screen.getByRole("button", { name: /Mais dados/ });

describe("cadastro rápido no caixa", () => {
  it("à vista só os quatro campos; o resto fica em Mais dados, recolhido", () => {
    renderForm();

    expect(screen.getByLabelText("Nome")).toBeTruthy();
    expect(screen.getByLabelText("Telefone")).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: "Sexo" })).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: "Faixa de idade" })).toBeTruthy();
    expect(screen.queryByLabelText("CPF")).toBeNull();
    expect(more().getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(more());
    expect(screen.getByLabelText("CPF")).toBeTruthy();
    expect((screen.getByLabelText("Cidade") as HTMLInputElement).value).toBe("Tapira");
  });

  it("sexo e faixa de idade são obrigatórios", () => {
    const { onSubmit } = renderForm({ name: "Ana", phone: "99876-4321" });

    submit();

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Marque o sexo.")).toBeTruthy();
    expect(screen.getByText("Marque a faixa de idade.")).toBeTruthy();
  });

  it("com os quatro, cadastra com o perfil e o DDD da loja", () => {
    const { onSubmit } = renderForm({ name: "Ana", phone: "99876-4321" });

    radio("Sexo", "Feminino");
    radio("Faixa de idade", "25–34");
    submit();

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Ana", phone: "44998764321", gender: 1, city: "Tapira" }),
    );
    expect(onSubmit.mock.calls[0][0].ageRange).toBeGreaterThan(0);
  });

  it("o nascimento já dá a faixa de idade", () => {
    const { onSubmit } = renderForm({ name: "Ana", phone: "99876-4321" });
    radio("Sexo", "Feminino");
    fireEvent.click(more());
    fireEvent.change(screen.getByLabelText("Nascimento"), { target: { value: "10/05/1990" } });

    submit();

    expect(screen.queryByText("Marque a faixa de idade.")).toBeNull();
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ birthDate: "1990-05-10" });
    expect(onSubmit.mock.calls[0][0].ageRange).toBeGreaterThan(0);
  });

  it("sem telefone e sem CPF, pede um dos dois e aponta o CPF em Mais dados", () => {
    const { onSubmit } = renderForm({ name: "Ana" });
    radio("Sexo", "Feminino");
    radio("Faixa de idade", "25–34");

    submit();

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(/Informe o telefone ou o CPF/)).toBeTruthy();
  });

  it("CPF vindo da busca: Mais dados já abre, com o CPF à vista", () => {
    renderForm({ document: "52998224725" });

    expect(more().getAttribute("aria-expanded")).toBe("true");
    expect((screen.getByLabelText("CPF") as HTMLInputElement).value).toBe("529.982.247-25");
  });

  it("CPF inválido em Mais dados recolhido: abre para mostrar o erro", () => {
    renderForm({ name: "Ana", phone: "99876-4321" });
    fireEvent.click(more());
    fireEvent.change(screen.getByLabelText("CPF"), { target: { value: "111.111.111-12" } });
    fireEvent.click(more());
    expect(screen.queryByLabelText("CPF")).toBeNull();
    radio("Sexo", "Feminino");
    radio("Faixa de idade", "25–34");

    submit();

    expect(screen.getByText(/CPF inválido/)).toBeTruthy();
  });
});
