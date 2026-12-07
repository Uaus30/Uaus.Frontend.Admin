import { describe, expect, it } from "vitest";
import { buildStatementView, type StatementViewInput } from "./loyalty-statement";

const input = (overrides: Partial<StatementViewInput> = {}): StatementViewInput => ({
  card: {
    stamps: 6,
    required: 10,
    middle: 5,
    nextRewardAt: 10,
    nextRewardPercentage: false,
    nextRewardValue: 10,
    state: "open",
    expiresAt: "2027-12-01T23:59:59",
  },
  now: "2026-12-07T10:00:00",
  lockedStamps: 0,
  stamps: [
    { position: 1, points: 1, bonus: true, occurredAt: "2026-12-01T10:00:00" },
    {
      position: 6,
      points: 5,
      adjustment: true,
      reason: "Cartão de papel",
      userName: "Wagner",
      occurredAt: "2026-12-02T10:00:00",
    },
  ],
  rewards: [],
  ...overrides,
});

describe("buildStatementView", () => {
  it("o cartão inteiro, o que falta e o histórico com a data", () => {
    const view = buildStatementView(input());

    expect(view.slots).toHaveLength(10);
    expect(view.slots.filter((slot) => slot.filled)).toHaveLength(6);
    expect(view.progress).toMatch(/^Faltam 4 para o prêmio de R\$\s10,00$/);
    expect(view.entries).toEqual([
      { badge: "+1", tone: "bonus", title: "1º (extra)", detail: null, date: "01/12/2026" },
      {
        badge: "+5",
        tone: "adjust",
        title: "2º a 6º (ajuste)",
        detail: "Cartão de papel · por Wagner",
        date: "02/12/2026",
      },
    ]);
  });

  it("o selo de prêmio trocado vai só na casa travada — e só se ela é de prêmio", () => {
    const locked = buildStatementView(input({ lockedStamps: 5 }));
    expect(locked.slots.filter((slot) => slot.redeemed).map((slot) => slot.number)).toEqual([5]);

    // A trava num número que não é casa de prêmio não pinta selo nenhum.
    expect(buildStatementView(input({ lockedStamps: 4 })).slots.some((slot) => slot.redeemed)).toBe(false);
    expect(buildStatementView(input()).slots.some((slot) => slot.redeemed)).toBe(false);
  });

  it("prêmio trocado é verde, disponível é âmbar e vencido é apagado — trocado vence vencido", () => {
    const view = buildStatementView(
      input({
        rewards: [
          { key: 1, text: "a", redeemed: true, expired: true },
          { key: 2, text: "b", redeemed: false, expired: false },
          { key: 3, text: "c", redeemed: false, expired: true },
        ],
      }),
    );

    expect(view.rewards.map((reward) => reward.tone)).toEqual(["redeemed", "available", "expired"]);
  });

  it("sem cartão aberto, sem casas nem progresso — o histórico continua", () => {
    const view = buildStatementView(input({ card: null }));

    expect(view.slots).toEqual([]);
    expect(view.progress).toBeNull();
    expect(view.entries).toHaveLength(2);
  });

  it("na casa do prêmio, não diz que falta zero", () => {
    expect(
      buildStatementView(input({ card: { ...input().card!, stamps: 10, nextRewardAt: 10 } })).progress,
    ).toBeNull();
  });

  it("cartão que não corre mais não promete prêmio: diz por quê", () => {
    const card = input().card!;
    const view = (overrides: Partial<typeof card>) => {
      const built = buildStatementView(input({ card: { ...card, ...overrides } }));
      return { progress: built.progress, note: built.cardNote };
    };

    // O aberto que passou da validade só fecha no próximo carimbo — e esse cai num cartão novo.
    expect(view({ expiresAt: "2026-11-30T23:59:59" })).toEqual({
      progress: null,
      note: "Venceu em 30/11/2026",
    });
    expect(view({ state: "expired", expiresAt: "2026-11-30T23:59:59" }).note).toBe("Venceu em 30/11/2026");
    expect(view({ state: "completed", stamps: 10 }).note).toBe("Cartão completo");
    expect(view({ state: "cancelled" })).toEqual({ progress: null, note: "Cartão cancelado" });
    expect(view({}).note).toBeNull();
  });

  it("a validade vale até o último segundo do dia", () => {
    const card = { ...input().card!, expiresAt: "2026-12-07T23:59:59" };

    expect(buildStatementView(input({ card, now: "2026-12-07T23:59:59" })).cardNote).toBeNull();
    expect(buildStatementView(input({ card, now: "2026-12-08T00:00:00" })).cardNote).toBe(
      "Venceu em 07/12/2026",
    );
  });
});
