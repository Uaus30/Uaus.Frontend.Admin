import * as React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AmountInput } from "../amount-input";

afterEach(cleanup);

const campo = () => screen.getByLabelText("Valor") as HTMLInputElement;

describe("AmountInput", () => {
  it("é campo de texto: o numérico do navegador leria 1.500 como 1,5", () => {
    render(<AmountInput aria-label="Valor" />);

    expect(campo().type).toBe("text");
    expect(campo().inputMode).toBe("decimal");
    expect(campo().placeholder).toBe("0,00");
  });

  it("controlado, entrega o texto digitado sem as letras", () => {
    function Formulario() {
      const [valor, setValor] = React.useState("");
      return <AmountInput aria-label="Valor" value={valor} onChange={(e) => setValor(e.target.value)} />;
    }
    render(<Formulario />);

    fireEvent.change(campo(), { target: { value: "1.500,00" } });
    expect(campo().value).toBe("1.500,00");

    fireEvent.change(campo(), { target: { value: "12abc" } });
    expect(campo().value).toBe("12");
  });

  it("não controlado (o cadastro de fornecedor lê por ref), filtra do mesmo jeito", () => {
    const ref = React.createRef<HTMLInputElement>();
    render(<AmountInput aria-label="Valor" ref={ref} defaultValue="900" />);

    fireEvent.change(campo(), { target: { value: "2.000 reais" } });

    expect(ref.current?.value).toBe("2.000");
  });
});
