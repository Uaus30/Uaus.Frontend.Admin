// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PROMOTION_DISCOUNT_TYPE, PROMOTION_TYPE } from "@workspace/api-client-react";
import type { LocalPromotion } from "@/offline";
import {
  EMPTY_CONSUMER,
  FONT_SCALES,
  asksFirstPurchase,
  consumerFromSale,
  usePdvStore,
  type PdvItem,
} from "./use-pdv-store";

/** Estado inicial de um carrinho vazio, usado entre os testes. */
const EMPTY = {
  status: "IDLE" as const,
  items: [],
  globalDiscount: 0,
  editingSaleId: null,
  consumer: EMPTY_CONSUMER,
  heldSales: [],
  saleClientReference: null,
  lastAddedItemId: null,
  lastAddedSeq: 0,
  // As promoções entram na limpeza como o resto: uma promoção esquecida pelo
  // teste anterior mudaria o total do próximo sem ele pedir nada.
  promotions: [],
  promotionInstant: null,
  releasedPromotions: [],
};

/** Produto de referência: R$ 10,00 com 20 unidades em estoque. */
function product(overrides: Partial<Omit<PdvItem, "id">> = {}): Omit<PdvItem, "id"> {
  return {
    productId: 1,
    name: "CANECA DE PORCELANA",
    barcode: "7891234567890",
    price: 10,
    quantity: 1,
    discount: 0,
    availableStock: 20,
    ...overrides,
  };
}

/**
 * Promoção de referência: a caneca de R$ 10,00 sai a R$ 6,00.
 *
 * A vigência é ABERTA de propósito. Quem congela o instante da venda é o próprio
 * store, no primeiro item, e ele lê o relógio de verdade — uma janela com hora
 * fixa faria estes testes passarem de manhã e falharem à noite, que é um erro que
 * este projeto já cometeu duas vezes. A virada da janela é testada em
 * `lib/promotions.test.ts`, onde o instante é parâmetro.
 */
function promocao(overrides: Partial<LocalPromotion> = {}): LocalPromotion {
  return {
    id: 1,
    productGroupId: 10,
    type: PROMOTION_TYPE.Flash,
    discountType: PROMOTION_DISCOUNT_TYPE.FinalPrice,
    discountValue: 6,
    validFrom: "2020-01-01T00:00:00",
    validUntil: null,
    maxQuantityPerSale: null,
    ...overrides,
  };
}

describe("usePdvStore", () => {
  beforeEach(() => {
    usePdvStore.setState(EMPTY);
  });

  describe("carrinho", () => {
    it("deve entrar em venda ao adicionar o primeiro item", () => {
      usePdvStore.getState().addItem(product());

      const state = usePdvStore.getState();
      expect(state.status).toBe("SELLING");
      expect(state.items).toHaveLength(1);
      expect(state.items[0].id).toBeTruthy();
    });

    it("deve somar a quantidade quando o mesmo produto é lido de novo", () => {
      const { addItem } = usePdvStore.getState();
      addItem(product());
      addItem(product({ quantity: 2 }));

      const items = usePdvStore.getState().items;
      expect(items).toHaveLength(1);
      expect(items[0].quantity).toBe(3);
    });

    it("deve manter linhas separadas para produtos diferentes", () => {
      const { addItem } = usePdvStore.getState();
      addItem(product());
      addItem(product({ productId: 2, name: "TESOURA" }));

      expect(usePdvStore.getState().items).toHaveLength(2);
    });

    it("deve voltar a ocioso ao esvaziar o carrinho", () => {
      usePdvStore.getState().addItem(product());
      const [item] = usePdvStore.getState().items;

      usePdvStore.getState().removeItem(item.id);

      const state = usePdvStore.getState();
      expect(state.items).toHaveLength(0);
      expect(state.status).toBe("IDLE");
    });

    it("deve continuar em venda ao remover apenas uma das linhas", () => {
      const { addItem } = usePdvStore.getState();
      addItem(product());
      addItem(product({ productId: 2 }));

      usePdvStore.getState().removeItem(usePdvStore.getState().items[0].id);

      expect(usePdvStore.getState().status).toBe("SELLING");
    });

    it("deve atualizar a quantidade da linha", () => {
      usePdvStore.getState().addItem(product());
      const [item] = usePdvStore.getState().items;

      usePdvStore.getState().updateQuantity(item.id, 7);

      expect(usePdvStore.getState().items[0].quantity).toBe(7);
    });
  });

  describe("totais", () => {
    it("deve somar quantidade x preço no subtotal", () => {
      usePdvStore.getState().addItem(product({ quantity: 3 }));

      expect(usePdvStore.getState().getSubtotal()).toBe(30);
      expect(usePdvStore.getState().getTotal()).toBe(30);
    });

    it("deve descontar o desconto do item antes de multiplicar pela quantidade", () => {
      usePdvStore.getState().addItem(product({ quantity: 2 }));
      const [item] = usePdvStore.getState().items;

      usePdvStore.getState().applyItemDiscount(item.id, 2.5);

      expect(usePdvStore.getState().getSubtotal()).toBe(15);
    });

    it("deve subtrair o desconto da venda do total", () => {
      usePdvStore.getState().addItem(product({ quantity: 4 }));
      usePdvStore.getState().applyGlobalDiscount(12);

      expect(usePdvStore.getState().getSubtotal()).toBe(40);
      expect(usePdvStore.getState().getTotal()).toBe(28);
    });

    it("não deve deixar o total ficar negativo", () => {
      usePdvStore.getState().addItem(product());
      usePdvStore.getState().applyGlobalDiscount(999);

      expect(usePdvStore.getState().getTotal()).toBe(0);
    });

    it("deve somar o acréscimo do item ao total, multiplicado pela quantidade", () => {
      usePdvStore.getState().addItem(product({ quantity: 2 }));
      const [item] = usePdvStore.getState().items;

      usePdvStore.getState().applyItemSurcharge(item.id, 5, "Gravação de músicas");

      // R$ 10,00 + R$ 5,00 de acréscimo, duas unidades.
      expect(usePdvStore.getState().getSubtotal()).toBe(30);
      expect(usePdvStore.getState().getTotal()).toBe(30);
    });

    it("deve aplicar o desconto do item sobre o preço já com acréscimo", () => {
      usePdvStore.getState().addItem(product());
      const [item] = usePdvStore.getState().items;

      usePdvStore.getState().applyItemSurcharge(item.id, 5, "Gravação de músicas");
      usePdvStore.getState().applyItemDiscount(item.id, 2);

      // 10 + 5 − 2. O desconto é negociado sobre o que a linha custa de fato.
      expect(usePdvStore.getState().getTotal()).toBe(13);
    });
  });

  describe("acréscimo no item", () => {
    it("deve guardar valor e justificativa juntos", () => {
      usePdvStore.getState().addItem(product());
      const [item] = usePdvStore.getState().items;

      usePdvStore.getState().applyItemSurcharge(item.id, 5, "  Gravação de músicas  ");

      const [atualizado] = usePdvStore.getState().items;
      expect(atualizado.surcharge).toBe(5);
      expect(atualizado.surchargeReason).toBe("Gravação de músicas");
    });

    it("deve descartar a justificativa ao zerar o acréscimo", () => {
      // O par tem que morrer junto: uma justificativa órfã subiria no payload e
      // derrubaria o CHECK do banco numa venda já paga.
      usePdvStore.getState().addItem(product());
      const [item] = usePdvStore.getState().items;

      usePdvStore.getState().applyItemSurcharge(item.id, 5, "Gravação de músicas");
      usePdvStore.getState().applyItemSurcharge(item.id, 0, "Gravação de músicas");

      const [atualizado] = usePdvStore.getState().items;
      expect(atualizado.surcharge).toBe(0);
      expect(atualizado.surchargeReason).toBe("");
    });

    it("deve tratar valor negativo como remoção, nunca como desconto", () => {
      usePdvStore.getState().addItem(product());
      const [item] = usePdvStore.getState().items;

      usePdvStore.getState().applyItemSurcharge(item.id, -5, "Sei lá");

      const [atualizado] = usePdvStore.getState().items;
      expect(atualizado.surcharge).toBe(0);
      expect(usePdvStore.getState().getTotal()).toBe(10);
    });

    it("deve tratar item sem o campo como sem acréscimo", () => {
      // Venda pausada no navegador antes desta feature volta sem o campo.
      usePdvStore.setState({ ...EMPTY, items: [{ ...product(), id: "linha-antiga" }] });

      expect(usePdvStore.getState().getTotal()).toBe(10);
    });
  });

  describe("checkout", () => {
    it("deve abrir o checkout com o carrinho cheio", () => {
      usePdvStore.getState().addItem(product());
      usePdvStore.getState().setCheckout();

      expect(usePdvStore.getState().status).toBe("CHECKOUT");
    });

    it("não deve abrir o checkout com o carrinho vazio", () => {
      usePdvStore.getState().setCheckout();

      expect(usePdvStore.getState().status).toBe("IDLE");
    });

    it("deve voltar para a venda ao sair do checkout", () => {
      usePdvStore.getState().addItem(product());
      usePdvStore.getState().setCheckout();
      usePdvStore.getState().backToSelling();

      expect(usePdvStore.getState().status).toBe("SELLING");
    });
  });

  describe("primeira compra (06/12/2026)", () => {
    it("trocar o cliente mantém a resposta: a pergunta é sobre quem está no balcão", () => {
      usePdvStore.getState().setFirstPurchase(true);
      usePdvStore.getState().setConsumer({ customerId: null, name: "Ana", document: "" });

      expect(usePdvStore.getState().consumer.firstPurchase).toBe(true);
    });

    it("guarda a resposta e a troca", () => {
      usePdvStore.getState().setFirstPurchase(true);
      usePdvStore.getState().setFirstPurchase(false);

      expect(usePdvStore.getState().consumer.firstPurchase).toBe(false);
    });

    it("a venda seguinte começa sem resposta", () => {
      usePdvStore.getState().addItem(product());
      usePdvStore.getState().setFirstPurchase(true);

      usePdvStore.getState().finishSale();

      expect(usePdvStore.getState().consumer.firstPurchase ?? null).toBeNull();
    });

    it("esvaziar o carrinho pela lixeira apaga a resposta, e o cliente fica", () => {
      // O cliente desiste no pagamento e o operador tira a última linha: o
      // próximo da fila não pode chegar com "Primeira compra" já marcado.
      usePdvStore.getState().setConsumer({ customerId: 7, name: "João", document: "" });
      usePdvStore.getState().addItem(product());
      usePdvStore.getState().setFirstPurchase(true);
      const [line] = usePdvStore.getState().items;

      usePdvStore.getState().removeItem(line.id);

      expect(usePdvStore.getState().consumer).toMatchObject({ customerId: 7, firstPurchase: null });
    });

    it("pergunta na venda sem cliente e na do cliente cadastrado agora; não na reedição nem no cadastro antigo", () => {
      expect(asksFirstPurchase(EMPTY_CONSUMER, false)).toBe(true);
      expect(asksFirstPurchase({ ...EMPTY_CONSUMER, customerId: 31, registeredNow: true }, false)).toBe(true);
      expect(asksFirstPurchase({ ...EMPTY_CONSUMER, customerId: 3 }, false)).toBe(false);
      expect(asksFirstPurchase(EMPTY_CONSUMER, true)).toBe(false);
    });
  });

  describe("encerramento da venda", () => {
    it("deve limpar carrinho, desconto e edição ao finalizar", () => {
      usePdvStore.getState().addItem(product());
      usePdvStore.getState().applyGlobalDiscount(5);
      usePdvStore.getState().setEditingSaleId(42);

      usePdvStore.getState().finishSale();

      const state = usePdvStore.getState();
      expect(state.items).toHaveLength(0);
      expect(state.globalDiscount).toBe(0);
      expect(state.editingSaleId).toBeNull();
      expect(state.status).toBe("IDLE");
    });

    it("deve descartar a venda em andamento ao cancelar", () => {
      usePdvStore.getState().addItem(product());
      usePdvStore.getState().cancelSale();

      expect(usePdvStore.getState().items).toHaveLength(0);
      expect(usePdvStore.getState().status).toBe("IDLE");
    });
  });

  describe("chave de idempotência da venda", () => {
    it("deve gerar a chave uma vez e reutilizá-la nas retentativas", () => {
      // Regressão da venda duplicada: cada clique em "Confirmar" gerava chave
      // nova, então a retentativa após um 504 (com a venda já gravada no
      // servidor) criava uma SEGUNDA venda que o índice único não barrava. A
      // chave é do checkout: a mesma em toda tentativa da mesma venda.
      const generate = vi.fn(() => `chave-${generate.mock.calls.length}`);

      const first = usePdvStore.getState().ensureSaleClientReference(generate);
      const second = usePdvStore.getState().ensureSaleClientReference(generate);

      expect(first).toBe("chave-1");
      expect(second).toBe(first);
      expect(generate).toHaveBeenCalledTimes(1);
    });

    it("deve descartar a chave quando a venda confirma", () => {
      const generate = vi.fn(() => `chave-${generate.mock.calls.length}`);

      const before = usePdvStore.getState().ensureSaleClientReference(generate);
      usePdvStore.getState().finishSale();
      const after = usePdvStore.getState().ensureSaleClientReference(generate);

      expect(after).not.toBe(before);
    });

    it("deve descartar a chave quando a venda é cancelada", () => {
      const generate = vi.fn(() => `chave-${generate.mock.calls.length}`);

      usePdvStore.getState().ensureSaleClientReference(generate);
      usePdvStore.getState().cancelSale();

      expect(usePdvStore.getState().saleClientReference).toBeNull();
    });

    it("deve descartar a chave ao pausar a venda", () => {
      // A chave pertence à venda pausada; mantê-la faria a próxima venda nova
      // reutilizar a chave de outra venda e ser engolida como "duplicada".
      const generate = vi.fn(() => `chave-${generate.mock.calls.length}`);

      usePdvStore.getState().addItem(product());
      usePdvStore.getState().ensureSaleClientReference(generate);
      usePdvStore.getState().holdSale();

      expect(usePdvStore.getState().saleClientReference).toBeNull();
    });

    it("deve descartar a chave ao encerrar a sessão", () => {
      const generate = vi.fn(() => `chave-${generate.mock.calls.length}`);

      usePdvStore.getState().ensureSaleClientReference(generate);
      usePdvStore.getState().clearSession();

      expect(usePdvStore.getState().saleClientReference).toBeNull();
    });
  });

  describe("vendas em espera", () => {
    it("deve guardar a venda em andamento e liberar o caixa", () => {
      const { addItem } = usePdvStore.getState();
      addItem(product({ quantity: 3 }));
      usePdvStore.getState().applyGlobalDiscount(5);
      usePdvStore.getState().setConsumer({ customerId: null, name: "Maria", document: "123" });

      const held = usePdvStore.getState().holdSale();

      expect(held).not.toBeNull();
      expect(held!.total).toBe(25);
      expect(held!.consumer.name).toBe("Maria");

      const state = usePdvStore.getState();
      expect(state.heldSales).toHaveLength(1);
      expect(state.items).toHaveLength(0);
      expect(state.status).toBe("IDLE");
      expect(state.globalDiscount).toBe(0);
      expect(state.consumer).toEqual(EMPTY_CONSUMER);
    });

    it("não deve pausar com o carrinho vazio", () => {
      expect(usePdvStore.getState().holdSale()).toBeNull();
      expect(usePdvStore.getState().heldSales).toHaveLength(0);
    });

    it("a reedição traz o cliente DA venda, e não o que estava no carrinho", () => {
      // O botão Cliente funciona com o carrinho vazio: a Maria escolhida antes de
      // abrir a reedição não pode ir parar na venda do João.
      usePdvStore.getState().setConsumer({ customerId: 3, name: "Maria", document: "" });
      const items: PdvItem[] = [{ ...product(), id: "linha-1" }];

      usePdvStore
        .getState()
        .loadSaleForEditing(
          99,
          items,
          0,
          consumerFromSale({ customerId: 7, customerName: "João", customerDocument: null }),
        );
      expect(usePdvStore.getState().consumer).toMatchObject({ customerId: 7, name: "João" });

      // Venda sem cliente reeditada continua sem cliente, com o CPF na nota dela.
      usePdvStore.getState().setConsumer({ customerId: 3, name: "Maria", document: "" });
      usePdvStore
        .getState()
        .loadSaleForEditing(
          98,
          items,
          0,
          consumerFromSale({ customerId: null, customerName: null, customerDocument: "111" }),
        );
      expect(usePdvStore.getState().consumer).toMatchObject({ customerId: null, name: "", document: "111" });
    });

    it("não deve pausar durante a reedição de uma venda já gravada", () => {
      const items: PdvItem[] = [{ ...product(), id: "linha-1" }];
      usePdvStore.getState().loadSaleForEditing(99, items, 0);

      expect(usePdvStore.getState().holdSale()).toBeNull();
      expect(usePdvStore.getState().heldSales).toHaveLength(0);
    });

    it("deve devolver a venda em espera ao carrinho e tirá-la da fila", () => {
      usePdvStore.getState().addItem(product({ quantity: 2 }));
      usePdvStore.getState().setConsumer({ customerId: 7, name: "João", document: "999" });
      const held = usePdvStore.getState().holdSale()!;

      const resumed = usePdvStore.getState().resumeHeldSale(held.id);

      expect(resumed?.id).toBe(held.id);

      const state = usePdvStore.getState();
      expect(state.heldSales).toHaveLength(0);
      expect(state.status).toBe("SELLING");
      expect(state.items).toHaveLength(1);
      expect(state.consumer.customerId).toBe(7);
    });

    it("não deve retomar por cima de um carrinho com itens", () => {
      usePdvStore.getState().addItem(product());
      const held = usePdvStore.getState().holdSale()!;
      usePdvStore.getState().addItem(product({ productId: 2, name: "OUTRO" }));

      expect(usePdvStore.getState().resumeHeldSale(held.id)).toBeNull();
      expect(usePdvStore.getState().heldSales).toHaveLength(1);
    });

    it("deve empilhar a mais recente no topo da fila", () => {
      usePdvStore.getState().addItem(product());
      const first = usePdvStore.getState().holdSale()!;
      usePdvStore.getState().addItem(product({ productId: 2, name: "OUTRO" }));
      const second = usePdvStore.getState().holdSale()!;

      expect(usePdvStore.getState().heldSales.map((sale) => sale.id)).toEqual([second.id, first.id]);
    });

    it("deve descartar uma venda em espera", () => {
      usePdvStore.getState().addItem(product());
      const held = usePdvStore.getState().holdSale()!;

      usePdvStore.getState().discardHeldSale(held.id);

      expect(usePdvStore.getState().heldSales).toHaveLength(0);
    });

    it("deve manter a fila de espera ao encerrar a sessão do operador", () => {
      usePdvStore.getState().addItem(product());
      usePdvStore.getState().holdSale();

      usePdvStore.getState().clearSession();

      expect(usePdvStore.getState().heldSales).toHaveLength(1);
    });
  });

  describe("consumidor", () => {
    it("deve limpar o consumidor ao finalizar a venda", () => {
      usePdvStore.getState().addItem(product());
      usePdvStore.getState().setConsumer({ customerId: 3, name: "Ana", document: "111" });

      usePdvStore.getState().finishSale();

      expect(usePdvStore.getState().consumer).toEqual(EMPTY_CONSUMER);
    });

    it("deve limpar o consumidor ao cancelar a venda", () => {
      usePdvStore.getState().setConsumer({ customerId: null, name: "Ana", document: "" });

      usePdvStore.getState().cancelSale();

      expect(usePdvStore.getState().consumer).toEqual(EMPTY_CONSUMER);
    });
  });

  describe("tamanho da fonte", () => {
    beforeEach(() => {
      usePdvStore.getState().resetFontScale();
    });

    it("deve abrir em 100% quando não há preferência salva", async () => {
      // A escala inicial é lida na carga do módulo, então o teste precisa de uma
      // instância nova. Number(null) é zero, que é um índice válido: sem tratar
      // a ausência da chave, o PDV abriria na menor fonte sem ninguém ter pedido.
      localStorage.removeItem("pdv-font-scale-index");
      vi.resetModules();

      const fresh = await import("./use-pdv-store");

      expect(fresh.FONT_SCALES[fresh.usePdvStore.getState().fontScaleIndex]).toBe(1);
    });

    it("deve abrir com o tamanho que o operador tinha escolhido", async () => {
      localStorage.setItem("pdv-font-scale-index", "4");
      vi.resetModules();

      const fresh = await import("./use-pdv-store");

      expect(fresh.usePdvStore.getState().fontScaleIndex).toBe(4);
      localStorage.removeItem("pdv-font-scale-index");
    });

    it("deve migrar quem estava na escala removida para o maior tamanho atual", async () => {
      // A escala de 135% saiu em 01/09/2026 porque esticava o layout além do que
      // a tela do caixa comporta. Quem a tinha salva no navegador precisa cair no
      // maior tamanho que sobrou — voltar para 100% pareceria a preferência ter
      // sumido sozinha.
      localStorage.setItem("pdv-font-scale-index", "5");
      vi.resetModules();

      const fresh = await import("./use-pdv-store");

      expect(fresh.FONT_SCALES[fresh.usePdvStore.getState().fontScaleIndex]).toBe(1.2);
      localStorage.removeItem("pdv-font-scale-index");
    });

    it("não deve passar de 120%, o teto que a tela do caixa comporta", () => {
      for (let step = 0; step < 10; step += 1) usePdvStore.getState().stepFontScale(1);

      expect(FONT_SCALES[usePdvStore.getState().fontScaleIndex]).toBe(1.2);
    });

    it("deve aumentar e diminuir um degrau por vez", () => {
      const start = usePdvStore.getState().fontScaleIndex;

      usePdvStore.getState().stepFontScale(1);
      expect(usePdvStore.getState().fontScaleIndex).toBe(start + 1);

      usePdvStore.getState().stepFontScale(-1);
      expect(usePdvStore.getState().fontScaleIndex).toBe(start);
    });

    it("não deve passar do menor tamanho", () => {
      for (let step = 0; step < 10; step += 1) usePdvStore.getState().stepFontScale(-1);

      expect(usePdvStore.getState().fontScaleIndex).toBe(0);
    });

    it("deve voltar ao padrão de 100%", () => {
      usePdvStore.getState().stepFontScale(1);
      usePdvStore.getState().resetFontScale();

      expect(document.documentElement.style.fontSize).toBe("100%");
    });
  });

  describe("venda em andamento sobrevivendo ao F5", () => {
    afterEach(() => localStorage.removeItem("pdv-current-sale"));

    it("deve guardar o carrinho no navegador a cada mudança", () => {
      usePdvStore.getState().addItem(product());
      usePdvStore.getState().applyGlobalDiscount(3);

      const gravado = JSON.parse(localStorage.getItem("pdv-current-sale")!);
      expect(gravado.items).toHaveLength(1);
      expect(gravado.globalDiscount).toBe(3);
    });

    it("deve reabrir a venda que estava na tela quando ela recarrega", async () => {
      // O F5 no meio da venda acontece — atualização do app, travamento do
      // navegador, toque errado no touchscreen — e o carrinho sumia inteiro,
      // com o cliente no balcão e os produtos já bipados.
      localStorage.setItem(
        "pdv-current-sale",
        JSON.stringify({
          v: 1,
          items: [{ ...product(), id: "linha-1", quantity: 3 }],
          globalDiscount: 2,
          consumer: { customerId: null, name: "", document: "12345678909" },
          coupon: null,
          editingSaleId: 42,
          saleClientReference: "chave-da-venda",
        }),
      );
      vi.resetModules();

      const fresh = await import("./use-pdv-store");
      const state = fresh.usePdvStore.getState();

      expect(state.items).toHaveLength(1);
      expect(state.items[0].quantity).toBe(3);
      expect(state.globalDiscount).toBe(2);
      expect(state.consumer.document).toBe("12345678909");
      expect(state.editingSaleId).toBe(42);
      // A chave de idempotência é o campo que mais precisa sobreviver: com ela,
      // o reenvio de uma venda que já chegou ao servidor é reconhecido como a
      // mesma; sem ela, o servidor gravaria uma segunda venda idêntica.
      expect(state.saleClientReference).toBe("chave-da-venda");
      expect(state.status).toBe("SELLING");
    });

    it("não deve voltar direto para a tela de pagamento", async () => {
      // O que o checkout tinha na mão (formas, parcelas, valor recebido) não é
      // persistido. Reabri-lo vazio por cima do carrinho seria pior do que
      // devolver a venda — o operador clica em FINALIZAR de novo.
      localStorage.setItem(
        "pdv-current-sale",
        JSON.stringify({
          v: 1,
          items: [{ ...product(), id: "linha-1" }],
          globalDiscount: 0,
          consumer: EMPTY_CONSUMER,
          coupon: null,
          editingSaleId: null,
          saleClientReference: null,
        }),
      );
      vi.resetModules();

      const fresh = await import("./use-pdv-store");

      expect(fresh.usePdvStore.getState().status).toBe("SELLING");
    });

    it("deve abrir com o caixa livre quando o que estava guardado não serve", async () => {
      // Formato antigo ou chave corrompida: um PDV que abre com carrinho vazio é
      // recuperável (basta bipar de novo); um que não abre, não.
      localStorage.setItem("pdv-current-sale", '{"v":99,"items":[{"id":"x"}]}');
      vi.resetModules();

      const fresh = await import("./use-pdv-store");

      expect(fresh.usePdvStore.getState().items).toHaveLength(0);
      expect(fresh.usePdvStore.getState().status).toBe("IDLE");
    });

    it("deve esvaziar o guardado quando a venda é cancelada", () => {
      usePdvStore.getState().addItem(product());
      usePdvStore.getState().cancelSale();

      const gravado = JSON.parse(localStorage.getItem("pdv-current-sale")!);
      expect(gravado.items).toHaveLength(0);
      expect(gravado.saleClientReference).toBeNull();
    });
  });

  describe("realce do item recém-bipado", () => {
    it("deve apontar a linha criada pelo bipe", () => {
      usePdvStore.getState().addItem(product());

      const state = usePdvStore.getState();
      expect(state.lastAddedItemId).toBe(state.items[0].id);
      expect(state.lastAddedSeq).toBe(1);
    });

    it("deve apontar a linha que já existia quando o mesmo produto é bipado de novo", () => {
      // Bipar duas vezes não cria linha nova, só soma a quantidade. O contador
      // precisa avançar mesmo assim: é ele que faz o realce piscar outra vez, e
      // sem isso o segundo bipe não teria confirmação nenhuma na tela.
      usePdvStore.getState().addItem(product());
      const primeiraLinha = usePdvStore.getState().items[0].id;

      usePdvStore.getState().addItem(product());

      const state = usePdvStore.getState();
      expect(state.items).toHaveLength(1);
      expect(state.lastAddedItemId).toBe(primeiraLinha);
      expect(state.lastAddedSeq).toBe(2);
    });

    it("deve esquecer a linha realçada quando o carrinho é esvaziado", () => {
      usePdvStore.getState().addItem(product());
      usePdvStore.getState().cancelSale();

      expect(usePdvStore.getState().lastAddedItemId).toBeNull();
    });
  });

  describe("edição de venda", () => {
    it("deve carregar os itens da venda e marcar qual está em edição", () => {
      const items: PdvItem[] = [{ ...product(), id: "linha-1", quantity: 2, discount: 1 }];

      usePdvStore.getState().loadSaleForEditing(99, items, 5);

      const state = usePdvStore.getState();
      expect(state.editingSaleId).toBe(99);
      expect(state.status).toBe("SELLING");
      expect(state.globalDiscount).toBe(5);
      expect(state.getSubtotal()).toBe(18);
      expect(state.getTotal()).toBe(13);
    });

    it("não realoca promoção na reedição — a parcela já está no desconto gravado", () => {
      // A venda gravada guarda o preço praticado: R$ 10,00 de tabela com R$ 4,00
      // de desconto, dos quais a promoção pagou parte. Realocar somaria o
      // desconto do cartaz por cima dele mesmo, e a reedição cobraria menos que a
      // venda original.
      const items: PdvItem[] = [
        { ...product(), id: "linha-1", productGroupId: 10, quantity: 1, discount: 4 },
      ];

      usePdvStore.setState({ promotions: [promocao()] });
      usePdvStore.getState().loadSaleForEditing(99, items, 0);

      const state = usePdvStore.getState();
      expect(state.getTotal()).toBe(6);
      expect(state.getSaleLines()[0].promotionId).toBeUndefined();
    });
  });

  describe("promoções", () => {
    beforeEach(() => {
      usePdvStore.setState({ promotions: [promocao()] });
    });

    it("deve abater a promoção no total sem tocar no desconto da linha", () => {
      usePdvStore.getState().addItem(product({ productGroupId: 10, quantity: 2 }));

      const state = usePdvStore.getState();
      // Duas canecas de R$ 10,00 a R$ 6,00 pelo cartaz.
      expect(state.getSubtotal()).toBe(12);
      expect(state.getTotal()).toBe(12);
      // A linha do carrinho continua crua: o preço da promoção é DERIVADO, e
      // gravá-lo no item faria a próxima bipada abatê-lo de novo.
      expect(state.items[0].discount).toBe(0);
    });

    it("deve congelar o instante no primeiro item e soltá-lo ao esvaziar o carrinho", () => {
      usePdvStore.setState({ promotionInstant: null });
      usePdvStore.getState().addItem(product({ productGroupId: 10 }));

      expect(usePdvStore.getState().promotionInstant).toBeTruthy();

      usePdvStore.getState().cancelSale();
      expect(usePdvStore.getState().promotionInstant).toBeNull();
    });

    it("deve dividir a venda no limite e deixar o excedente a preço normal", () => {
      usePdvStore.setState({ promotions: [promocao({ maxQuantityPerSale: 3 })] });
      usePdvStore.getState().addItem(product({ productGroupId: 10, quantity: 5 }));

      const linhas = usePdvStore.getState().getSaleLines();
      expect(linhas).toHaveLength(2);
      expect(linhas[0]).toMatchObject({ quantity: 3, discount: 4, promotionId: 1 });
      expect(linhas[1]).toMatchObject({ quantity: 2, discount: 0, promotionId: null });
      // 3 × 6,00 + 2 × 10,00
      expect(usePdvStore.getState().getTotal()).toBe(38);
    });

    it("deve valer para a venda inteira quando o operador libera o limite", () => {
      usePdvStore.setState({ promotions: [promocao({ maxQuantityPerSale: 3 })] });
      usePdvStore.getState().addItem(product({ productGroupId: 10, quantity: 5 }));

      usePdvStore.getState().togglePromotionLimit(1);

      expect(usePdvStore.getState().getSaleLines()).toHaveLength(1);
      expect(usePdvStore.getState().getTotal()).toBe(30);
    });

    it("a liberação morre com a venda — o próximo cliente da fila não a herda", () => {
      usePdvStore.getState().addItem(product({ productGroupId: 10 }));
      usePdvStore.getState().togglePromotionLimit(1);
      usePdvStore.getState().finishSale();

      expect(usePdvStore.getState().releasedPromotions).toEqual([]);
    });

    it("a liberação morre também quando o carrinho é esvaziado item a item", () => {
      // REGRESSÃO: `removeItem` não limpava nada além dos itens. O cliente desistia,
      // o operador removia a linha, e o PRÓXIMO da fila levava dez copos no preço
      // do cartaz sem ninguém ter liberado o limite.
      usePdvStore.setState({ promotions: [promocao({ maxQuantityPerSale: 3 })] });
      usePdvStore.getState().addItem(product({ productGroupId: 10, quantity: 5 }));
      usePdvStore.getState().togglePromotionLimit(1);

      usePdvStore.getState().removeItem(usePdvStore.getState().items[0].id);

      const state = usePdvStore.getState();
      expect(state.status).toBe("IDLE");
      expect(state.releasedPromotions).toEqual([]);
      expect(state.promotionInstant).toBeNull();
      expect(state.salePromotions).toBeNull();
    });

    it("o operador pode retravar o limite que liberou por engano", () => {
      usePdvStore.setState({ promotions: [promocao({ maxQuantityPerSale: 3 })] });
      usePdvStore.getState().addItem(product({ productGroupId: 10, quantity: 5 }));

      usePdvStore.getState().togglePromotionLimit(1);
      expect(usePdvStore.getState().getTotal()).toBe(30);

      usePdvStore.getState().togglePromotionLimit(1);
      expect(usePdvStore.getState().getTotal()).toBe(38);
    });

    it("congela a lista de promoções na venda: o tique de 5 minutos não muda o preço", () => {
      // O relógio congelado não basta. `usePromotions` troca a lista inteira a cada
      // cinco minutos, e se o tique cair com o diálogo de pagamento aberto — onde o
      // valor a receber foi gravado uma vez só — o total do payload deixa de fechar
      // com a soma das formas e o servidor RECUSA a venda.
      usePdvStore.getState().addItem(product({ productGroupId: 10, quantity: 2 }));
      expect(usePdvStore.getState().getTotal()).toBe(12);

      usePdvStore.getState().setPromotions([]);

      expect(usePdvStore.getState().getTotal()).toBe(12);
      // A lista viva foi trocada; só a congelada é que decide esta venda.
      expect(usePdvStore.getState().promotions).toEqual([]);
    });

    it("a próxima venda já nasce com a lista nova", () => {
      usePdvStore.getState().addItem(product({ productGroupId: 10 }));
      usePdvStore.getState().setPromotions([]);
      usePdvStore.getState().finishSale();

      usePdvStore.getState().addItem(product({ productGroupId: 10 }));

      expect(usePdvStore.getState().getTotal()).toBe(10);
    });

    it("a liberação acompanha a venda pausada e volta com ela", () => {
      usePdvStore.setState({ promotions: [promocao({ maxQuantityPerSale: 3 })] });
      usePdvStore.getState().addItem(product({ productGroupId: 10, quantity: 5 }));
      usePdvStore.getState().togglePromotionLimit(1);

      const held = usePdvStore.getState().holdSale();
      expect(held?.releasedPromotions).toEqual([1]);
      expect(usePdvStore.getState().releasedPromotions).toEqual([]);

      usePdvStore.getState().resumeHeldSale(held!.id);
      // Sem a liberação de volta, o total cairia sozinho de R$ 30,00 para
      // R$ 38,00 com o cliente esperando no balcão.
      expect(usePdvStore.getState().releasedPromotions).toEqual([1]);
      expect(usePdvStore.getState().getTotal()).toBe(30);
    });

    it("a venda retomada relê o relógio: a relâmpago encerrada não vale mais", () => {
      usePdvStore.getState().addItem(product({ productGroupId: 10 }));
      const held = usePdvStore.getState().holdSale();

      // A promoção terminou enquanto a venda esperava no balcão.
      usePdvStore.setState({
        promotions: [promocao({ validUntil: "2020-01-01T00:00:00" })],
      });
      usePdvStore.getState().resumeHeldSale(held!.id);

      expect(usePdvStore.getState().getTotal()).toBe(10);
      expect(held?.total).toBe(6);
    });
  });
});

describe("usePdvStore — refreshAvailableStock, a volta do Corrigir estoque", () => {
  beforeEach(() => usePdvStore.getState().cancelSale());
  afterEach(() => usePdvStore.getState().cancelSale());

  it("troca o saldo disponível das linhas do produto pelo do servidor", () => {
    usePdvStore.getState().addItem(product({ productId: 7, availableStock: 1 }));
    usePdvStore.getState().addItem(product({ productId: 8, availableStock: 3 }));

    usePdvStore.getState().refreshAvailableStock([{ productId: 7, stock: 12 }]);

    const porProduto = new Map(
      usePdvStore.getState().items.map((item) => [item.productId, item.availableStock]),
    );
    expect(porProduto.get(7)).toBe(12);
    expect(porProduto.get(8)).toBe(3);
  });

  it("na reedição de venda o saldo novo soma as unidades que a própria venda levou", () => {
    // REGRESSÃO (revisão da fase 3, 21/10/2026): a reedição ficava de fora, e o
    // "+" seguia recusando com o saldo de antes da correção.
    usePdvStore.getState().loadSaleForEditing(
      55,
      [
        { ...product({ productId: 7, quantity: 2, availableStock: 2 }), id: "1", editReservedQuantity: 2 },
        // Acrescentada durante a reedição: não tem reserva.
        { ...product({ productId: 8, quantity: 1, availableStock: 1 }), id: "2" },
      ],
      0,
      EMPTY_CONSUMER,
    );

    usePdvStore.getState().refreshAvailableStock([
      { productId: 7, stock: 3 },
      { productId: 8, stock: 4 },
    ]);

    const porProduto = new Map(
      usePdvStore.getState().items.map((item) => [item.productId, item.availableStock]),
    );
    expect(porProduto.get(7)).toBe(5);
    expect(porProduto.get(8)).toBe(4);
  });
});
