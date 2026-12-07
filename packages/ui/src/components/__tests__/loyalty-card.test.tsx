import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LoyaltyHistory, LoyaltyRewardBadges, LoyaltyStampSlots } from "../loyalty-card";

const slots = [
  { number: 1, filled: true, prize: false },
  { number: 2, filled: true, prize: false, earnedNow: true },
  { number: 3, filled: false, prize: false },
  { number: 4, filled: false, prize: true },
];

describe("LoyaltyStampSlots", () => {
  it("carimbada vira estrela, a ganha agora brilha, a vazia mostra o número e a do prêmio, o presente", () => {
    const { container } = render(<LoyaltyStampSlots slots={slots} />);

    expect(screen.getByLabelText("1º carimbo: carimbado")).not.toBeNull();
    expect(screen.getByLabelText("2º carimbo: ganho agora")).not.toBeNull();
    expect(screen.getByLabelText("3º carimbo").textContent).toBe("3");
    expect(screen.getByLabelText("4º carimbo: prêmio")).not.toBeNull();
    expect(container.querySelectorAll("[data-stamp-star]")).toHaveLength(2);
  });

  it("o prêmio já trocado ganha o selo verde e diz isso a quem ouve a tela", () => {
    render(<LoyaltyStampSlots slots={[{ number: 5, filled: true, prize: true, redeemed: true }]} />);

    expect(screen.getByLabelText("5º carimbo: carimbado, prêmio trocado")).not.toBeNull();
  });

  it("anima as estrelas uma depois da outra, só quando pedido", () => {
    const animate = vi.fn();
    Object.defineProperty(Element.prototype, "animate", { value: animate, configurable: true });
    try {
      render(<LoyaltyStampSlots slots={slots} />);
      expect(animate).not.toHaveBeenCalled();

      render(<LoyaltyStampSlots slots={slots} animateIn />);
      expect(animate).toHaveBeenCalledTimes(2);
      expect(animate.mock.calls[1][1]).toMatchObject({ delay: 80 });
    } finally {
      delete (Element.prototype as { animate?: unknown }).animate;
    }
  });

  it("quem pediu ao sistema menos animação não vê o pulo", () => {
    const animate = vi.fn();
    Object.defineProperty(Element.prototype, "animate", { value: animate, configurable: true });
    // O jsdom não tem `matchMedia`: a preferência do sistema entra aqui à mão.
    Object.defineProperty(window, "matchMedia", {
      value: () => ({ matches: true }) as MediaQueryList,
      configurable: true,
    });
    try {
      render(<LoyaltyStampSlots slots={slots} animateIn />);
      expect(animate).not.toHaveBeenCalled();
    } finally {
      delete (Element.prototype as { animate?: unknown }).animate;
      delete (window as { matchMedia?: unknown }).matchMedia;
    }
  });
});

describe("LoyaltyRewardBadges e LoyaltyHistory", () => {
  it("sem prêmio, não desenha nada", () => {
    const { container } = render(<LoyaltyRewardBadges rewards={[]} />);
    expect(container.innerHTML).toBe("");
  });

  it("cada linha traz o selo, o título, o detalhe e a data", () => {
    render(
      <LoyaltyHistory
        entries={[
          { badge: "+1", tone: "stamp", title: "4º", detail: "Venda #2585", date: "07/12/2026" },
          {
            badge: "−1",
            tone: "remove",
            title: "Tirou 1 (ajuste, fica com 3)",
            detail: null,
            date: "08/12/2026",
          },
        ]}
      />,
    );

    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Venda #2585")).not.toBeNull();
    expect(screen.getByText("−1")).not.toBeNull();
  });
});
