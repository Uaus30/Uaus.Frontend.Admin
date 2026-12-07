import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LoyaltySaleOutcomeDto } from "@workspace/api-client-react";
import type { ReceiptData } from "@workspace/receipt";
import type { ClosedSale } from "../../hooks/use-sale-closing";

const mocks = vi.hoisted(() => ({ printReceipt: vi.fn(), screen: "desk" as string }));

vi.mock("@workspace/receipt", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/receipt")>()),
  printReceipt: mocks.printReceipt,
}));

vi.mock("@/hooks/use-pdv-screen", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/use-pdv-screen")>()),
  usePdvScreen: () => mocks.screen,
}));

const { SaleClosingDialog } = await import("../sale-closing-dialog");
const { useSaleClosing } = await import("../../hooks/use-sale-closing");
const { useReceiptShare } = await import("../../hooks/use-receipt-share");

const card = {
  id: 1,
  stamps: 1,
  stampsRequired: 10,
  middleStamp: 5,
  openedAt: "2026-10-01T10:00:00",
  expiresAt: "2027-10-01T23:59:59",
  status: "Open",
  nextRewardAt: 5,
  nextRewardType: "Amount",
  nextRewardValue: 5,
};

const receipt = {
  saleId: 42,
  createdAt: "2026-12-06T10:00:00",
  items: [{ name: "Boneca", quantity: 1, unitPrice: 45.9, total: 45.9 }],
  payments: [{ name: "Dinheiro", amount: 45.9 }],
  total: 45.9,
} as unknown as ReceiptData;

const stamped = (overrides: Partial<LoyaltySaleOutcomeDto> = {}): LoyaltySaleOutcomeDto => ({
  stamped: true,
  stampNumber: 1,
  cardCompleted: false,
  card,
  unlockedRewards: [],
  minimumPurchaseForStamp: 10,
  ...overrides,
});

const onTypeAhead = vi.fn();
const onClosed = vi.fn();

function open(overrides: Partial<ClosedSale> = {}) {
  useSaleClosing.getState().show({
    receipt,
    receiptNumber: 42,
    total: 45.9,
    change: 4.1,
    offline: false,
    reedition: false,
    customer: null,
    loyalty: null,
    voucher: null,
    clientReference: "ref-42",
    ...overrides,
  });
  // O vale entregue e o perfil anotado releem as vendas do período (Desempenho).
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <SaleClosingDialog onClosed={onClosed} onTypeAhead={onTypeAhead} />
    </QueryClientProvider>,
  );
}

const maria = { id: 3, name: "MARIA APARECIDA", phone: "44999998888" };

/** O vale do Natal sem cupom ligado à campanha: o prazo fica em branco. */
const NATAL_VOUCHER = {
  campaignId: 7,
  campaignName: "NATAL2026",
  value: 5,
  redeemFrom: null,
  redeemUntil: null,
  redeemMinimum: null,
};

describe("tela de encerramento da venda", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.screen = "desk";
    mocks.printReceipt.mockResolvedValue(undefined);
    useSaleClosing.setState({ sale: null, open: false });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    useReceiptShare.getState().close();
  });

  it("mostra a venda, o total e o troco em destaque, e não imprime sozinha", () => {
    open();

    expect(screen.getByRole("heading", { name: "Venda #42 finalizada" })).toBeTruthy();
    expect(screen.getByText("Troco")).toBeTruthy();
    expect(screen.getByText(/4,10/)).toBeTruthy();
    expect(mocks.printReceipt).not.toHaveBeenCalled();
  });

  it("sem troco, só o total", () => {
    open({ change: 0 });

    expect(screen.queryByText("Troco")).toBeNull();
  });

  it("agradece o cliente identificado pelo primeiro nome, sem gritar em maiúsculas", () => {
    open({ customer: maria });

    expect(screen.getByText(/Obrigado, Maria! Até a próxima/)).toBeTruthy();
    expect(screen.getByLabelText("coração")).toBeTruthy();
  });

  it("sem cliente não há agradecimento; na reedição também não", () => {
    open();
    expect(screen.queryByText(/Obrigado/)).toBeNull();
  });

  it("reedição: o título diz atualizada, sem agradecer quem não está no balcão", () => {
    open({ reedition: true, customer: maria });

    expect(screen.getByRole("heading", { name: "Venda #42 atualizada" })).toBeTruthy();
    expect(screen.queryByText(/Obrigado/)).toBeNull();
  });

  it("venda sem internet: avisa que sobe depois e que o cartão atualiza com ela", () => {
    open({ offline: true, receiptNumber: "OFF-3", customer: maria });

    expect(screen.getByRole("heading", { name: "Venda registrada sem internet" })).toBeTruthy();
    expect(screen.getByText(/Cupom OFF-3/)).toBeTruthy();
    expect(screen.getByText(/cartão fidelidade é atualizado quando a venda subir/)).toBeTruthy();
  });

  it("Enter no botão Nova venda (focado) fecha a tela e devolve o cursor", async () => {
    open();

    const novaVenda = screen.getByRole("button", { name: /Nova venda/ });
    expect(document.activeElement).toBe(novaVenda);
    fireEvent.click(novaVenda);

    expect(useSaleClosing.getState().open).toBe(false);
    await waitFor(() => expect(onClosed).toHaveBeenCalled());
  });

  it("o bipe com a tela aberta fecha a tela e vai para a busca com o Enter do leitor", () => {
    open();

    const novaVenda = screen.getByRole("button", { name: /Nova venda/ });
    for (const key of "7891000100103") fireEvent.keyDown(novaVenda, { key });
    fireEvent.keyDown(novaVenda, { key: "Enter" });

    expect(onTypeAhead).toHaveBeenCalledWith("7891000100103", true);
    expect(useSaleClosing.getState().open).toBe(false);
  });

  it("digitar um nome e parar também vai para a busca, sem disparar a busca na hora", async () => {
    open();

    const novaVenda = screen.getByRole("button", { name: /Nova venda/ });
    for (const key of "bon") fireEvent.keyDown(novaVenda, { key });

    await waitFor(() => expect(onTypeAhead).toHaveBeenCalledWith("bon", false), { timeout: 2000 });
  });

  it("Enter depois de tocar em Carimbei fecha a tela, sem desfazer o Carimbei", () => {
    open({ customer: maria, loyalty: stamped() });

    const carimbei = screen.getByRole("button", { name: /Carimbei/ });
    fireEvent.click(carimbei);
    const feito = screen.getByRole("button", { name: /Feito/ });
    feito.focus();
    fireEvent.keyDown(feito, { key: "Enter" });

    expect(useSaleClosing.getState().open).toBe(false);
    expect(feito.getAttribute("aria-pressed")).toBe("true");
  });

  it("Enter com o foco em Imprimir não imprime a segunda via: fecha a tela", () => {
    open();

    const imprimir = screen.getByRole("button", { name: /Imprimir/ });
    fireEvent.click(imprimir);
    imprimir.focus();
    const keyDown = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    imprimir.dispatchEvent(keyDown);

    expect(keyDown.defaultPrevented).toBe(true);
    expect(mocks.printReceipt).toHaveBeenCalledTimes(1);
    expect(useSaleClosing.getState().open).toBe(false);
  });

  it("digitação pela metade não chega à busca depois que a tela fecha por outro caminho", async () => {
    vi.useFakeTimers();
    try {
      open();
      const novaVenda = screen.getByRole("button", { name: /Nova venda/ });
      for (const key of "bo") fireEvent.keyDown(novaVenda, { key });
      fireEvent.keyDown(novaVenda, { key: "Escape" });
      act(() => useSaleClosing.getState().close());
      // Com a tela fechando, a tecla já é da busca, não da tela.
      fireEvent.keyDown(novaVenda, { key: "x" });

      await act(async () => {
        vi.advanceTimersByTime(2000);
      });
      expect(onTypeAhead).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("Ctrl+tecla não é digitação", () => {
    open();

    const novaVenda = screen.getByRole("button", { name: /Nova venda/ });
    fireEvent.keyDown(novaVenda, { key: "p", ctrlKey: true });
    fireEvent.keyDown(novaVenda, { key: "Enter" });

    expect(onTypeAhead).not.toHaveBeenCalled();
  });

  it("no balcão: Imprimir e Compartilhar; o comprovante só sai quando pedido", () => {
    open({ customer: maria });

    fireEvent.click(screen.getByRole("button", { name: /Imprimir/ }));
    expect(mocks.printReceipt).toHaveBeenCalledWith(expect.objectContaining({ saleId: 42 }));

    // Compartilhar abre a imagem do comprovante por cima, para o telefone da Maria.
    fireEvent.click(screen.getByRole("button", { name: /Compartilhar/ }));
    expect(useReceiptShare.getState()).toMatchObject({
      open: true,
      request: { receipt: expect.objectContaining({ saleId: 42 }), customerPhone: "44999998888" },
    });
    // A tela de encerramento continua embaixo.
    expect(useSaleClosing.getState().open).toBe(true);
  });

  it("no celular: só Compartilhar, que lá não há impressora", () => {
    mocks.screen = "phone-landscape";
    open();

    expect(screen.queryByRole("button", { name: /Imprimir/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Compartilhar/ })).toBeTruthy();
  });

  it("com o cartão, o comprovante leva o saldo por padrão, e dá para tirar", () => {
    open({ customer: maria, loyalty: stamped() });

    fireEvent.click(screen.getByRole("button", { name: /Imprimir/ }));
    expect(mocks.printReceipt.mock.calls[0][0]).toMatchObject({ saleId: 42, loyalty: { stamps: 1 } });

    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Imprimir/ }));
    expect(mocks.printReceipt.mock.calls[1][0]).not.toHaveProperty("loyalty");
  });

  it("a casa ganha agora é a estrela; as já carimbadas, o certo", () => {
    open({ customer: maria, loyalty: stamped({ stampNumber: 3, card: { ...card, stamps: 3 } }) });

    expect(screen.getByLabelText("3º carimbo: ganho agora")).toBeTruthy();
    expect(screen.getByLabelText("2º carimbo: carimbado")).toBeTruthy();
    expect(screen.getByLabelText("5º carimbo: prêmio")).toBeTruthy();
  });

  it("ao completar o cartão, mostra os dois carimbos ganhos de uma vez", () => {
    open({ customer: maria, loyalty: stamped({ stampNumber: 10, cardCompleted: true }) });

    expect(screen.getByText("Cartão completo")).toBeTruthy();
    expect(screen.getByText("Cartão novo")).toBeTruthy();
    expect(screen.getAllByLabelText(/ganho agora/)).toHaveLength(2);
    expect(
      screen.getByText(/ganhou 2 carimbos: o 10º, que completou o cartão, e o 1º do cartão novo/),
    ).toBeTruthy();
    expect(screen.getByText(/Recolheu o cartão completo e entregou um novo com 1 carimbo\?/)).toBeTruthy();
  });

  it('pergunta se carimbou o papel, e o "Carimbei" fica verde ao tocar', () => {
    open({ customer: maria, loyalty: stamped({ stampNumber: 4, card: { ...card, stamps: 4 } }) });

    expect(screen.getByText(/Já carimbou o cartão de papel\? É o 4º carimbo\./)).toBeTruthy();
    const carimbei = screen.getByRole("button", { name: /Carimbei/ });
    fireEvent.click(carimbei);
    expect(screen.getByRole("button", { name: /Feito/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("compra que não carimbou: diz o porquê e não pergunta do papel", () => {
    open({
      customer: maria,
      loyalty: stamped({ stamped: false, stampNumber: null, reason: "compra abaixo de R$ 10,00" }),
    });

    expect(screen.getByText(/não ganhou carimbo: compra abaixo de R\$ 10,00/)).toBeTruthy();
    expect(screen.queryByText(/carimbou o cartão de papel/)).toBeNull();
  });

  it("a venda seguinte não herda o Carimbei da anterior", () => {
    open({ customer: maria, loyalty: stamped() });
    fireEvent.click(screen.getByRole("button", { name: /Carimbei/ }));

    act(() => {
      useSaleClosing.getState().show({
        receipt,
        receiptNumber: 43,
        total: 20,
        change: 0,
        offline: false,
        reedition: false,
        customer: maria,
        loyalty: stamped({ stampNumber: 2, card: { ...card, stamps: 2 } }),
        voucher: null,
      });
    });

    expect(screen.getByRole("button", { name: /Carimbei/ })).toBeTruthy();
  });

  it("venda que ganhou o vale de volta: o cartão verde com o botão de entregue", () => {
    open({ voucher: { ...NATAL_VOUCHER } });

    expect(screen.getByRole("region", { name: "Vale de volta" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Entreguei o vale/ })).toBeTruthy();
  });

  it("venda sem internet com vale: lembra, mas sem o botão — não há onde gravar", () => {
    open({
      offline: true,
      receiptNumber: "OFF-3",
      voucher: { ...NATAL_VOUCHER },
    });

    expect(screen.getByRole("region", { name: "Vale de volta" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Entreguei o vale/ })).toBeNull();
  });

  it("venda sem vale não fala de vale", () => {
    open();

    expect(screen.queryByRole("region", { name: "Vale de volta" })).toBeNull();
  });

  it('venda sem cliente: pergunta "Quem comprou?" para anotar de olho', () => {
    open();

    expect(screen.getByRole("region", { name: "Perfil de quem comprou" })).toBeTruthy();
  });

  it("venda com cliente usa o perfil do cadastro; a reedição já teve o seu encerramento", () => {
    open({ customer: maria });
    expect(screen.queryByRole("region", { name: "Perfil de quem comprou" })).toBeNull();
  });

  it("reedição não pergunta o perfil", () => {
    open({ reedition: true });
    expect(screen.queryByRole("region", { name: "Perfil de quem comprou" })).toBeNull();
  });
});
