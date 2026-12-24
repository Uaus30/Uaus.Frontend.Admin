import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SaleDto } from "@workspace/api-client-react";
import { useEditSaleHeader } from "../useEditSaleHeader";

const mocks = vi.hoisted(() => ({
  updateSaleHeader: vi.fn(() => Promise.resolve(null)),
  updateSaleBuyerAnswers: vi.fn(() => Promise.resolve()),
  toast: vi.fn(),
  closings: [] as Array<{ id: number; periodStart: string; periodEnd: string }>,
}));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  updateSaleHeader: mocks.updateSaleHeader,
  updateSaleBuyerAnswers: mocks.updateSaleBuyerAnswers,
  useGetFinancialClosings: () => ({ data: { data: mocks.closings } }),
}));

vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

/** Venda do PDV: cartão em 3x com taxa, total R$ 90. */
const venda = {
  id: 1945,
  createdAt: "2026-10-05T14:32:10",
  total: 90,
  discount: 0,
  customerId: 7,
  notes: "embrulhar",
  paymentStatus: 2,
  payments: [
    {
      id: 1,
      saleId: 1945,
      paymentMethodId: 4,
      paymentMethodInstallmentId: 11,
      amount: 90,
      installments: 3,
      transactionFee: 2.7,
      sequence: 1,
    },
  ],
} as unknown as SaleDto;

function renderEdit(
  methods: Array<{ id: number; isActive?: boolean }> = [{ id: 4 }, { id: 5 }],
  sale = venda,
) {
  const onSaved = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const view = renderHook(() => useEditSaleHeader(sale, methods, onSaved), { wrapper });
  return { ...view, onSaved, client };
}

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  mocks.closings = [];
});

describe("useEditSaleHeader — corrigir a venda registrada (06/10/2026)", () => {
  it("começa do que está gravado, com a hora da API cortada da string", async () => {
    const { result } = renderEdit();

    await waitFor(() => expect(result.current.when).toEqual({ date: "2026-10-05", time: "14:32" }));
    expect(result.current.customerId).toBe(7);
    expect(result.current.notes).toBe("embrulhar");
  });

  it("corrigir só a observação devolve a forma com parcelas, parcelamento e taxa intactos", async () => {
    // Sem eles o servidor entenderia que a forma mudou — e numa venda de caixa
    // fechado recusaria a correção só da observação.
    const { result, onSaved, client } = renderEdit();
    await waitFor(() => expect(result.current.payments).toHaveLength(1));
    // O detalhe que estava aberto antes da correção, com a observação velha.
    client.setQueryData(["sale-details", 1945], venda);

    act(() => result.current.setNotes("embrulhar para presente"));
    await act(() => result.current.submit());

    expect(mocks.updateSaleHeader).toHaveBeenCalledWith(1945, {
      occurredAt: "2026-10-05T14:32:00",
      customerId: 7,
      notes: "embrulhar para presente",
      payments: [
        {
          paymentMethodId: 4,
          amount: 90,
          installments: 3,
          paymentMethodInstallmentId: 11,
          transactionFee: 2.7,
        },
      ],
    });
    expect(onSaved).toHaveBeenCalled();
    // Descartado, e não só invalidado: ao reabrir, o detalhe não pode mostrar a
    // versão velha — "Corrigir venda" nela desfaria a correção.
    expect(client.getQueryData(["sale-details", 1945])).toBeUndefined();
  });

  it("levar a data para um mês fechado avisa; andar dentro do mesmo mês fechado, não", async () => {
    // Decisão do dono (06/10/2026, opção b). Dentro do mesmo período o total dele
    // não muda, e o fechamento continua certo.
    mocks.closings = [{ id: 3, periodStart: "2026-09-01T00:00:00", periodEnd: "2026-09-30T00:00:00" }];
    const { result } = renderEdit();
    await waitFor(() => expect(result.current.payments).toHaveLength(1));

    act(() => result.current.setWhen({ date: "2026-09-20", time: "10:00" }));
    expect(result.current.closedPeriodNotices).toEqual([
      expect.stringContaining("de 01/09/2026 a 30/09/2026"),
    ]);

    await act(() => result.current.submit());
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Venda corrigida.",
        description: expect.stringContaining("desatualizado"),
      }),
    );
  });

  it("de um mês fechado para outro mês fechado, o aviso e o toast citam os dois fechamentos", async () => {
    // A receita sai de setembro e entra em agosto: os dois ficam desatualizados,
    // e avisar só um faria o dono refazer só um.
    mocks.closings = [
      { id: 3, periodStart: "2026-09-01T00:00:00", periodEnd: "2026-09-30T00:00:00" },
      { id: 2, periodStart: "2026-08-01T00:00:00", periodEnd: "2026-08-31T00:00:00" },
    ];
    const { result } = renderEdit(undefined, { ...venda, createdAt: "2026-09-01T10:00:00" } as SaleDto);
    await waitFor(() => expect(result.current.payments).toHaveLength(1));

    act(() => result.current.setWhen({ date: "2026-08-31", time: "10:00" }));
    expect(result.current.closedPeriodNotices).toEqual([
      expect.stringContaining("de 01/08/2026 a 31/08/2026"),
      expect.stringContaining("de 01/09/2026 a 30/09/2026"),
    ]);

    await act(() => result.current.submit());
    const toastDaCorrecao = mocks.toast.mock.calls.find(([arg]) => arg.title === "Venda corrigida.")?.[0];
    expect(toastDaCorrecao?.description).toContain("01/08/2026 a 31/08/2026");
    expect(toastDaCorrecao?.description).toContain("01/09/2026 a 30/09/2026");
  });

  it("dividir em outra forma escolhe uma ATIVA, nunca a desativada", async () => {
    const { result } = renderEdit([{ id: 4 }, { id: 6, isActive: false }, { id: 5 }]);
    await waitFor(() => expect(result.current.payments).toHaveLength(1));

    act(() => result.current.addPayment());

    expect(result.current.payments.map((payment) => payment.paymentMethodId)).toEqual([4, 5]);
  });

  it("sem mexer na data, o relógio do celular atrasado não trava a correção", async () => {
    // Venda das 14:32 no PDV; o celular marca 14:31. A data não foi mexida, então
    // não há "futuro" a recusar — quem confere a data é o servidor.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 5, 14, 31, 0));
    const { result } = renderEdit();
    await waitFor(() => expect(result.current.payments).toHaveLength(1));
    expect(result.current.dateChanged).toBe(false);

    await act(() => result.current.submit());
    expect(mocks.updateSaleHeader).toHaveBeenCalledTimes(1);

    // Mexendo na data para o futuro, a tela recusa antes do servidor.
    act(() => result.current.setWhen({ date: "2026-10-05", time: "18:00" }));
    expect(result.current.dateChanged).toBe(true);
    await act(() => result.current.submit());
    expect(mocks.updateSaleHeader).toHaveBeenCalledTimes(1);
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ description: "A data da venda não pode ser no futuro." }),
    );
  });

  it("a recusa do servidor vira o toast com a frase dele, e a modal fica aberta", async () => {
    const { result, onSaved } = renderEdit();
    await waitFor(() => expect(result.current.payments).toHaveLength(1));
    mocks.updateSaleHeader.mockRejectedValueOnce(new Error("O caixa desta venda já foi fechado"));

    await act(() => result.current.submit());

    expect(onSaved).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" }));
  });
});

describe("useEditSaleHeader — corrigir as perguntas do balcão (23/12/2026)", () => {
  /** Venda sem cliente, com a resposta errada marcada no caixa. */
  const anonima = {
    ...venda,
    customerId: null,
    firstPurchase: true,
    observedGender: "Male",
    observedAgeRange: "From18To34",
  } as unknown as SaleDto;

  it("corrigir só a resposta não regrava a venda, e o relatório de perfil é relido", async () => {
    // Regravar o cabeçalho junto faria uma trava de pagamento barrar a correção
    // de um "primeira compra" marcado sem querer.
    const { result, onSaved, client } = renderEdit(undefined, anonima);
    expect(result.current.answers).toEqual({ firstPurchase: true, gender: 2, ageRange: 2 });
    client.setQueryData(["sale-details", 1945], anonima);
    client.setQueryData(["CustomerProfileReport", "2026-10-01", "2026-10-31"], {});

    act(() => result.current.setAnswers({ ...result.current.answers, firstPurchase: false }));
    await act(() => result.current.submit());

    expect(mocks.updateSaleHeader).not.toHaveBeenCalled();
    expect(mocks.updateSaleBuyerAnswers).toHaveBeenCalledWith(1945, { firstPurchase: false });
    expect(client.getQueryData(["sale-details", 1945])).toBeUndefined();
    expect(client.getQueryState(["CustomerProfileReport", "2026-10-01", "2026-10-31"])?.isInvalidated).toBe(
      true,
    );
    expect(onSaved).toHaveBeenCalled();
  });

  it("sem mexer nas respostas, a correção da venda não as manda", async () => {
    const { result } = renderEdit(undefined, anonima);

    act(() => result.current.setNotes("outra observação"));
    await act(() => result.current.submit());

    expect(mocks.updateSaleHeader).toHaveBeenCalledTimes(1);
    expect(mocks.updateSaleBuyerAnswers).not.toHaveBeenCalled();
  });

  it("tirando o cliente e marcando o perfil, a venda é salva antes das respostas", async () => {
    // Na ordem contrária o servidor recusaria: a venda ainda teria cliente.
    const { result } = renderEdit(undefined, { ...venda, firstPurchase: true } as SaleDto);
    expect(result.current.hasCustomer).toBe(true);

    act(() => result.current.setCustomerId(null));
    act(() => result.current.setAnswers({ firstPurchase: true, gender: 1, ageRange: 3 }));
    await act(() => result.current.submit());

    expect(mocks.updateSaleBuyerAnswers).toHaveBeenCalledWith(1945, {
      observedGender: 1,
      observedAgeRange: 3,
    });
    expect(mocks.updateSaleHeader.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.updateSaleBuyerAnswers.mock.invocationCallOrder[0],
    );
  });

  it("perfil pela metade não é enviado", async () => {
    const { result } = renderEdit(undefined, anonima);

    act(() => result.current.setAnswers({ firstPurchase: true, gender: 0, ageRange: 2 }));
    await act(() => result.current.submit());

    expect(mocks.updateSaleBuyerAnswers).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ description: expect.stringContaining("sexo e a idade") }),
    );
  });

  it("venda salva e respostas recusadas: o toast diz qual metade ficou, e o detalhe velho sai do cache", async () => {
    const { result, onSaved, client } = renderEdit(undefined, anonima);
    client.setQueryData(["sale-details", 1945], anonima);
    mocks.updateSaleBuyerAnswers.mockRejectedValueOnce(new Error("sem rede"));

    act(() => result.current.setNotes("outra observação"));
    act(() => result.current.setAnswers({ ...result.current.answers, firstPurchase: false }));
    await act(() => result.current.submit());

    expect(onSaved).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "A venda foi corrigida, mas as respostas não" }),
    );
    expect(client.getQueryData(["sale-details", 1945])).toBeUndefined();
  });
});
