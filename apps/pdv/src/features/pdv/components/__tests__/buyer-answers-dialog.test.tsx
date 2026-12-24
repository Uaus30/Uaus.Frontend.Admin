import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SaleDto } from "@workspace/api-client-react";
import { PDV_TODAY_SALES_QUERY_KEY } from "@/hooks/use-cash-register";

/** Corrigir as respostas do cliente pelo histórico (23/12/2026). Só a rede é dublada. */
const mocks = vi.hoisted(() => ({ updateSaleBuyerAnswers: vi.fn(), toast: vi.fn() }));
vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  updateSaleBuyerAnswers: mocks.updateSaleBuyerAnswers,
}));
vi.mock("@workspace/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/ui")>()),
  useToast: () => ({ toast: mocks.toast }),
}));

const { BuyerAnswersDialog } = await import("../buyer-answers-dialog");
const { useBuyerAnswersDialog } = await import("../../hooks/use-buyer-answers");

const SALE = {
  id: 1945,
  createdAt: "2026-12-23T10:00:00",
  total: 30,
  customerId: null,
  firstPurchase: true,
  observedGender: "Male",
  observedAgeRange: "From18To34",
} as unknown as SaleDto;

function show(sale: SaleDto = SALE) {
  const client = new QueryClient();
  client.setQueryData([PDV_TODAY_SALES_QUERY_KEY], [sale]);
  render(
    <QueryClientProvider client={client}>
      <BuyerAnswersDialog />
    </QueryClientProvider>,
  );
  act(() => useBuyerAnswersDialog.getState().show(sale));
  return client;
}

const option = (name: string) => screen.getByRole("radio", { name });
const save = () => screen.getByRole<HTMLButtonElement>("button", { name: "Salvar" });

beforeEach(() => {
  vi.clearAllMocks();
  act(() => useBuyerAnswersDialog.getState().close());
  mocks.updateSaleBuyerAnswers.mockResolvedValue(undefined);
});

describe("BuyerAnswersDialog", () => {
  it("troca a resposta errada, fecha e relê as vendas do dia", async () => {
    const client = show();
    expect(save().disabled).toBe(true);

    fireEvent.click(option("Já comprou aqui"));
    fireEvent.click(save());

    await waitFor(() => expect(useBuyerAnswersDialog.getState().open).toBe(false));
    expect(mocks.updateSaleBuyerAnswers).toHaveBeenCalledWith(1945, { firstPurchase: false });
    await waitFor(() => expect(client.getQueryState([PDV_TODAY_SALES_QUERY_KEY])?.isInvalidated).toBe(true));
  });

  it("perfil pela metade trava o salvar e diz o que falta", () => {
    show();

    fireEvent.click(option("Masculino"));
    expect(save().disabled).toBe(true);
    expect(screen.getByText(/Marque o sexo e a idade/)).toBeTruthy();

    fireEvent.click(option("Feminino"));
    expect(save().disabled).toBe(false);
  });

  it("a recusa do servidor vira aviso, e a tela continua aberta com o que foi marcado", async () => {
    mocks.updateSaleBuyerAnswers.mockRejectedValueOnce(new Error("Venda cancelada não se edita."));
    show();

    fireEvent.click(option("Já comprou aqui"));
    fireEvent.click(save());

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "destructive" })),
    );
    expect(useBuyerAnswersDialog.getState().open).toBe(true);
    expect(option("Já comprou aqui").getAttribute("aria-checked")).toBe("true");
  });

  it("reabrir outra venda começa do que está gravado nela", () => {
    show();
    fireEvent.click(option("Já comprou aqui"));

    act(() => useBuyerAnswersDialog.getState().close());
    act(() => useBuyerAnswersDialog.getState().show({ ...SALE, id: 1946 }));

    expect(option("Primeira compra").getAttribute("aria-checked")).toBe("true");
  });
});
