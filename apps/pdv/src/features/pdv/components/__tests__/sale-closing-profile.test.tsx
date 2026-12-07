import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render as renderBase, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ save: vi.fn(), saveQueued: vi.fn() }));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  savePdvObservedProfile: mocks.save,
}));

vi.mock("@/offline", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/offline")>()),
  saveQueuedSaleProfile: mocks.saveQueued,
}));

const { SaleClosingProfile } = await import("../sale-closing-profile");

const render = (ui: ReactElement) =>
  renderBase(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

const chip = (name: string) => screen.getByRole("button", { name });

describe('"Quem comprou?" na tela de encerramento', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.save.mockResolvedValue(undefined);
    mocks.saveQueued.mockResolvedValue(true);
  });

  it("só grava com os dois marcados, e sozinho: não há botão de salvar", async () => {
    render(<SaleClosingProfile saleId={42} clientReference="ref-42" />);

    fireEvent.click(chip("Feminino"));
    expect(mocks.save).not.toHaveBeenCalled();
    expect(chip("Feminino").getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(chip("35–59"));

    expect(await screen.findByText("Anotado!")).toBeTruthy();
    expect(mocks.save).toHaveBeenCalledWith(42, 1, 3);
    expect(mocks.saveQueued).not.toHaveBeenCalled();
  });

  it("tocar noutro chip corrige: grava de novo com o perfil novo", async () => {
    render(<SaleClosingProfile saleId={42} clientReference="ref-42" />);
    fireEvent.click(chip("Masculino"));
    fireEvent.click(chip("Até 17"));
    await screen.findByText("Anotado!");

    fireEvent.click(chip("60+"));

    await waitFor(() => expect(mocks.save).toHaveBeenLastCalledWith(42, 2, 4));
    expect(chip("Até 17").getAttribute("aria-pressed")).toBe("false");
  });

  it("venda na fila sem internet: o perfil vai junto com a venda", async () => {
    render(<SaleClosingProfile saleId={null} clientReference="ref-9" />);

    fireEvent.click(chip("Feminino"));
    fireEvent.click(chip("18–34"));

    expect(await screen.findByText("Anotado!")).toBeTruthy();
    expect(mocks.saveQueued).toHaveBeenCalledWith("ref-9", 1, 2);
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("a venda da fila subiu no meio do caminho: diz que o perfil ficou de fora", async () => {
    mocks.saveQueued.mockResolvedValue(false);
    render(<SaleClosingProfile saleId={null} clientReference="ref-9" />);

    fireEvent.click(chip("Feminino"));
    fireEvent.click(chip("18–34"));

    expect((await screen.findByRole("alert")).textContent).toContain("sem o perfil");
    expect(screen.queryByText("Anotado!")).toBeNull();
  });

  it("a gravação falhou: avisa, e os chips seguem tocáveis para tentar de novo", async () => {
    mocks.save.mockRejectedValueOnce(new Error("rede"));
    render(<SaleClosingProfile saleId={42} clientReference="ref-42" />);

    fireEvent.click(chip("Feminino"));
    fireEvent.click(chip("18–34"));

    expect((await screen.findByRole("alert")).textContent).toContain("Não deu para gravar");
    expect(chip("Feminino")).toHaveProperty("disabled", false);

    fireEvent.click(chip("35–59"));
    expect(await screen.findByText("Anotado!")).toBeTruthy();
  });

  it("dois toques rápidos: vale a resposta do último, não a do primeiro", async () => {
    let failFirst: (error: Error) => void = () => {};
    mocks.save
      .mockReturnValueOnce(new Promise<void>((_, reject) => (failFirst = reject)))
      .mockResolvedValueOnce(undefined);
    render(<SaleClosingProfile saleId={42} clientReference="ref-42" />);

    fireEvent.click(chip("Feminino"));
    fireEvent.click(chip("18–34"));
    fireEvent.click(chip("35–59"));
    await screen.findByText("Anotado!");
    failFirst(new Error("rede"));

    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(screen.getByText("Anotado!")).toBeTruthy();
  });
});
