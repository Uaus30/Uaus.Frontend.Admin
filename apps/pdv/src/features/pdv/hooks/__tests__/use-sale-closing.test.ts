import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isClosingQueuedSale, useSaleClosing, type ClosedSale } from "../use-sale-closing";

/** A venda na tela de encerramento; `offline` diz se ela ficou na fila. */
const closedSale = (offline: boolean) => ({ offline, receiptNumber: "OFF-3" }) as ClosedSale;

describe("isClosingQueuedSale", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-26T18:00:00") });
    useSaleClosing.setState({ sale: null, open: false });
  });

  afterEach(() => vi.useRealTimers());

  it("segura a fila enquanto o operador ainda pode marcar quem comprou", () => {
    useSaleClosing.getState().show(closedSale(true));
    expect(isClosingQueuedSale()).toBe(true);

    useSaleClosing.getState().close();
    expect(isClosingQueuedSale()).toBe(false);
  });

  it("solta depois de um minuto, mesmo com a tela aberta", () => {
    // Ninguém fecha a tela da última venda do dia: segurar para sempre deixaria
    // essa venda presa no aparelho.
    useSaleClosing.getState().show(closedSale(true));

    vi.advanceTimersByTime(60_000);

    expect(isClosingQueuedSale()).toBe(false);
  });

  it("não segura nada numa venda que já está no servidor", () => {
    useSaleClosing.getState().show(closedSale(false));

    expect(isClosingQueuedSale()).toBe(false);
  });
});
