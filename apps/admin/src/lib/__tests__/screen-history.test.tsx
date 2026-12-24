import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route, Router, Switch, useLocation } from "wouter";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  OverlayBackProvider,
} from "@workspace/ui";
import { BackLink } from "@/components/back-link";
import { screenHistory } from "../screen-history";
import { settleHistory as settle } from "./settle-history";

/**
 * O voltar do celular no Admin (23/12/2026). Os testes usam o histórico de verdade
 * do jsdom: o defeito que o dono viu — o voltar pulava a listagem e caía na Início
 * — morava justamente na conta de entradas, que um dublê esconderia.
 */

async function pressBack() {
  act(() => window.history.back());
  await settle();
}

async function click(name: string) {
  fireEvent.click(screen.getByText(name));
  await settle();
}

const here = () => `${window.location.pathname}${window.location.search}`;
const dialogs = () => screen.queryAllByRole("dialog", { hidden: true }).map((node) => node.textContent);

function SimpleDialog({ title, open, onClose, children }: DialogTestProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>-</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}
type DialogTestProps = { title: string; open: boolean; onClose: () => void; children?: React.ReactNode };

/** A listagem, com os jeitos de abrir e fechar diálogo que as telas do Admin têm. */
function ListScreen() {
  const [, navigate] = useLocation();
  const [first, setFirst] = useState(false);
  const [second, setSecond] = useState(false);
  const [form, setForm] = useState(false);
  const [discard, setDiscard] = useState(false);

  return (
    <div>
      <p>tela: lista</p>
      <button onClick={() => setFirst(true)}>abrir</button>
      <button onClick={() => setForm(true)}>abrir formulário</button>
      <button onClick={() => navigate("/lista")}>menu lista</button>

      <SimpleDialog title="Primeiro" open={first} onClose={() => setFirst(false)}>
        <button onClick={() => setFirst(false)}>fechar</button>
        <button onClick={() => setSecond(true)}>empilhar</button>
        <button
          onClick={() => {
            setFirst(false);
            setSecond(true);
          }}
        >
          trocar
        </button>
        <button
          onClick={() => {
            setFirst(false);
            navigate("/detalhe");
          }}
        >
          fechar e navegar
        </button>
        <button onClick={() => navigate("/detalhe")}>navegar</button>
        <button onClick={() => window.history.replaceState(null, "", "/lista?item=7")}>mudar endereço</button>
      </SimpleDialog>
      <SimpleDialog title="Segundo" open={second} onClose={() => setSecond(false)} />

      {/* Com algo digitado, fechar pergunta antes — como em Compras. */}
      <SimpleDialog title="Formulário" open={form} onClose={() => setDiscard(true)} />
      <SimpleDialog title="Descartar?" open={discard} onClose={() => setDiscard(false)}>
        <button
          onClick={() => {
            setDiscard(false);
            setForm(false);
          }}
        >
          descartar
        </button>
      </SimpleDialog>

      <Dialog>
        <DialogTrigger>abrir ajuda</DialogTrigger>
        <DialogContent>
          <DialogTitle>Ajuda</DialogTitle>
          <DialogDescription>-</DialogDescription>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DetailScreen() {
  const [, navigate] = useLocation();
  return (
    <div>
      <p>tela: detalhe</p>
      <button onClick={() => screenHistory.goBack(() => navigate("/lista"))}>voltar</button>
      <BackLink href="/lista">voltar à lista</BackLink>
    </div>
  );
}

function HomeScreen() {
  const [, navigate] = useLocation();
  return (
    <div>
      <p>tela: início</p>
      <button onClick={() => navigate("/lista")}>ir para a lista</button>
      <button onClick={() => navigate("/detalhe")}>ir para o detalhe</button>
    </div>
  );
}

function renderAdmin() {
  render(
    <OverlayBackProvider value={screenHistory.registerOverlay}>
      <Router aroundNav={screenHistory.aroundNav}>
        <Switch>
          <Route path="/inicio" component={HomeScreen} />
          <Route path="/lista" component={ListScreen} />
          <Route path="/detalhe" component={DetailScreen} />
        </Switch>
      </Router>
    </OverlayBackProvider>,
  );
}

beforeEach(() => {
  window.history.pushState({ uausScreen: { from: null, screen: null, overlays: 0 } }, "", "/inicio");
  renderAdmin();
});

afterEach(async () => {
  cleanup();
  await settle();
});

describe("voltar com diálogo aberto", () => {
  beforeEach(() => click("ir para a lista"));

  it("fecha o diálogo e fica na listagem; o próximo voltar sai dela", async () => {
    await click("abrir");
    expect(dialogs()).toHaveLength(1);

    await pressBack();
    expect(dialogs()).toHaveLength(0);
    expect(here()).toBe("/lista");

    await pressBack();
    expect(here()).toBe("/inicio");
  });

  it("fechado pelo X, não deixa um passo morto no caminho do voltar", async () => {
    await click("abrir");
    await click("fechar");
    expect(here()).toBe("/lista");

    await pressBack();
    expect(here()).toBe("/inicio");
  });

  it("com um diálogo sobre o outro, fecha só o de cima", async () => {
    await click("abrir");
    await click("empilhar");
    expect(dialogs()).toHaveLength(2);

    await pressBack();
    expect(dialogs()).toEqual([expect.stringContaining("Primeiro")]);

    await pressBack();
    expect(dialogs()).toHaveLength(0);
    expect(here()).toBe("/lista");
  });

  it("diálogo que pergunta antes de fechar continua aberto, e segue atendendo ao voltar", async () => {
    await click("abrir formulário");

    await pressBack();
    expect(dialogs()).toHaveLength(2); // o formulário e o "Descartar?"

    await pressBack(); // cancela a pergunta
    expect(dialogs()).toEqual([expect.stringContaining("Formulário")]);

    await pressBack();
    await click("descartar");
    expect(dialogs()).toHaveLength(0);
    expect(here()).toBe("/lista");

    await pressBack();
    expect(here()).toBe("/inicio");
  });

  it("um diálogo que dá lugar a outro usa a mesma entrada", async () => {
    await click("abrir");
    await click("trocar");
    expect(dialogs()).toEqual([expect.stringContaining("Segundo")]);

    await pressBack();
    expect(dialogs()).toHaveLength(0);

    await pressBack();
    expect(here()).toBe("/inicio");
  });

  it.each(["fechar e navegar", "navegar"])(
    "%s: a tela nova fica, e o voltar cai na listagem",
    async (how) => {
      await click("abrir");
      await click(how);
      expect(here()).toBe("/detalhe");
      expect(screen.getByText("tela: detalhe")).toBeTruthy();

      await pressBack();
      expect(here()).toBe("/lista");

      await pressBack();
      expect(here()).toBe("/inicio");
    },
  );

  it("navegar com dois diálogos abertos também não deixa sobra", async () => {
    await click("abrir");
    await click("empilhar");
    await click("navegar");
    expect(here()).toBe("/detalhe");

    await pressBack();
    expect(here()).toBe("/lista");
    await pressBack();
    expect(here()).toBe("/inicio");
  });

  it("o endereço trocado com o diálogo aberto vale depois de fechar", async () => {
    await click("abrir");
    await click("mudar endereço");
    await click("fechar");

    expect(here()).toBe("/lista?item=7");
    await pressBack();
    expect(here()).toBe("/inicio");
  });

  it("avançar depois de fechar não deixa a pessoa presa numa entrada sem diálogo", async () => {
    await click("abrir");
    await pressBack();

    act(() => window.history.forward());
    await settle();
    expect(dialogs()).toHaveLength(0);

    await pressBack();
    expect(here()).toBe("/inicio");
  });

  it("vale para o diálogo que abre sozinho pelo gatilho", async () => {
    await click("abrir ajuda");
    expect(dialogs()).toHaveLength(1);

    await pressBack();
    expect(dialogs()).toHaveLength(0);
    expect(here()).toBe("/lista");
  });

  it("clicar no menu da tela em que já se está não empilha outra cópia", async () => {
    await click("menu lista");
    await pressBack();
    expect(here()).toBe("/inicio");
  });
});

describe("voltar para outra tela", () => {
  it("avisa os outros ouvintes de uma vez, por um evento só", async () => {
    // O navegador desenha entre um ouvinte e outro do evento DELE, e a tela velha
    // aparecia com a identidade da nova. O jsdom não faz isso; o que dá para provar é
    // que o evento que chega aos outros é o repassado, que não tem esse intervalo.
    const heard: boolean[] = [];
    const listen = (event: Event) => heard.push(event.isTrusted);
    window.addEventListener("popstate", listen);
    act(() => window.history.pushState(null, "", "/outra"));
    await pressBack();
    window.removeEventListener("popstate", listen);

    expect(heard).toEqual([false]);
  });
});

describe("tela com alterações não salvas", () => {
  it("pergunta em vez de sair, e o diálogo aberto por cima fecha primeiro", async () => {
    await click("ir para a lista");
    await click("abrir");
    const ask = vi.fn();
    // A alteração nasce DEPOIS de o diálogo abrir (a foto escolhida nele).
    const release = screenHistory.guardScreen(ask);
    await settle();

    await pressBack();
    expect(dialogs()).toHaveLength(0);
    expect(ask).not.toHaveBeenCalled();

    await pressBack();
    await pressBack();
    expect(ask).toHaveBeenCalledTimes(2);
    expect(here()).toBe("/lista");

    release();
    await settle();
    await pressBack();
    expect(here()).toBe("/inicio");
  });
});

describe("os botões Voltar das telas", () => {
  it("levam para onde a pessoa estava, sem empilhar", async () => {
    await click("ir para o detalhe");
    await click("voltar");

    expect(here()).toBe("/inicio");
    expect(screen.getByText("tela: início")).toBeTruthy();
  });

  it("sem tela anterior no Admin, vão para o destino padrão", async () => {
    act(() => window.history.pushState({ uausScreen: { from: null } }, "", "/detalhe"));
    await click("voltar");

    expect(here()).toBe("/lista");
  });

  it("o que diz aonde leva volta no histórico se a pessoa veio de lá", async () => {
    await click("ir para a lista");
    await click("abrir");
    await click("navegar");
    await click("voltar à lista");
    expect(here()).toBe("/lista");

    await pressBack();
    expect(here()).toBe("/inicio");
  });

  it("o que diz aonde leva cumpre a promessa quando a pessoa veio de outra tela", async () => {
    await click("ir para o detalhe");
    await click("voltar à lista");

    expect(here()).toBe("/lista");
  });
});
