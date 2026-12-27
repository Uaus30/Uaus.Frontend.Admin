import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { clickLikeBrowser } from "@/test/click-like-browser";
import { keepScannerFocus } from "./scanner-focus";

describe("keepScannerFocus", () => {
  it("leva o cursor de volta ao campo do leitor, de onde quer que ele esteja", () => {
    const onBlur = vi.fn();
    const onClick = vi.fn();
    render(
      <>
        <input aria-label="busca" data-scanner-field />
        <input aria-label="preço" onBlur={onBlur} />
        <button onMouseDown={keepScannerFocus} onClick={onClick}>
          +
        </button>
      </>,
    );
    screen.getByLabelText("preço").focus();

    clickLikeBrowser(screen.getByRole("button"));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByLabelText("busca"));
    // O preço digitado na linha é aplicado quando o campo perde o cursor.
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it("dentro de um diálogo, o campo é o do diálogo, e não a busca de trás", () => {
    render(
      <>
        <input aria-label="busca" data-scanner-field />
        <div role="dialog">
          <input aria-label="produto da baixa" data-scanner-field />
          <button onMouseDown={keepScannerFocus}>+</button>
        </div>
      </>,
    );

    clickLikeBrowser(screen.getByRole("button"));

    expect(document.activeElement).toBe(screen.getByLabelText("produto da baixa"));
  });

  it("no celular, sem campo marcado, o clique segue o caminho normal", () => {
    render(
      <>
        <input aria-label="busca" />
        <button onMouseDown={keepScannerFocus}>+</button>
      </>,
    );
    screen.getByLabelText("busca").focus();

    clickLikeBrowser(screen.getByRole("button"));

    expect(document.activeElement).toBe(screen.getByRole("button"));
  });
});
