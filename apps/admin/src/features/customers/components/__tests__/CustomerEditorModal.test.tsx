import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EMPTY_CUSTOMER_FORM } from "../../hooks/useCustomers";
import { CustomerEditorModal } from "../CustomerEditorModal";

/**
 * O cadastro do programa de fidelidade (01/10/2026): o que a modal confere
 * antes de mandar, e o que ela manda. As regras em si (telefone, CPF, faixa)
 * têm teste no `@workspace/core`; aqui o que importa é a modal usá-las.
 */
function renderModal(overrides: Partial<Parameters<typeof CustomerEditorModal>[0]> = {}) {
  const onSubmit = vi.fn();
  render(
    <CustomerEditorModal
      open
      onOpenChange={vi.fn()}
      editingId={null}
      initialForm={EMPTY_CUSTOMER_FORM}
      defaultAreaCode={44}
      defaultCity="Tapira"
      isSaving={false}
      onSubmit={onSubmit}
      {...overrides}
    />,
  );
  return { onSubmit };
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

/** O perfil que o cadastro NOVO exige, como no PDV. */
const pickProfile = () => {
  fireEvent.click(screen.getByRole("radio", { name: "Feminino" }));
  fireEvent.click(screen.getByRole("radio", { name: "25–34" }));
};

const openMore = () => fireEvent.click(screen.getByRole("button", { name: /Mais dados/ }));

describe("CustomerEditorModal", () => {
  it("exige o telefone ou o CPF, e diz no campo", () => {
    const { onSubmit } = renderModal();

    type("Nome", "Ana do salão");
    fireEvent.click(screen.getByRole("button", { name: "Salvar cliente" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(/Informe o telefone ou o CPF/)).toBeTruthy();
  });

  it("manda o telefone com o DDD padrão, o CPF só com dígitos e a cidade da loja", () => {
    const { onSubmit } = renderModal();

    type("Nome", " Ana do salão ");
    type("Telefone", "99876-4321");
    pickProfile();
    openMore();
    type("CPF", "52998224725");
    fireEvent.click(screen.getByRole("button", { name: "Salvar cliente" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Ana do salão",
        phone: "44998764321",
        document: "52998224725",
        city: "Tapira",
        gender: 1,
        ageRange: 3,
        birthDate: null,
      }),
    );
  });

  it("mostra o DDD aplicado ao sair do telefone e marca o campo como preenchido", () => {
    renderModal();
    const phone = screen.getByLabelText("Telefone");

    type("Telefone", "99876-4321");
    fireEvent.blur(phone);

    expect((phone as HTMLInputElement).value).toBe("(44) 99876-4321");
    expect(phone.className).toContain("border-emerald-500");
    expect(screen.getByLabelText("Nome").className).not.toContain("border-emerald-500");
  });

  it("recusa o CPF com dígito verificador errado", () => {
    const { onSubmit } = renderModal();

    type("Nome", "Ana");
    pickProfile();
    openMore();
    type("CPF", "529.982.247-24");
    fireEvent.click(screen.getByRole("button", { name: "Salvar cliente" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(/CPF inválido/)).toBeTruthy();
  });

  it("com o nascimento, a faixa de idade sai dele", () => {
    const { onSubmit } = renderModal();

    type("Nome", "Ana");
    type("Telefone", "44998764321");
    fireEvent.click(screen.getByRole("radio", { name: "Feminino" }));
    openMore();
    type("Nascimento", "01011950");
    expect((screen.getByLabelText("Nascimento") as HTMLInputElement).value).toBe("01/01/1950");
    expect(screen.getByText("Calculada pelo nascimento.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Salvar cliente" }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ birthDate: "1950-01-01", ageRange: 6 }));
  });

  it("na edição, não troca a cidade gravada pela da loja", () => {
    const { onSubmit } = renderModal({
      editingId: 7,
      initialForm: { ...EMPTY_CUSTOMER_FORM, name: "Bia", phone: "(44) 99876-4321", city: "" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Salvar cliente" }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ city: null, phone: "44998764321" }));
  });

  it("cadastro novo pede só o essencial: o resto fica recolhido em Mais dados", () => {
    renderModal();

    expect(screen.getByLabelText("Nome")).toBeTruthy();
    expect(screen.getByLabelText("Telefone")).toBeTruthy();
    expect(screen.queryByLabelText("CPF")).toBeNull();
    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(screen.getByRole("button", { name: /Mais dados/ }).getAttribute("aria-expanded")).toBe("false");
  });

  it("cadastro novo exige o sexo e a faixa de idade, como no PDV", () => {
    const { onSubmit } = renderModal();

    type("Nome", "Ana");
    type("Telefone", "44998764321");
    fireEvent.click(screen.getByRole("button", { name: "Salvar cliente" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Marque o sexo.")).toBeTruthy();
    expect(screen.getByText("Marque a faixa de idade.")).toBeTruthy();
  });

  it("o erro do CPF abre Mais dados sozinho, para aparecer", () => {
    renderModal();

    type("Nome", "Ana");
    pickProfile();
    openMore();
    type("CPF", "529.982.247-24");
    openMore();
    expect(screen.queryByLabelText("CPF")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Salvar cliente" }));

    expect(screen.getByText(/CPF inválido/)).toBeTruthy();
  });

  it("na edição, o perfil não é obrigatório e Mais dados abre quando há o que mostrar", () => {
    const { onSubmit } = renderModal({
      editingId: 7,
      initialForm: {
        ...EMPTY_CUSTOMER_FORM,
        name: "Bia",
        phone: "(44) 99876-4321",
        email: "bia@exemplo.com",
      },
    });

    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("bia@exemplo.com");
    fireEvent.click(screen.getByRole("button", { name: "Salvar cliente" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ gender: 0, ageRange: 0, email: "bia@exemplo.com" }),
    );
  });
});
