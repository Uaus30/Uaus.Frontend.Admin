import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Button } from "../button";

/**
 * O realce do botão (`hover-elevate`) põe `position: relative` nele. Até 25/12/2026 a
 * regra pesava mais que o `absolute` de quem o usa: o "x" de limpar a busca do Catálogo,
 * das Etiquetas e do Comparativo caía para baixo do campo e empurrava a lupa.
 *
 * O CSS mora em cada app, e o botão é daqui: o teste aplica a regra DE VERDADE dos dois
 * sobre o botão de verdade, com as utilidades do Tailwind declaradas antes, na ordem em
 * que o build as gera.
 */
function elevateRuleOf(app: string): string {
  const css = readFileSync(resolve(import.meta.dirname, `../../../../../apps/${app}/src/index.css`), "utf8");
  const rule = css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .match(/[^{}]*hover-elevate[^{}]*\{\s*position: relative;[^}]*\}/);
  if (!rule) throw new Error(`Regra do realce não encontrada no index.css do ${app}.`);
  return rule[0];
}

afterEach(() => {
  cleanup();
  document.head.querySelectorAll("style").forEach((style) => style.remove());
});

describe.each(["admin", "pdv"])("posição do botão no %s", (app) => {
  function renderWithCss(className: string) {
    const style = document.createElement("style");
    style.textContent = `.absolute { position: absolute; } .z-10 { z-index: 10; } ${elevateRuleOf(app)}`;
    document.head.append(style);
    render(<Button className={className}>limpar</Button>);
    return getComputedStyle(screen.getByRole("button"));
  }

  it("o `absolute` e o `z-10` de quem usa o botão vencem o realce", () => {
    const css = renderWithCss("absolute z-10");

    expect(css.position).toBe("absolute");
    expect(css.zIndex).toBe("10");
  });

  it("sem posição própria, o botão continua `relative`: é o que segura o realce dentro dele", () => {
    expect(renderWithCss("").position).toBe("relative");
  });
});
