import { describe, expect, it } from "vitest";
import { PAYMENT_STATUS } from "../models";
import { saleCancellationBlock } from "./sale-returns";

describe("saleCancellationBlock", () => {
  const sale = { paymentStatus: PAYMENT_STATUS.Paid, cancellableUntil: "2027-01-21T00:00:00" };

  it("deixa cancelar até o último dia, inclusive", () => {
    expect(saleCancellationBlock(sale, "2027-01-21")).toBeNull();
    expect(saleCancellationBlock(sale, "2027-01-22")).toBe("expired");
  });

  it("a devolução parcial ainda tem o que cancelar; a total e a cancelada, não", () => {
    const today = "2026-12-23";
    expect(saleCancellationBlock({ ...sale, returnSituation: "Partial" }, today)).toBeNull();
    expect(saleCancellationBlock({ ...sale, returnSituation: "Full" }, today)).toBe("settled");
    expect(saleCancellationBlock({ ...sale, paymentStatus: "Cancelled" }, today)).toBe("settled");
  });

  it("uma API anterior, sem o prazo, não trava", () => {
    expect(saleCancellationBlock({ paymentStatus: "Paid" } as never, "2030-01-01")).toBeNull();
  });
});
