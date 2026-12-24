import { act, cleanup, renderHook } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { settleHistory as settle } from "@/lib/__tests__/settle-history";
import { PRODUCT_DETAIL_ENTRY_STATE } from "../../product-detail-route";
import { useProductDetailHistory } from "../useProductDetailHistory";

const here = () => window.location.pathname;

async function pressBack() {
  act(() => window.history.back());
  await settle();
}

/** A página de Produtos no que importa ao histórico: abrir, sujar, fechar. */
function useFakeProductsPage(interceptClose: () => void) {
  const [productId, setProductId] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const { leaveDetail } = useProductDetailHistory({
    open,
    productId,
    isDirty,
    close: () => {
      setOpen(false);
      setIsDirty(false);
    },
    interceptClose,
  });
  return {
    open,
    leaveDetail,
    setIsDirty,
    setProductId,
    openDetail: (id: number | null) => {
      setProductId(id);
      setOpen(true);
    },
  };
}

/** Chega à página vindo de `from`, como quem navega pelo Admin. `state`: o que a entrada já trazia. */
function arrive(from: string, url: string, state: unknown = null) {
  window.history.pushState(null, "", from);
  window.history.pushState(state, "", url);
  const interceptClose = vi.fn();
  const { result } = renderHook(() => useFakeProductsPage(interceptClose));
  return { result, interceptClose };
}

afterEach(async () => {
  cleanup();
  await settle();
});

describe("useProductDetailHistory", () => {
  it("aberto pela listagem, o Voltar da tela devolve a listagem sem empilhar", async () => {
    const { result } = arrive("/inicio", "/produtos");
    act(() => result.current.openDetail(709));
    expect(here()).toBe("/produtos/709/detalhes");

    act(() => result.current.leaveDetail());
    await settle();
    expect(result.current.open).toBe(false);
    expect(here()).toBe("/produtos");

    await pressBack();
    expect(here()).toBe("/inicio");
  });

  it("aberto a partir de Anomalias, o Voltar da tela leva a Anomalias", async () => {
    const { result } = arrive("/bi/anomalias", "/produtos/709/detalhes");
    act(() => result.current.openDetail(709));

    act(() => result.current.leaveDetail());
    await settle();

    expect(here()).toBe("/bi/anomalias");
  });

  it("cadastro novo vindo de uma compra volta para Compras, mesmo depois de ganhar id", async () => {
    const { result } = arrive("/estoque/compras", "/produtos?compra=13");
    // O que `useProductDetailFromUrl` faz ao achar a compra.
    act(() => {
      window.history.replaceState(PRODUCT_DETAIL_ENTRY_STATE, "", "/produtos");
      result.current.openDetail(null);
    });
    act(() => result.current.setProductId(710));
    expect(here()).toBe("/produtos/710/detalhes");

    act(() => result.current.leaveDetail());
    await settle();

    expect(here()).toBe("/estoque/compras");
  });

  it("link colado, sem tela anterior: fecha e mostra a listagem", async () => {
    const { result } = arrive("/inicio", "/produtos/709/detalhes", { uausScreen: { from: null } });
    act(() => result.current.openDetail(709));

    act(() => result.current.leaveDetail());
    await settle();

    expect(result.current.open).toBe(false);
    expect(here()).toBe("/produtos");
  });

  it("link colado, com alterações descartadas: o próximo produto volta para a listagem", async () => {
    const { result } = arrive("/inicio", "/produtos/709/detalhes", { uausScreen: { from: null } });
    act(() => result.current.openDetail(709));
    act(() => result.current.setIsDirty(true));
    await pressBack();
    act(() => result.current.leaveDetail());
    await settle();
    expect(here()).toBe("/produtos");

    act(() => result.current.openDetail(15));
    await pressBack();

    expect(result.current.open).toBe(false);
    expect(here()).toBe("/produtos");
  });

  it("F5 num cadastro vindo de compra mostra a listagem, e o próximo produto volta para ela", async () => {
    const { result } = arrive("/estoque/compras", "/produtos", PRODUCT_DETAIL_ENTRY_STATE);

    act(() => result.current.openDetail(15));
    await pressBack();

    expect(result.current.open).toBe(false);
    expect(here()).toBe("/produtos");
  });

  it("com alterações, o voltar pergunta e não sai — nem para quem veio de Anomalias", async () => {
    const { result, interceptClose } = arrive("/bi/anomalias", "/produtos/709/detalhes");
    act(() => result.current.openDetail(709));
    act(() => result.current.setIsDirty(true));

    await pressBack();
    expect(interceptClose).toHaveBeenCalledTimes(1);
    expect(result.current.open).toBe(true);
    expect(here()).toBe("/produtos/709/detalhes");

    // "Descartar e sair" sai de verdade, sem perguntar outra vez.
    act(() => result.current.leaveDetail());
    await settle();
    expect(interceptClose).toHaveBeenCalledTimes(1);
    expect(here()).toBe("/bi/anomalias");
  });

  it("salvar tira a guarda: o próximo voltar fecha direto", async () => {
    const { result, interceptClose } = arrive("/inicio", "/produtos");
    act(() => result.current.openDetail(709));
    act(() => result.current.setIsDirty(true));
    act(() => result.current.setIsDirty(false));
    await settle();

    await pressBack();

    expect(interceptClose).not.toHaveBeenCalled();
    expect(result.current.open).toBe(false);
    expect(here()).toBe("/produtos");
  });

  it("avançar depois de fechar não deixa a URL prometendo um detalhe fechado", async () => {
    const { result } = arrive("/inicio", "/produtos");
    act(() => result.current.openDetail(709));
    await pressBack();

    act(() => window.history.forward());
    await settle();

    expect(result.current.open).toBe(false);
    expect(here()).toBe("/produtos");
  });
});
