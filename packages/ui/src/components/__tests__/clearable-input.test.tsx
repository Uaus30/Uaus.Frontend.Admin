import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ClearableInput } from "../clearable-input";
import { Command, CommandInput } from "../command";

afterEach(() => cleanup());

function Field(props: { disabled?: boolean; onCleared?: () => void }) {
  const [value, setValue] = useState("");
  return (
    <ClearableInput
      aria-label="Buscar"
      value={value}
      disabled={props.disabled}
      onChange={(event) => setValue(event.target.value)}
      onClear={() => {
        setValue("");
        props.onCleared?.();
      }}
    />
  );
}

const botao = () => screen.queryByRole("button", { name: "Limpar busca" });

describe("ClearableInput", () => {
  it("o x só aparece com texto, limpa e devolve o foco ao campo", () => {
    const onCleared = vi.fn();
    render(<Field onCleared={onCleared} />);
    const campo = screen.getByLabelText("Buscar") as HTMLInputElement;
    expect(botao()).toBeNull();

    fireEvent.change(campo, { target: { value: "caneca" } });
    fireEvent.click(botao()!);

    expect(campo.value).toBe("");
    expect(onCleared).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(campo);
    expect(botao()).toBeNull();
  });

  /**
   * A lupa das telas é `absolute` e vem antes do campo: invólucro ou campo
   * posicionado passa por cima dela. O jsdom não pinta, então o que se confere
   * são as classes.
   */
  it("não posiciona o invólucro nem o campo, para a lupa da tela continuar à vista", () => {
    const { container } = render(
      <ClearableInput aria-label="Buscar" value="copo" onChange={vi.fn()} onClear={vi.fn()} />,
    );
    const wrapper = container.firstElementChild!;

    for (const element of [wrapper, screen.getByLabelText("Buscar"), botao()!]) {
      expect(element.className).not.toMatch(/(^| )(relative|absolute|z-\d+)( |$)/);
    }
  });

  it("campo desabilitado não oferece limpar", () => {
    render(<ClearableInput aria-label="Buscar" value="caneca" disabled readOnly onClear={vi.fn()} />);

    expect(botao()).toBeNull();
  });
});

describe("CommandInput", () => {
  function Picker({ onKeyDown }: { onKeyDown: () => void }) {
    const [value, setValue] = useState("copo");
    return (
      <Command onKeyDown={onKeyDown}>
        <CommandInput value={value} onValueChange={setValue} placeholder="Buscar produto..." />
      </Command>
    );
  }

  it("limpa o termo e mantém o foco; o Enter no x não chega à lista", () => {
    const onKeyDown = vi.fn();
    render(<Picker onKeyDown={onKeyDown} />);
    const campo = screen.getByPlaceholderText("Buscar produto...") as HTMLInputElement;

    fireEvent.keyDown(botao()!, { key: "Enter" });
    expect(onKeyDown).not.toHaveBeenCalled();

    fireEvent.click(botao()!);
    expect(campo.value).toBe("");
    expect(document.activeElement).toBe(campo);
  });
});
