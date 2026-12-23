import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { usePdvStore } from "@/stores/use-pdv-store";
import { EditingSaleStatus } from "../editing-sale-status";

describe("EditingSaleStatus", () => {
  beforeEach(() => usePdvStore.getState().cancelSale());

  it("não mostra nada numa venda nova", () => {
    render(<EditingSaleStatus />);

    expect(screen.queryByText(/Editando/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Sair da edição" })).toBeNull();
  });

  it.each(["badge", "strip"] as const)("sai da edição com o carrinho vazio (%s)", (variant) => {
    usePdvStore.getState().loadSaleForEditing(42, [], 3);
    render(<EditingSaleStatus variant={variant} />);

    fireEvent.click(screen.getByRole("button", { name: "Sair da edição" }));
    // Pergunta antes: as alterações se perdem.
    expect(screen.getByText(/alterações feitas na venda #42/)).toBeTruthy();
    expect(usePdvStore.getState().editingSaleId).toBe(42);

    fireEvent.click(screen.getByRole("button", { name: "Sair da edição" }));

    expect(usePdvStore.getState()).toMatchObject({ editingSaleId: null, globalDiscount: 0, status: "IDLE" });
    expect(screen.queryByText(/Editando/)).toBeNull();
  });

  it.each(["Sair da edição", "Continuar editando"])(
    "devolve o cursor à busca depois da pergunta (%s)",
    async (answer) => {
      // O Radix não devolve o foco sem DialogTrigger: o próximo bipe cairia no body.
      usePdvStore.getState().loadSaleForEditing(42, [], 0);
      render(
        <>
          <input aria-label="busca" />
          <EditingSaleStatus onClosed={() => screen.getByLabelText("busca").focus()} />
        </>,
      );

      fireEvent.click(screen.getByRole("button", { name: "Sair da edição" }));
      fireEvent.click(screen.getByRole("button", { name: answer }));

      await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("busca")));
    },
  );

  it("continua editando quando o operador desiste de sair", () => {
    usePdvStore.getState().loadSaleForEditing(42, [], 0);
    render(<EditingSaleStatus />);

    fireEvent.click(screen.getByRole("button", { name: "Sair da edição" }));
    fireEvent.click(screen.getByRole("button", { name: "Continuar editando" }));

    expect(usePdvStore.getState().editingSaleId).toBe(42);
  });
});
