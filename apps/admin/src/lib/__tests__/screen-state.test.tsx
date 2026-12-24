import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** O módulo da página aberta: a cada recarga nasce outro, e só o último vale. */
let page: typeof import("../screen-state");

const leavePage = () => window.dispatchEvent(new Event("pagehide"));

/** Abre a página: a memória nasce vazia, e o `sessionStorage` é o que havia. */
async function openPage() {
  vi.resetModules();
  page = await import("../screen-state");
}

async function reload() {
  leavePage();
  await openPage();
}

beforeEach(openPage);

afterEach(() => {
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

describe("screen-state", () => {
  it("o período escolhido volta da recarga como data, e não como texto", async () => {
    const from = new Date(2026, 11, 1, 23, 59, 59);
    page.writeScreenValue("a", "logs.period", { from, to: undefined });

    await reload();
    const period = page.readScreenValue<{ from: Date }>("a", "logs.period")!.value;
    expect(period.from).toBeInstanceOf(Date);
    expect(period.from.getTime()).toBe(from.getTime());
  });

  it("filtro limpo é diferente de filtro nunca escolhido", async () => {
    page.writeScreenValue("a", "products.status", undefined);

    await reload();
    expect(page.readScreenValue("a", "products.status")).toBeDefined();
    expect(page.readScreenValue("a", "products.status")!.value).toBeUndefined();
    expect(page.readScreenValue("a", "products.category")).toBeUndefined();
  });

  it("passando do limite, sai a tela há mais tempo sem uso", () => {
    for (let i = 0; i < 50; i += 1) page.writeScreenValue(`tela-${i}`, "busca", i);
    page.writeScreenValue("tela-0", "busca", "em uso");
    page.writeScreenValue("tela-50", "busca", 50);

    expect(page.readScreenValue("tela-0", "busca")).toEqual({ value: "em uso" });
    expect(page.readScreenValue("tela-1", "busca")).toBeUndefined();
    expect(page.readScreenValue("tela-50", "busca")).toEqual({ value: 50 });
  });

  it("sem o armazenamento do navegador, vale a memória", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("cheio", "QuotaExceededError");
    });
    page.writeScreenValue("a", "busca", "copo");
    leavePage();
    expect(page.readScreenValue("a", "busca")).toEqual({ value: "copo" });
  });

  it("conteúdo ilegível no armazenamento não derruba o app", async () => {
    window.sessionStorage.setItem("uaus-admin-telas", "{quebrado");
    await openPage();
    expect(page.readScreenValue("a", "busca")).toBeUndefined();
  });

  it("a página que volta da memória do navegador enxerga o que as outras guardaram", async () => {
    page.writeScreenValue("a", "busca", "copo");
    leavePage();
    window.sessionStorage.setItem("uaus-admin-telas", JSON.stringify([["b", { busca: { value: "prato" } }]]));

    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    expect(page.readScreenValue("b", "busca")).toEqual({ value: "prato" });
  });

  it("limpar apaga também o que já estava no armazenamento", async () => {
    page.writeScreenValue("a", "busca", "copo");
    leavePage();
    page.clearScreenState();
    await openPage();
    expect(page.readScreenValue("a", "busca")).toBeUndefined();
  });
});
