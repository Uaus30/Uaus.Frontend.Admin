import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { StockCountGroupDto, StockCountSummaryDto } from "@workspace/api-client-react";
import { StockCountCard } from "../StockCountCard";
import { StockCountProgress } from "../StockCountProgress";
import { QueueDone, UpNextList } from "../UpNextList";
import type { useStockCountCard } from "../../hooks/useStockCountCard";

type CardState = ReturnType<typeof useStockCountCard>;

const caneca: StockCountGroupDto = {
  productGroupId: 12,
  name: "CANECA",
  departmentName: "Casa",
  categoryName: "Cozinha",
  upToDate: false,
  variations: [{ productId: 101, name: "CANECA", stock: 7, price: 20, status: "Active", upToDate: false }],
};

function fakeCard(extras: Partial<CardState> = {}): CardState {
  return {
    group: caneca,
    isLoading: false,
    loadFailed: false,
    reload: vi.fn(),
    drafts: {},
    step: "count",
    counted: [],
    differences: [],
    setCounted: vi.fn(),
    stepCounted: vi.fn(),
    setReason: vi.fn(),
    setOtherText: vi.fn(),
    canCheck: false,
    canRegister: false,
    isSaving: false,
    check: vi.fn(),
    recount: vi.fn(),
    register: vi.fn(),
    ...extras,
  };
}

describe("StockCountCard", () => {
  it("conta às cegas: o saldo do sistema não aparece enquanto a pessoa conta", () => {
    render(
      <StockCountCard
        card={fakeCard()}
        reason="Estoque fantasma"
        band="Anomaly"
        isPinned={false}
        onSkip={vi.fn()}
      />,
    );

    expect(screen.getByText("Estoque fantasma")).toBeTruthy();
    expect(screen.queryByText("7")).toBeNull();
    expect(screen.queryByText(/Sistema/)).toBeNull();
    expect((screen.getByRole("button", { name: /Conferir/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("os botões grandes mexem no número da variação", () => {
    const card = fakeCard();
    render(<StockCountCard card={card} isPinned={false} onSkip={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Mais um em CANECA" }));
    fireEvent.change(screen.getByLabelText("Quantidade contada de CANECA"), { target: { value: "5" } });

    expect(card.stepCounted).toHaveBeenCalledWith(101, 1);
    expect(card.setCounted).toHaveBeenCalledWith(101, "5");
  });

  it("na revisão mostra sistema × contado, as pastilhas do porquê e o Recontar", () => {
    const card = fakeCard({
      step: "review",
      counted: [{ variation: caneca.variations[0]!, counted: 5, difference: -2 }],
      drafts: { 101: { counted: "5", reason: null, otherText: "" } },
    });
    render(<StockCountCard card={card} isPinned={false} onSkip={vi.fn()} />);

    expect(screen.getByText(/falta 2 · vira baixa/)).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Não encontrado" }));
    expect(card.setReason).toHaveBeenCalledWith(101, "not-found");
    // Sobra não se explica com "Venda sem registro" — e falta não se explica com depósito.
    expect(screen.queryByRole("radio", { name: "Achado no depósito" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Recontar/ }));
    expect(card.recount).toHaveBeenCalled();
  });

  it("o produto fixado oferece Voltar à fila no lugar do Pular", () => {
    const onSkip = vi.fn();
    render(<StockCountCard card={fakeCard()} isPinned onSkip={onSkip} />);

    fireEvent.click(screen.getByRole("button", { name: /Voltar à fila/ }));
    expect(onSkip).toHaveBeenCalled();
  });
});

describe("StockCountProgress", () => {
  const resumo: StockCountSummaryDto = {
    upToDateDays: 90,
    totalGroups: 897,
    upToDateGroups: 120,
    pendingGroups: 777,
    stockCost: 37552.76,
    upToDateStockCost: 5000,
    coveragePercent: 13.3,
    countedTodayGroups: 4,
    dailyGoal: 12,
    months: [],
  };

  it("mostra a meta de hoje e a cobertura a custo", () => {
    render(<StockCountProgress summary={resumo} />);

    expect(screen.getByText(/Hoje: 4 de 12/)).toBeTruthy();
    expect(screen.getByText(/777 esperando · 120 em dia/)).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("4");
  });

  it("meta batida fica verde", () => {
    render(<StockCountProgress summary={{ ...resumo, countedTodayGroups: 12 }} />);

    expect(screen.getByText(/meta batida/)).toBeTruthy();
  });
});

describe("UpNextList e QueueDone", () => {
  it("tocar no próximo o traz para o cartão, e os pulados podem voltar", () => {
    const onPick = vi.fn();
    const onClearSkipped = vi.fn();
    render(
      <UpNextList
        items={[
          {
            productGroupId: 9,
            name: "BEXIGA",
            stock: 3,
            variationsWithStock: 1,
            stockCost: 3,
            upToDate: false,
            reason: "Nunca contado",
          },
        ]}
        pendingCount={10}
        skippedCount={2}
        onClearSkipped={onClearSkipped}
        onPick={onPick}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /BEXIGA/ }));
    fireEvent.click(screen.getByRole("button", { name: /Trazer de volta/ }));

    expect(onPick).toHaveBeenCalledWith(9);
    expect(onClearSkipped).toHaveBeenCalled();
  });

  it("fila vazia num departamento oferece ver todos", () => {
    const onShowAll = vi.fn();
    render(<QueueDone filtered onShowAll={onShowAll} />);

    fireEvent.click(screen.getByRole("button", { name: "Ver todos os departamentos" }));
    expect(onShowAll).toHaveBeenCalled();
  });
});
