import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route, Router, Switch, useLocation } from "wouter";
import { useDebounce } from "@workspace/ui";
import { screenHistory } from "@/lib/screen-history";
import { settleHistory as settle } from "@/lib/__tests__/settle-history";
import { usePageInRange, useScreenPage, useScreenState } from "../use-screen-state";

/**
 * Voltar para a tela como ela estava (23/12/2026). Histórico de verdade do jsdom,
 * como em `screen-history.test.tsx`: o que se prova aqui é QUAL tela recebe de volta
 * QUAL valor.
 */

async function pressBack() {
  act(() => window.history.back());
  await settle();
}

async function click(name: string) {
  fireEvent.click(screen.getByText(name));
  await settle();
}

/** O debounce da listagem. */
const waitDebounce = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

async function type(text: string) {
  fireEvent.change(screen.getByLabelText("busca"), { target: { value: text } });
  await waitDebounce();
}

const shown = () => screen.getByTestId("estado").textContent;

function Menu() {
  const [, navigate] = useLocation();
  return (
    <>
      <button onClick={() => navigate("/vendas")}>menu vendas</button>
      <button onClick={() => navigate("/clientes")}>menu clientes</button>
      <button onClick={() => navigate("/vendas?dia=hoje")}>vendas de hoje</button>
      <button onClick={() => navigate("/vendas/7")}>abrir item</button>
      <button onClick={() => navigate(window.location.pathname, { replace: true })}>limpar endereço</button>
    </>
  );
}

let today = "segunda";
/** Cada consulta que a listagem faria. */
let queries: string[] = [];

/** A listagem do Admin: busca com debounce, filtro com valor do dia e página. */
function Listing({ name }: { name: string }) {
  const [search, setSearch] = useScreenState(`${name}.search`, "");
  const term = useDebounce(search, 5);
  const [day, setDay] = useScreenState(`${name}.day`, () => today);
  const [page, setPage] = useScreenPage(`${name}.page`, [term, day]);
  const [dialog, setDialog] = useState(false);
  queries.push(`${term}|${day}|${page}`);

  return (
    <div>
      <p data-testid="estado">{`${name}: "${term}", ${day}, página ${page}`}</p>
      <input aria-label="busca" value={search} onChange={(event) => setSearch(event.target.value)} />
      <button onClick={() => setPage((current) => current + 1)}>próxima</button>
      <button onClick={() => setDay("domingo")}>domingo</button>
      <button onClick={() => setDialog(!dialog)}>diálogo</button>
      <Menu />
    </div>
  );
}

function mount() {
  render(
    <Router aroundNav={screenHistory.aroundNav}>
      <Switch>
        {/* Uma rota só para a listagem e o item, como em Produtos e Promoções. */}
        <Route key="vendas" path="/vendas/:id?">
          <Listing name="vendas" />
        </Route>
        <Route key="clientes" path="/clientes">
          <Listing name="clientes" />
        </Route>
      </Switch>
    </Router>,
  );
}

beforeEach(async () => {
  today = "segunda";
  window.history.pushState(null, "", "/vendas");
  mount();
  await type("copo");
  await click("próxima");
  await click("próxima");
  expect(shown()).toBe('vendas: "copo", segunda, página 3');
});

afterEach(async () => {
  cleanup();
  await settle();
});

describe("useScreenState", () => {
  it("o voltar devolve a busca e a página de antes", async () => {
    await click("menu clientes");
    expect(shown()).toBe('clientes: "", segunda, página 1');

    queries = [];
    await pressBack();
    expect(shown()).toBe('vendas: "copo", segunda, página 3');
    // Nenhuma ida ao servidor pela página 1 no caminho.
    expect(new Set(queries)).toEqual(new Set(["copo|segunda|3"]));
  });

  it("o menu abre a tela limpa, e o voltar ainda encontra a filtrada", async () => {
    await click("menu clientes");
    await click("menu vendas");
    expect(shown()).toBe('vendas: "", segunda, página 1');

    await pressBack();
    await pressBack();
    expect(shown()).toBe('vendas: "copo", segunda, página 3');
  });

  it("avançar também devolve o que se deixou", async () => {
    await click("menu clientes");
    await type("ana");
    await pressBack();

    act(() => window.history.forward());
    await settle();
    expect(shown()).toBe('clientes: "ana", segunda, página 1');
  });

  it("não guarda o valor inicial que ninguém escolheu", async () => {
    await click("menu clientes");
    today = "terça";
    await pressBack();
    // A busca foi escolhida e volta; o dia era só o padrão, e o padrão agora é outro.
    expect(shown()).toContain('vendas: "copo", terça');
  });

  it("guarda o valor inicial depois de trocado", async () => {
    await click("domingo");
    await click("menu clientes");
    today = "terça";
    await pressBack();
    expect(shown()).toBe('vendas: "copo", domingo, página 1');
  });

  it("tocar no menu em que já se está e limpar o endereço não perdem nada", async () => {
    await click("menu vendas");
    await click("limpar endereço");
    await click("menu clientes");
    await pressBack();
    expect(shown()).toBe('vendas: "copo", segunda, página 3');
  });

  it("a página que continua montada leva os filtros para o item e os traz de volta", async () => {
    await click("abrir item");
    expect(window.location.pathname).toBe("/vendas/7");
    await pressBack();
    expect(shown()).toBe('vendas: "copo", segunda, página 3');
  });

  it("dois passos no mesmo endereço têm cada um o seu estado", async () => {
    await click("vendas de hoje");
    await type("prato");
    expect(shown()).toBe('vendas: "prato", segunda, página 1');

    await pressBack();
    await settle();
    expect(shown()).toContain('"copo"');
  });

  it("a tela deixada sem filtro volta sem filtro, e não com o da seguinte", async () => {
    await click("menu clientes");
    await click("menu vendas");
    await click("vendas de hoje");
    await type("prato");

    await pressBack();
    await waitDebounce();
    expect(shown()).toBe('vendas: "", segunda, página 1');
  });
});

describe("useScreenPage", () => {
  it("volta à página 1 quando o filtro muda, sem consultar a página velha com o filtro novo", async () => {
    queries = [];
    await click("domingo");
    expect(shown()).toBe('vendas: "copo", domingo, página 1');
    expect(queries.filter((query) => query.includes("domingo")).at(-1)).toBe("copo|domingo|1");
  });

  it("recomeça do 1 mesmo voltando ao filtro de antes", async () => {
    await type("prato");
    await type("copo");
    expect(shown()).toBe('vendas: "copo", segunda, página 1');
  });
});

describe("usePageInRange", () => {
  function Paged({ totalPages }: { totalPages?: number }) {
    const [page, setPage] = useState(3);
    usePageInRange(page, setPage, totalPages);
    return <p data-testid="página">{page}</p>;
  }
  const current = () => screen.getByTestId("página").textContent;

  it("recua para a última página que existe, só com a resposta em mãos", () => {
    const { rerender } = render(<Paged />);
    expect(current()).toBe("3");
    rerender(<Paged totalPages={3} />);
    expect(current()).toBe("3");
    rerender(<Paged totalPages={2} />);
    expect(current()).toBe("2");
  });

  it("lista que ficou vazia volta à página 1", () => {
    render(<Paged totalPages={0} />);
    expect(current()).toBe("1");
  });
});

describe("a recarga da página", () => {
  it("F5 e atualização automática mantêm os filtros da tela e das anteriores", async () => {
    await click("menu clientes");
    await type("ana");
    window.dispatchEvent(new Event("pagehide"));
    cleanup();

    // Os módulos nascem de novo; o histórico e o `sessionStorage` ficam.
    vi.resetModules();
    const { readScreenValue } = await import("@/lib/screen-state");
    const reloaded = await import("@/lib/screen-history");
    expect(readScreenValue(reloaded.screenHistory.getScreen(), "clientes.search")).toEqual({ value: "ana" });

    act(() => window.history.back());
    await settle();
    expect(readScreenValue(reloaded.screenHistory.getScreen(), "vendas.search")).toEqual({ value: "copo" });
  });
});
