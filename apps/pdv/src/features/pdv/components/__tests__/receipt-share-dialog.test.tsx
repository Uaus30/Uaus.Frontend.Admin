import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReceiptData } from "@workspace/receipt";
import { useOfflineStore } from "@/stores/use-offline-store";

const mocks = vi.hoisted(() => ({
  render: vi.fn(),
  screen: "desk" as string,
}));

vi.mock("@workspace/receipt", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/receipt")>()),
  renderReceiptImage: mocks.render,
}));

vi.mock("@/hooks/use-pdv-screen", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-pdv-screen")>()),
  usePdvScreen: () => mocks.screen,
}));

const { ReceiptShareDialog } = await import("../receipt-share-dialog");
const { useReceiptShare } = await import("../../hooks/use-receipt-share");
const { useSaleClosing } = await import("../../hooks/use-sale-closing");

const RECEIPT: ReceiptData = {
  saleId: 321,
  createdAt: "2026-10-07T15:00:00",
  items: [{ name: "CANECA PORCELANA", quantity: 1, unitPrice: 25 }],
  payments: [{ name: "Pix", amount: 25 }],
  total: 25,
};

const PNG = new Blob(["png"], { type: "image/png" });

/** Põe (ou tira) uma API do navegador que o jsdom não tem. */
function setNavigator(key: "clipboard" | "share" | "canShare", value: unknown) {
  Object.defineProperty(navigator, key, { value, configurable: true, writable: true });
}

async function openWith(phone?: string) {
  render(<ReceiptShareDialog />);
  act(() => useReceiptShare.getState().show(RECEIPT, phone));
  await screen.findByRole("img", { name: "Comprovante da venda 321" });
}

describe("ReceiptShareDialog", () => {
  const openWindow = vi.fn();
  const write = vi.fn();

  beforeEach(() => {
    mocks.screen = "desk";
    mocks.render.mockResolvedValue(PNG);
    vi.stubGlobal("open", openWindow);
    vi.stubGlobal(
      "ClipboardItem",
      class {
        constructor(public items: Record<string, Blob>) {}
      },
    );
    URL.createObjectURL = vi.fn(() => "blob:comprovante");
    URL.revokeObjectURL = vi.fn();
    write.mockResolvedValue(undefined);
    setNavigator("clipboard", { write });
    setNavigator("share", undefined);
    setNavigator("canShare", undefined);
    useOfflineStore.setState({ online: true });
  });

  afterEach(() => {
    act(() => useReceiptShare.getState().close());
    useSaleClosing.setState({ open: false });
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("sem pedido, nada na tela", () => {
    render(<ReceiptShareDialog />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("monta a imagem e mostra a prévia antes de mandar", async () => {
    let finish: (blob: Blob) => void = () => {};
    mocks.render.mockReturnValue(new Promise<Blob>((resolve) => (finish = resolve)));
    render(<ReceiptShareDialog />);
    act(() => useReceiptShare.getState().show(RECEIPT, "44999990001"));

    expect(screen.getByText(/Montando a imagem/)).toBeTruthy();
    expect(screen.getByRole("dialog").textContent).toContain("(44) 99999-0001");

    await act(async () => finish(PNG));
    const img = screen.getByRole("img", { name: "Comprovante da venda 321" });
    expect(img.getAttribute("src")).toBe("blob:comprovante");
    expect(mocks.render).toHaveBeenCalledWith(RECEIPT, expect.objectContaining({ fontFamily: "Outfit" }));
  });

  it("no balcão: copia a imagem ANTES de abrir a conversa do cliente, e fica aberto para colar", async () => {
    await openWith("44999990001");

    fireEvent.click(screen.getByRole("button", { name: /Copiar e abrir o WhatsApp/ }));

    await waitFor(() => expect(openWindow).toHaveBeenCalled());
    expect(write).toHaveBeenCalledTimes(1);
    expect(write.mock.invocationCallOrder[0]).toBeLessThan(openWindow.mock.invocationCallOrder[0]);
    // Só a conversa: a imagem vai colada, não no link.
    expect(openWindow).toHaveBeenCalledWith("https://wa.me/5544999990001", "_blank", "noopener");
    expect(screen.getByRole("status").textContent).toContain("Ctrl+V");
    expect(useReceiptShare.getState().open).toBe(true);
  });

  it("cópia recusada pelo navegador: avisa e não abre a conversa vazia", async () => {
    write.mockRejectedValue(new Error("NotAllowedError"));
    await openWith("44999990001");

    fireEvent.click(screen.getByRole("button", { name: /Copiar e abrir o WhatsApp/ }));

    await screen.findByText(/não deixou copiar/);
    expect(openWindow).not.toHaveBeenCalled();
  });

  it("no celular: a folha de compartilhar do sistema, com o arquivo; mandou, fecha", async () => {
    mocks.screen = "phone-portrait";
    const share = vi.fn().mockResolvedValue(undefined);
    setNavigator("share", share);
    setNavigator("canShare", () => true);
    await openWith();

    fireEvent.click(screen.getByRole("button", { name: /Enviar imagem/ }));

    await waitFor(() => expect(useReceiptShare.getState().open).toBe(false));
    const file = share.mock.calls[0][0].files[0] as File;
    expect(file.name).toBe("comprovante-venda-321.png");
    expect(file.type).toBe("image/png");
  });

  it("no celular, desistir da folha não é erro: o diálogo continua, sem aviso", async () => {
    mocks.screen = "phone-portrait";
    setNavigator("share", vi.fn().mockRejectedValue(new DOMException("cancelou", "AbortError")));
    setNavigator("canShare", () => true);
    await openWith();

    fireEvent.click(screen.getByRole("button", { name: /Enviar imagem/ }));

    await waitFor(() => expect(navigator.share).toHaveBeenCalled());
    expect(screen.queryByRole("status")).toBeNull();
    expect(useReceiptShare.getState().open).toBe(true);
  });

  it("baixar a imagem salva o arquivo com o nome da venda", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await openWith();

    fireEvent.click(screen.getByRole("button", { name: /Baixar imagem/ }));

    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toBe("comprovante-venda-321.png");
    expect(screen.getByRole("status").textContent).toContain("downloads");
    click.mockRestore();
  });

  it("a imagem não montou: sobra o texto, que abre o WhatsApp e fecha", async () => {
    mocks.render.mockRejectedValue(new Error("sem canvas"));
    render(<ReceiptShareDialog />);
    act(() => useReceiptShare.getState().show(RECEIPT));

    await screen.findByText(/Não deu para montar a imagem/);
    expect(screen.queryByRole("button", { name: /Copiar/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Baixar/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Enviar como texto/ }));

    const url = openWindow.mock.calls[0][0] as string;
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(url.split("text=")[1])).toContain("CANECA PORCELANA");
    expect(useReceiptShare.getState().open).toBe(false);
  });

  it("sem internet, avisa que o WhatsApp manda quando a conexão voltar", async () => {
    useOfflineStore.setState({ online: false });
    await openWith();

    expect(screen.getByRole("dialog").textContent).toContain("quando a conexão voltar");
  });

  it("abre com o foco no diálogo, não num botão", async () => {
    await openWith("44999990001");

    expect(document.activeElement?.getAttribute("role")).toBe("dialog");
  });

  it("Enter é 'Nova venda': fecha as duas telas e não manda nada", async () => {
    useSaleClosing.setState({ open: true });
    await openWith("44999990001");

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" });

    expect(openWindow).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    expect(useReceiptShare.getState().open).toBe(false);
    expect(useSaleClosing.getState().open).toBe(false);
  });

  it("o bipe do cliente seguinte, com o foco no 'Copiar', vai para a busca e não copia de novo", async () => {
    const onTypeAhead = vi.fn();
    render(<ReceiptShareDialog onTypeAhead={onTypeAhead} />);
    act(() => useReceiptShare.getState().show(RECEIPT, "44999990001"));
    await screen.findByRole("img", { name: "Comprovante da venda 321" });
    const copyButton = screen.getByRole("button", { name: /Copiar e abrir o WhatsApp/ });
    fireEvent.click(copyButton);
    await waitFor(() => expect(openWindow).toHaveBeenCalledTimes(1));
    copyButton.focus();

    for (const key of ["7", "8", "9", "Enter"]) fireEvent.keyDown(copyButton, { key });

    expect(onTypeAhead).toHaveBeenCalledWith("789", true);
    expect(write).toHaveBeenCalledTimes(1);
    expect(openWindow).toHaveBeenCalledTimes(1);
    expect(useReceiptShare.getState().open).toBe(false);
  });

  it("'Fechar' não manda nada", async () => {
    await openWith();

    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));

    expect(openWindow).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    expect(useReceiptShare.getState().open).toBe(false);
  });
});
