import { beforeEach, describe, expect, it, vi } from "vitest";

const apiGetOrThrow = vi.fn();
const apiPost = vi.fn();
const apiPut = vi.fn();
const apiDelete = vi.fn();
const updatePdvSale = vi.fn();
const getPdvSessionSales = vi.fn();

/** Erro que o cliente HTTP lança quando o servidor **respondeu** recusando. */
class ApiError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  ApiError,
  apiGetOrThrow: (...args: unknown[]) => apiGetOrThrow(...args),
  apiPost: (...args: unknown[]) => apiPost(...args),
  apiPut: (...args: unknown[]) => apiPut(...args),
  apiDelete: (...args: unknown[]) => apiDelete(...args),
  extractCreatedId: vi.fn(),
  cancelSale: vi.fn(),
  updatePdvSale: (...args: unknown[]) => updatePdvSale(...args),
  getPdvSessionSales: (...args: unknown[]) => getPdvSessionSales(...args),
}));

const checkLocalStock = vi.fn();
const consumeLocalStock = vi.fn();
const restoreLocalStock = vi.fn();
const savePendingSale = vi.fn();
const nextOfflineSaleNumber = vi.fn();

vi.mock("@/offline", () => ({
  checkLocalStock: (...args: unknown[]) => checkLocalStock(...args),
  consumeLocalStock: (...args: unknown[]) => consumeLocalStock(...args),
  restoreLocalStock: (...args: unknown[]) => restoreLocalStock(...args),
  savePendingSale: (...args: unknown[]) => savePendingSale(...args),
  nextOfflineSaleNumber: (...args: unknown[]) => nextOfflineSaleNumber(...args),
}));

const {
  computeSaleTotal,
  registerSale,
  restoreCancelledSaleStock,
  updateSale,
  getSessionSales,
  LocalStockError,
} = await import("./sales.service");

/** Carrinho de referência: 2 x R$ 10,00 + 1 x R$ 30,00. */
const ITEMS = [
  { productId: 1, quantity: 2, unitPrice: 10, productName: "Café" },
  { productId: 2, quantity: 1, unitPrice: 30, productName: "Caneta" },
];

/** Cliente cadastrado no caixa sem internet (01/10/2026). */
const NEW_CUSTOMER = {
  name: "Ana do salão",
  email: null,
  phone: "44998764321",
  document: null,
  address: null,
  gender: 1,
  ageRange: 0,
  acquisitionChannel: 3,
  city: "Tapira",
  birthDate: null,
  notes: null,
  registrationSource: 2,
} as const;

/** Payload mínimo de uma venda do PDV. */
function payload(overrides: Record<string, unknown> = {}) {
  return {
    cashRegisterSessionId: 7,
    discount: 0,
    items: ITEMS,
    payments: [{ paymentMethodId: 1, amount: 50 }],
    ...overrides,
  };
}

/** Corpo enviado na chamada de número `index` do apiPost. */
function postBody(index: number) {
  return apiPost.mock.calls[index][1] as Record<string, unknown>;
}

/** Venda gravada na fila offline na chamada de número `index`. */
function queuedSale(index = 0) {
  return savePendingSale.mock.calls[index][0] as Record<string, unknown>;
}

describe("computeSaleTotal", () => {
  it("deve somar quantidade x preço de cada item", () => {
    expect(computeSaleTotal(ITEMS, 0)).toBe(50);
  });

  it("deve subtrair o desconto da venda", () => {
    expect(computeSaleTotal(ITEMS, 12.5)).toBe(37.5);
  });

  it("não deve devolver total negativo", () => {
    expect(computeSaleTotal(ITEMS, 999)).toBe(0);
  });

  it("deve arredondar para duas casas", () => {
    expect(computeSaleTotal([{ productId: 1, quantity: 3, unitPrice: 0.1 }], 0)).toBe(0.3);
  });

  it("deve devolver zero com o carrinho vazio", () => {
    expect(computeSaleTotal([], 0)).toBe(0);
  });
});

// Os testes do `toLocalTimestamp` (que este serviço reexporta) moram com a função,
// em `packages/core/src/format.test.ts`, desde 07/12/2026.

describe("registerSale online", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiPost.mockResolvedValue({
      data: { id: 500, total: 50, createdAt: "2026-07-25T19:00:00", notes: null },
      response: {},
    });
    checkLocalStock.mockResolvedValue([]);
  });

  it("deve gravar a venda inteira em uma única requisição atômica", async () => {
    await registerSale(payload());

    // Antes eram 1 + N requisições, com desfazer manual quando um item falhava.
    expect(apiPost).toHaveBeenCalledTimes(1);
    expect(apiPost.mock.calls[0][0]).toBe("/Pdv/sales");
    // Desconto e acréscimo por item vão junto: nenhum dos dois entra na
    // validação de totais, mas o servidor os usa para auditoria. Sem acréscimo,
    // o par sobe como zero e nulo, que é o que o CHECK do banco exige.
    //
    // A promoção segue a mesma regra do acréscimo: linha sem promoção sobe com o
    // par zerado, porque o CHECK ck_sale_items_promotion_discount recusa parcela
    // sem promoção atribuída.
    expect(postBody(0).items).toEqual([
      {
        productId: 1,
        quantity: 2,
        unitPrice: 10,
        discount: 0,
        surcharge: 0,
        surchargeReason: null,
        promotionId: null,
        promotionDiscount: 0,
      },
      {
        productId: 2,
        quantity: 1,
        unitPrice: 30,
        discount: 0,
        surcharge: 0,
        surchargeReason: null,
        promotionId: null,
        promotionDiscount: 0,
      },
    ]);
  });

  it("deve mandar o instante em que o balcao precificou, junto do da venda", async () => {
    // Os dois são diferentes de propósito: `occurredAt` é o pagamento e
    // `promotionReferenceAt` é o primeiro item. Sem o segundo, a relâmpago que
    // acaba às 18:00 seria descartada na venda que começou 17:59:40 e fechou
    // 18:00:12 — com o cliente já tendo pago o preço do cartaz.
    await registerSale(payload({ promotionReferenceAt: "2026-09-19T17:59:40" }));

    expect(postBody(0).promotionReferenceAt).toBe("2026-09-19T17:59:40");
    expect(postBody(0).occurredAt).not.toBe("2026-09-19T17:59:40");
  });

  it("o desconto do item sobrevive ao caminho online", async () => {
    // REGRESSÃO: a tela montava os itens sem o campo `discount`, e o `?? 0` do
    // serviço gravava zero em toda venda. O desconto sumia dentro do unitPrice,
    // e o backend deixava de distinguir "produto de R$ 8" de "produto de R$ 10
    // com R$ 2 de desconto" — sem isso não há auditoria de desconto nem cupom.
    await registerSale(
      payload({
        items: [{ productId: 1, quantity: 2, unitPrice: 8, discount: 2, productName: "Café" }],
        payments: [{ paymentMethodId: 1, amount: 16 }],
      }),
    );

    const [item] = postBody(0).items as Array<Record<string, number>>;
    expect(item.discount).toBe(2);
    // O contrato do DTO: unitPrice + discount reconstrói o preço de tabela.
    expect(item.unitPrice + item.discount).toBe(10);
  });

  it("deve enviar o total calculado, o desconto e a sessão de caixa", async () => {
    await registerSale(payload({ discount: 5, payments: [{ paymentMethodId: 1, amount: 45 }] }));

    const body = postBody(0);
    expect(body.total).toBe(45);
    expect(body.discount).toBe(5);
    expect(body.cashRegisterSessionId).toBe(7);
  });

  it("deve enviar a chave de idempotência e o momento da venda", async () => {
    await registerSale(payload());

    const body = postBody(0);
    // Sem a referência, um reenvio por timeout duplicaria a venda no servidor.
    expect(body.clientReference).toBeTruthy();
    // Horário local sem fuso: o backend grava a hora que recebe como local.
    expect(body.occurredAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
  });

  it("deve normalizar as formas de pagamento com parcelas e taxa padrão", async () => {
    await registerSale(
      payload({
        payments: [
          { paymentMethodId: 1, amount: 20 },
          {
            paymentMethodId: 4,
            amount: 30,
            installments: 3,
            transactionFee: 1.84,
            paymentMethodInstallmentId: 5,
          },
        ],
      }),
    );

    expect(postBody(0).payments).toEqual([
      {
        paymentMethodId: 1,
        paymentMethodInstallmentId: null,
        amount: 20,
        installments: 1,
        transactionFee: 0,
      },
      {
        paymentMethodId: 4,
        paymentMethodInstallmentId: 5,
        amount: 30,
        installments: 3,
        transactionFee: 1.84,
      },
    ]);
  });

  it("manda o cliente cadastrado sem internet, e só quando não há ID", async () => {
    await registerSale(payload({ newCustomer: NEW_CUSTOMER }));
    await registerSale(payload({ customerId: 9, newCustomer: NEW_CUSTOMER }));

    expect(postBody(0)).toMatchObject({ customerId: null, newCustomer: NEW_CUSTOMER });
    expect(postBody(1)).toMatchObject({ customerId: 9, newCustomer: null });
  });

  it("deve limpar a observação em branco", async () => {
    await registerSale(payload({ notes: "   " }));

    expect(postBody(0).notes).toBeNull();
  });

  it("deve debitar o estoque local da venda gravada no servidor", async () => {
    await registerSale(payload());

    // A base local precisa acompanhar o balcão, senão a próxima venda offline
    // trabalharia com saldo antigo.
    expect(consumeLocalStock).toHaveBeenCalledWith([
      { productId: 1, quantity: 2 },
      { productId: 2, quantity: 1 },
    ]);
  });

  it("deve devolver o número definitivo do cupom", async () => {
    const saved = await registerSale(payload());

    expect(saved).toMatchObject({ id: 500, receiptNumber: 500, offline: false });
  });

  it("deve propagar a recusa do servidor sem enfileirar a venda", async () => {
    apiPost.mockRejectedValue(new ApiError("Estoque insuficiente para o produto informado!"));

    await expect(registerSale(payload())).rejects.toThrow("Estoque insuficiente");

    // O servidor respondeu "não": enfileirar só adiaria o mesmo "não".
    expect(savePendingSale).not.toHaveBeenCalled();
  });

  it("deve enfileirar a venda quando a conexão cai no meio da requisição", async () => {
    apiPost.mockRejectedValue(new TypeError("Failed to fetch"));
    nextOfflineSaleNumber.mockResolvedValue(3);

    const saved = await registerSale(payload());

    // Entre perder a venda e guardá-la para sincronizar, guardar é sempre melhor.
    expect(saved).toMatchObject({ id: null, receiptNumber: "OFF-3", offline: true });
    expect(savePendingSale).toHaveBeenCalledTimes(1);
  });

  it("deve reutilizar a chave de idempotência informada em todas as tentativas", async () => {
    // Regressão: a chave era gerada a cada chamada, então a retentativa manual
    // do operador (após um 504 do proxy com a venda já gravada) subia com chave
    // NOVA e o servidor gravava uma segunda venda idêntica — o índice único de
    // ClientReference não tinha como barrar.
    apiPost.mockRejectedValueOnce(new ApiError("Gateway Timeout", 504));

    await expect(registerSale(payload(), { clientReference: "chave-do-checkout" })).rejects.toThrow(
      "Gateway Timeout",
    );
    await registerSale(payload(), { clientReference: "chave-do-checkout" });

    expect(postBody(0).clientReference).toBe("chave-do-checkout");
    expect(postBody(1).clientReference).toBe("chave-do-checkout");
  });

  it("deve recusar desconto negativo antes de qualquer gravação", async () => {
    // Desconto negativo AUMENTA o total: "-5" numa venda de R$ 50 cobraria
    // R$ 55. Online o servidor recusa; offline a fila só descobriria horas
    // depois, na sincronização.
    await expect(registerSale(payload({ discount: -5 }))).rejects.toThrow("não pode ser negativo");

    expect(apiPost).not.toHaveBeenCalled();
    expect(savePendingSale).not.toHaveBeenCalled();
  });
});

describe("registerSale offline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    checkLocalStock.mockResolvedValue([]);
    nextOfflineSaleNumber.mockResolvedValue(1);
  });

  it("não deve tocar a rede", async () => {
    await registerSale(payload(), { offline: true });

    expect(apiPost).not.toHaveBeenCalled();
  });

  it("guarda na fila o cliente cadastrado sem internet", async () => {
    await registerSale(payload({ newCustomer: NEW_CUSTOMER }), { offline: true });

    expect(queuedSale()).toMatchObject({ customerId: null, newCustomer: NEW_CUSTOMER });
  });

  it("deve gravar a venda na fila com o número provisório", async () => {
    nextOfflineSaleNumber.mockResolvedValue(14);

    const saved = await registerSale(payload(), { offline: true });

    expect(saved).toMatchObject({ id: null, receiptNumber: "OFF-14", offline: true, total: 50 });
    expect(queuedSale()).toMatchObject({ offlineNumber: 14, status: "pending", attempts: 0 });
  });

  it("deve guardar na fila o nome dos produtos e das formas de pagamento", async () => {
    await registerSale(
      payload({
        payments: [{ paymentMethodId: 1, amount: 50, paymentMethodName: "Dinheiro" }],
      }),
      { offline: true },
    );

    // O cupom e a lista de pendências precisam desses nomes, e a base local pode
    // ter mudado quando a venda subir.
    expect(queuedSale().items[0].productName).toBe("Café");
    expect(queuedSale().payments[0].paymentMethodName).toBe("Dinheiro");
  });

  it("o desconto do item sobrevive à fila offline", async () => {
    // A outra metade da regressão: `PendingSaleItem` nem declarava o campo, e o
    // corpo do lote de sincronização o omitia. A venda offline subia com
    // desconto zero enquanto a mesma venda online subia correta.
    await registerSale(
      payload({
        items: [{ productId: 1, quantity: 2, unitPrice: 8, discount: 2, productName: "Café" }],
        payments: [{ paymentMethodId: 1, amount: 16 }],
      }),
      { offline: true },
    );

    const items = queuedSale().items as Array<Record<string, number>>;
    expect(items[0].discount).toBe(2);
  });

  it("deve gravar a venda antes de debitar o estoque", async () => {
    await registerSale(payload(), { offline: true });

    // Ordem inversa deixaria o estoque debitado por uma venda que não existe.
    const saveOrder = savePendingSale.mock.invocationCallOrder[0];
    const consumeOrder = consumeLocalStock.mock.invocationCallOrder[0];
    expect(saveOrder).toBeLessThan(consumeOrder);
  });

  it("deve recusar a venda que não cabe no estoque local", async () => {
    checkLocalStock.mockResolvedValue([{ productId: 1, productName: "Café", requested: 2, available: 1 }]);

    await expect(registerSale(payload(), { offline: true })).rejects.toBeInstanceOf(LocalStockError);

    // Nada é gravado: a mesma regra vale no servidor, e deixar passar só adiaria
    // a recusa para a sincronização.
    expect(savePendingSale).not.toHaveBeenCalled();
    expect(consumeLocalStock).not.toHaveBeenCalled();
  });

  it("deve informar no erro qual produto faltou", async () => {
    checkLocalStock.mockResolvedValue([{ productId: 1, productName: "Café", requested: 5, available: 2 }]);

    await expect(registerSale(payload(), { offline: true })).rejects.toThrow(/Café.*5.*2/);
  });

  it("deve gerar uma referência diferente para cada venda", async () => {
    await registerSale(payload(), { offline: true });
    await registerSale(payload(), { offline: true });

    expect(queuedSale(0).clientReference).not.toBe(queuedSale(1).clientReference);
  });

  it("deve enfileirar com a chave do checkout quando ela é informada", async () => {
    // A mesma garantia do caminho online: a fila é idempotente pela chave, e a
    // chave é da venda, não da tentativa.
    await registerSale(payload(), { offline: true, clientReference: "chave-do-checkout" });

    expect(queuedSale().clientReference).toBe("chave-do-checkout");
  });

  it("deve recusar desconto negativo também offline", async () => {
    await expect(registerSale(payload({ discount: -1 }), { offline: true })).rejects.toThrow(
      "não pode ser negativo",
    );

    expect(savePendingSale).not.toHaveBeenCalled();
    expect(consumeLocalStock).not.toHaveBeenCalled();
  });
});

describe("restoreCancelledSaleStock", () => {
  it("deve devolver à base local o estoque dos itens da venda cancelada", async () => {
    // Regressão: o cancelamento devolvia o estoque só no servidor; a projeção
    // local ficava subestimada até o próximo snapshot e o PDV recusava venda
    // offline de produto que estava na prateleira.
    vi.clearAllMocks();
    apiGetOrThrow.mockResolvedValue({
      items: [
        { id: 900, productId: 1, quantity: 4 },
        { id: 901, productId: 2, quantity: 1 },
      ],
    });

    await restoreCancelledSaleStock(500);

    expect(apiGetOrThrow).toHaveBeenCalledWith("/SaleItems", { saleId: 500, page: 1, size: 200 });
    expect(restoreLocalStock).toHaveBeenCalledWith([
      { productId: 1, quantity: 4 },
      { productId: 2, quantity: 1 },
    ]);
  });
});

describe("venda com vale-troca", () => {
  const payload = {
    cashRegisterSessionId: 7,
    discount: 20,
    items: ITEMS,
    payments: [{ paymentMethodId: 1, amount: 30 }],
    storeCredit: { credits: [{ code: "TR2345", amount: 20 }] },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    checkLocalStock.mockResolvedValue([]);
    consumeLocalStock.mockResolvedValue(undefined);
  });

  it("sem internet não entra na fila: o vale poderia ser gasto em dois caixas", async () => {
    await expect(registerSale(payload, { offline: true })).rejects.toThrow("tire o vale da venda");

    // Enviada e sem resposta: aqui, tirar o vale cobraria o cliente duas vezes.
    apiPost.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(registerSale(payload)).rejects.toThrow("Não mude nada");

    expect(savePendingSale).not.toHaveBeenCalled();
  });

  it("vai no corpo da venda e devolve o vale novo da sobra", async () => {
    apiPost.mockResolvedValue({
      data: {
        id: 9,
        createdAt: "2026-12-22T10:00:00",
        total: 30,
        storeCredits: [{ code: "TR2345", leftoverCode: "TR9999", leftoverAmount: 5 }],
      },
    });

    const saved = await registerSale(payload);

    expect(apiPost.mock.calls[0][1]).toMatchObject({ storeCredit: payload.storeCredit });
    expect(saved.leftoverCredit).toEqual({ code: "TR9999", amount: 5 });
  });

  it("o servidor devolveu a venda gravada antes, com vale: não mostra sucesso", async () => {
    apiPost.mockResolvedValue({ data: { id: 9, total: 30, storeCreditDiscount: 20 } });
    const semVale = { ...payload, storeCredit: undefined, discount: 0 };

    await expect(registerSale(semVale)).rejects.toThrow("venda #9");
    expect(savePendingSale).not.toHaveBeenCalled();
  });

  it("falha da base local depois de gravada não vira falta de internet", async () => {
    apiPost.mockResolvedValue({ data: { id: 9, total: 30, storeCreditDiscount: 20 } });
    consumeLocalStock.mockRejectedValueOnce(new Error("IndexedDB"));

    await expect(registerSale(payload)).resolves.toMatchObject({ id: 9 });
  });
});

describe("updateSale", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updatePdvSale.mockResolvedValue({ id: 500, total: 50 });
    apiGetOrThrow.mockResolvedValue({ id: 500, notes: "Venda anterior" });
  });

  it("deve regravar a venda inteira em uma única requisição atômica", async () => {
    // Antes era PUT no cabeçalho + N DELETE/POST de itens, sem transação: uma
    // falha no meio deixava a venda pela metade. Agora o servidor devolve o
    // estoque dos itens antigos e consome o dos novos em uma transação só.
    await updateSale(500, payload());

    expect(updatePdvSale).toHaveBeenCalledTimes(1);
    expect(updatePdvSale.mock.calls[0][0]).toBe(500);
    expect(apiDelete).not.toHaveBeenCalled();
    expect(updatePdvSale.mock.calls[0][1]).toMatchObject({
      total: 50,
      items: [
        { productId: 1, quantity: 2, unitPrice: 10, discount: 0 },
        { productId: 2, quantity: 1, unitPrice: 30, discount: 0 },
      ],
    });
  });

  it("não deve mandar data vazia na reedição", async () => {
    // Regressão: o corpo ia com `occurredAt: ""` e `clientReference: ""`. O
    // servidor declara `DateTime?` e a string vazia não converte — ele recusava
    // o corpo INTEIRO com "Erro de validação nos dados enviados!", e nenhuma
    // edição do PDV era gravada. Nulo ainda preserva a hora original da venda,
    // que a reedição não deve mudar.
    await updateSale(500, payload());

    const body = updatePdvSale.mock.calls[0][1] as Record<string, unknown>;
    expect(body.occurredAt).toBeNull();
    expect(body.clientReference).toBeNull();
  });

  it("deve manter a observação atual quando nenhuma é informada", async () => {
    // Regressão: `PUT /Pdv/sales/{id}` regrava a venda inteira e a tela de
    // reedição não reenvia a observação, então mandar `null` apagava a
    // observação da venda a cada edição.
    await updateSale(500, payload());

    expect((updatePdvSale.mock.calls[0][1] as Record<string, unknown>).notes).toBe("Venda anterior");
  });

  it("deve gravar a observação informada sem reler a venda", async () => {
    await updateSale(500, payload({ notes: "  Troca de tamanho  " }));

    expect((updatePdvSale.mock.calls[0][1] as Record<string, unknown>).notes).toBe("Troca de tamanho");
    expect(apiGetOrThrow).not.toHaveBeenCalled();
  });
});

describe("getSessionSales", () => {
  it("deve filtrar as vendas pela sessão de caixa", async () => {
    vi.clearAllMocks();
    getPdvSessionSales.mockResolvedValue([{ id: 1 }]);

    const sales = await getSessionSales(7);

    expect(getPdvSessionSales).toHaveBeenCalledWith(7);
    expect(sales).toEqual([{ id: 1 }]);
  });
});

describe("venda sem controle de caixa", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiPost.mockResolvedValue({
      data: { id: 500, total: 50, createdAt: "2026-07-25T19:00:00", notes: null },
      response: {},
    });
    checkLocalStock.mockResolvedValue([]);
    nextOfflineSaleNumber.mockResolvedValue(1);
  });

  it("deve enviar sessão nula quando a loja não controla caixa", async () => {
    // Quem resolve a sessão é o servidor: PdvService.ResolveSaleSessionAsync
    // devolve nulo nesse modo e ignora o que o PDV mandar.
    await registerSale(payload({ cashRegisterSessionId: null }));

    expect(postBody(0).cashRegisterSessionId).toBeNull();
  });

  it("deve guardar sessão nula na fila offline", async () => {
    // A fila precisa aceitar venda sem turno; senão o modo sem caixa funcionaria
    // online e falharia justamente quando a internet cai.
    await registerSale(payload({ cashRegisterSessionId: null }), { offline: true });

    expect(queuedSale().cashRegisterSessionId).toBeNull();
  });
});
