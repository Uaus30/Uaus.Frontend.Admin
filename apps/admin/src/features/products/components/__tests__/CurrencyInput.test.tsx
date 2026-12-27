import * as React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CurrencyInput } from "../CurrencyInput";

afterEach(cleanup);

/** O campo num formulário de verdade: o valor mora no estado de quem o usa. */
function Formulario({
  inicial,
  allowFormula,
  onSave,
}: {
  inicial: number;
  allowFormula?: boolean;
  onSave: (value: number) => void;
}) {
  const [value, setValue] = React.useState(inicial);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(value);
      }}
    >
      <CurrencyInput id="valor" value={value} onChange={setValue} allowFormula={allowFormula} />
      <output>{value}</output>
    </form>
  );
}

const campo = () => screen.getByRole("textbox") as HTMLInputElement;

function digitar(texto: string) {
  // O campo troca de elemento ao ganhar o foco: por isso ele é procurado de novo.
  act(() => campo().focus());
  fireEvent.change(campo(), { target: { value: texto } });
}

describe("CurrencyInput", () => {
  it.each([
    ["1.234,56", 1234.56],
    ["1.500", 1500],
    ["12.5", 12.5],
    ["12,5", 12.5],
    ["10.50", 10.5],
    ["0,125", 0.125],
    ["0.125", 0.125],
    ["", 0],
  ])("digitado %s, entrega %s ao sair do campo", (texto, esperado) => {
    // Até 26/12/2026 o ponto virava vírgula na hora: "1.500" entregava 1,5.
    render(<Formulario inicial={7} onSave={vi.fn()} />);

    digitar(texto);
    fireEvent.blur(campo());

    expect(screen.getByRole("status").textContent).toBe(String(esperado));
  });

  it("o Enter entrega o que está digitado antes de o formulário ser enviado", () => {
    // O Enter envia o formulário sem tirar o foco do campo. Entregando só no blur,
    // a entrada de estoque gravava o preço ANTERIOR.
    const onSave = vi.fn();
    render(<Formulario inicial={10} onSave={onSave} />);

    digitar("12,90");
    // `true`: a tecla não é cancelada, e o navegador envia o formulário em seguida.
    expect(fireEvent.keyDown(campo(), { key: "Enter" })).toBe(true);
    fireEvent.submit(campo().closest("form")!);

    expect(onSave).toHaveBeenCalledWith(12.9);
  });

  it("na conta, o primeiro Enter resolve e não envia", () => {
    render(<Formulario inicial={10} allowFormula onSave={vi.fn()} />);

    digitar("=17,99*2");
    expect(fireEvent.keyDown(campo(), { key: "Enter" })).toBe(false);

    expect(screen.getByRole("status").textContent).toBe("35.98");
  });

  it("conta que não fecha mantém o valor de antes", () => {
    render(<Formulario inicial={10} allowFormula onSave={vi.fn()} />);

    digitar("=17,99*");
    fireEvent.blur(campo());

    expect(screen.getByRole("status").textContent).toBe("10");
  });
});
