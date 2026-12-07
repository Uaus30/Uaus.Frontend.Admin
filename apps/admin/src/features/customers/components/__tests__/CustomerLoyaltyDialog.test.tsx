import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LoyaltyStatementDto } from "@workspace/api-client-react";
import { CustomerLoyaltyDialog } from "../CustomerLoyaltyDialog";

const statement = {
  customerId: 7,
  customerName: "Ana",
  card: {
    stamps: 3,
    stampsRequired: 10,
    middleStamp: 5,
    expiresAt: "2099-10-01T23:59:59",
    nextRewardAt: 5,
    nextRewardType: "Amount",
    nextRewardValue: 5,
    status: "Open",
  },
  stamps: [
    { position: 1, points: 1, occurredAt: "2026-10-01T10:00:00", kind: "Bonus" },
    {
      position: 4,
      points: 3,
      occurredAt: "2026-10-02T10:00:00",
      kind: "Adjustment",
      reason: "Cartão de papel",
    },
    {
      position: 3,
      points: -1,
      occurredAt: "2026-10-03T10:00:00",
      kind: "Adjustment",
      reason: "Venda estornada",
    },
  ],
  rewards: [
    {
      id: 1,
      stage: "Middle",
      discountType: "Amount",
      discountValue: 5,
      status: "Redeemed",
      redeemedAt: "2026-12-21T10:00:00",
      redeemUntil: "2027-10-31T23:59:59",
      expired: false,
    },
  ],
} as unknown as LoyaltyStatementDto;

const onAdjust = vi.fn();

function renderDialog() {
  return render(
    <CustomerLoyaltyDialog
      customerName="Ana"
      statement={statement}
      isLoading={false}
      onClose={vi.fn()}
      onPrint={vi.fn()}
      onAdjust={onAdjust}
      isAdjusting={false}
    />,
  );
}

const fill = (points: string, reason: string) => {
  fireEvent.change(screen.getByLabelText("Carimbos"), { target: { value: points } });
  fireEvent.change(screen.getByLabelText("Motivo do ajuste"), { target: { value: reason } });
  fireEvent.click(screen.getByRole("button", { name: "Gravar ajuste" }));
};

describe("CustomerLoyaltyDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    onAdjust.mockResolvedValue(undefined);
  });

  it("mostra cada carimbo com a data, o ajuste com o que deu ou tirou e o motivo, e o prêmio trocado", () => {
    renderDialog();

    expect(screen.getByText("1º (extra)")).not.toBeNull();
    expect(screen.getByText("01/10/2026")).not.toBeNull();
    expect(screen.getByText("2º a 4º (ajuste)")).not.toBeNull();
    expect(screen.getByText("+3")).not.toBeNull();
    expect(screen.getByText("Cartão de papel")).not.toBeNull();
    expect(screen.getByText("Tirou 1 (ajuste, fica com 3)")).not.toBeNull();
    // O sinal de menos tipográfico: o ajuste que tira não parece carimbo dado.
    expect(screen.getByText("−1")).not.toBeNull();
    expect(screen.getByText("Venda estornada")).not.toBeNull();
    expect(screen.getByText(/Prêmio do 5º carimbo .*trocado em 21\/12\/2026/)).not.toBeNull();
  });

  it("desenha o cartão em estrelas, com o que falta para o próximo prêmio", () => {
    renderDialog();

    expect(screen.getAllByLabelText(/carimbo: carimbado/)).toHaveLength(3);
    expect(screen.getByLabelText("5º carimbo: prêmio")).not.toBeNull();
    expect(screen.getByText(/Faltam 2 para o prêmio de R\$\s5,00/)).not.toBeNull();
  });

  it("cartão vencido não promete prêmio: diz que venceu", () => {
    render(
      <CustomerLoyaltyDialog
        customerName="Ana"
        statement={
          {
            ...statement,
            card: { ...statement.card, status: "Expired", expiresAt: "2026-11-30T23:59:59" },
          } as LoyaltyStatementDto
        }
        isLoading={false}
        onClose={vi.fn()}
        onPrint={vi.fn()}
        onAdjust={onAdjust}
        isAdjusting={false}
      />,
    );

    expect(screen.getByText("Venceu em 30/11/2026")).not.toBeNull();
    expect(screen.queryByText(/Faltam/)).toBeNull();
  });

  it("o prêmio do meio já trocado ganha o selo na casa dele", () => {
    render(
      <CustomerLoyaltyDialog
        customerName="Ana"
        statement={
          {
            ...statement,
            card: { ...statement.card, stamps: 6, nextRewardAt: 10 },
            lockedStamps: 5,
          } as LoyaltyStatementDto
        }
        isLoading={false}
        onClose={vi.fn()}
        onPrint={vi.fn()}
        onAdjust={onAdjust}
        isAdjusting={false}
      />,
    );

    expect(screen.getByLabelText("5º carimbo: carimbado, prêmio trocado")).not.toBeNull();
  });

  it("grava o ajuste com o motivo e limpa o formulário", async () => {
    renderDialog();

    fill("-1", "  Venda estornada  ");

    await waitFor(() => expect(onAdjust).toHaveBeenCalledWith(-1, "Venda estornada"));
    await waitFor(() =>
      expect((screen.getByLabelText("Motivo do ajuste") as HTMLInputElement).value).toBe(""),
    );
  });

  it("sem motivo não envia", () => {
    renderDialog();

    fill("1", "   ");

    expect(onAdjust).not.toHaveBeenCalled();
    expect(screen.getByText(/Informe o motivo/)).not.toBeNull();
  });

  it("zero, mais de 10 ou só o sinal não enviam", () => {
    renderDialog();

    for (const points of ["0", "11", "-", ""]) {
      fill(points, "Motivo");
      expect(onAdjust).not.toHaveBeenCalled();
    }
    expect(screen.getByText(/de 1 a 10 carimbos/)).not.toBeNull();
  });

  it("fechar limpa o ajuste digitado: o próximo cliente não herda", () => {
    const onClose = vi.fn();
    const props = {
      statement,
      isLoading: false,
      onClose,
      onPrint: vi.fn(),
      onAdjust,
      isAdjusting: false,
    };
    const { rerender } = render(<CustomerLoyaltyDialog customerName="Ana" {...props} />);
    fireEvent.change(screen.getByLabelText("Motivo do ajuste"), { target: { value: "Cartão de papel" } });

    fireEvent.keyDown(screen.getByLabelText("Motivo do ajuste"), { key: "Escape" });
    rerender(<CustomerLoyaltyDialog customerName={null} {...props} />);
    rerender(<CustomerLoyaltyDialog customerName="Bia" {...props} />);

    expect(onClose).toHaveBeenCalled();
    expect((screen.getByLabelText("Motivo do ajuste") as HTMLInputElement).value).toBe("");
  });

  it("recusa do servidor mantém o que foi digitado", async () => {
    onAdjust.mockRejectedValue(new Error("recusado"));
    renderDialog();

    fill("2", "Cartão de papel");

    await waitFor(() => expect(onAdjust).toHaveBeenCalled());
    expect((screen.getByLabelText("Motivo do ajuste") as HTMLInputElement).value).toBe("Cartão de papel");
  });

  it("o ajuste no extrato diz quem fez; a compra, não", () => {
    render(
      <CustomerLoyaltyDialog
        customerName="Ana"
        statement={{
          ...statement,
          stamps: [
            { position: 1, points: 1, occurredAt: "2026-12-01T10:00:00", kind: "Purchase", saleId: 9 },
            {
              position: 3,
              points: 2,
              occurredAt: "2026-12-02T10:00:00",
              kind: "Adjustment",
              reason: "Cartão de papel",
              userName: "Carla Souza",
            },
          ],
        }}
        isLoading={false}
        onClose={vi.fn()}
        onPrint={vi.fn()}
        onAdjust={onAdjust}
        isAdjusting={false}
      />,
    );

    expect(screen.getByText(/Cartão de papel · por Carla Souza/)).not.toBeNull();
    expect(screen.getAllByText(/por /)).toHaveLength(1);
  });

  describe("carimbo de prêmio já trocado", () => {
    const locked = { ...statement, lockedStamps: 5, removableStamps: 2 } as LoyaltyStatementDto;
    const renderLocked = (target: LoyaltyStatementDto) =>
      render(
        <CustomerLoyaltyDialog
          customerName="Ana"
          statement={target}
          isLoading={false}
          onClose={vi.fn()}
          onPrint={vi.fn()}
          onAdjust={onAdjust}
          isAdjusting={false}
        />,
      );

    it("avisa quanto dá para tirar e não envia mais que isso", () => {
      renderLocked(locked);
      expect(screen.getByText("O prêmio do 5º carimbo já foi trocado: dá para tirar até 2.")).not.toBeNull();

      fill("-3", "Lançado em dobro");

      expect(onAdjust).not.toHaveBeenCalled();
      expect(screen.getAllByText(/dá para tirar até 2/)).toHaveLength(2);
    });

    it("tirar dentro do limite, e dar carimbo, seguem normais", async () => {
      renderLocked(locked);

      fill("-2", "Lançado em dobro");
      await waitFor(() => expect(onAdjust).toHaveBeenCalledWith(-2, "Lançado em dobro"));

      fill("3", "Cartão de papel");
      await waitFor(() => expect(onAdjust).toHaveBeenCalledWith(3, "Cartão de papel"));
    });

    it("tudo preso ao prêmio: nenhum carimbo sai", () => {
      renderLocked({ ...locked, removableStamps: 0 });

      fill("-1", "Lançado em dobro");

      expect(onAdjust).not.toHaveBeenCalled();
      expect(screen.getAllByText(/nenhum carimbo deste cartão pode ser tirado/)).toHaveLength(2);
    });
  });
});
