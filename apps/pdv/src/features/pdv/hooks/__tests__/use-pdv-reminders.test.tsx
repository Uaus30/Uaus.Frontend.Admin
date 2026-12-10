import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PdvRemindersDto } from "@workspace/api-client-react";

const mocks = vi.hoisted(() => ({ getReminders: vi.fn() }));

vi.mock("@workspace/api-client-react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/api-client-react")>()),
  getPdvReminders: mocks.getReminders,
}));

const { parseStoredReminders, usePdvReminders, usePdvRemindersStore } = await import("../use-pdv-reminders");

const natal: PdvRemindersDto = {
  loyaltyActive: true,
  stampMinimum: 10,
  voucher: {
    campaignId: 7,
    campaignName: "NATAL2026",
    value: 5,
    minimumPurchase: 30,
    endsAt: "2026-12-31T23:59:59",
  },
};

describe("parseStoredReminders", () => {
  it("lê de volta o que foi gravado", () => {
    expect(parseStoredReminders(JSON.stringify(natal))).toEqual(natal);
  });

  it("sem vale, ou com o fim omitido pela API", () => {
    expect(parseStoredReminders('{"loyaltyActive":false,"stampMinimum":0}')).toEqual({
      loyaltyActive: false,
      stampMinimum: 0,
    });
    const { campaignId, campaignName, value, minimumPurchase } = natal.voucher!;
    const semFim = { ...natal, voucher: { campaignId, campaignName, value, minimumPurchase } };
    expect(parseStoredReminders(JSON.stringify(semFim))?.voucher?.endsAt).toBeNull();
  });

  it("lê o cartão e o primeiro prêmio (10/12/2026); cartão estranho cai fora sem levar o resto", () => {
    const card = { stampsPerCard: 10, firstRewardAt: 5, firstRewardType: "Amount", firstRewardValue: 5 };
    expect(parseStoredReminders(JSON.stringify({ ...natal, ...card }))).toEqual({ ...natal, ...card });

    for (const broken of [
      { ...card, firstRewardType: "None" },
      { ...card, firstRewardType: 0 },
      { ...card, firstRewardType: null },
      { ...card, firstRewardValue: "5" },
      { stampsPerCard: 10, firstRewardAt: 5 },
    ]) {
      expect(parseStoredReminders(JSON.stringify({ ...natal, ...broken }))).toEqual(natal);
    }
  });

  it("valor corrompido ou de outro formato é descartado em silêncio", () => {
    expect(parseStoredReminders(null)).toBeNull();
    expect(parseStoredReminders("{quebrado")).toBeNull();
    expect(parseStoredReminders('"texto"')).toBeNull();
    expect(parseStoredReminders('{"loyaltyActive":"sim","stampMinimum":10}')).toBeNull();
    expect(
      parseStoredReminders(JSON.stringify({ ...natal, voucher: { ...natal.voucher, value: "5" } })),
    ).toBeNull();
    expect(parseStoredReminders(JSON.stringify({ ...natal, voucher: 5 }))).toBeNull();
  });
});

describe("usePdvReminders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    usePdvRemindersStore.setState({ reminders: null });
  });

  afterEach(() => vi.useRealTimers());

  it("online: busca os lembretes, publica no store e guarda no aparelho", async () => {
    mocks.getReminders.mockResolvedValue(natal);

    renderHook(() => usePdvReminders(true));

    await waitFor(() => expect(usePdvRemindersStore.getState().reminders).toEqual(natal));
    expect(parseStoredReminders(localStorage.getItem("pdv-reminders"))).toEqual(natal);
  });

  it("offline: não tenta a rede, e vale o que está guardado", () => {
    usePdvRemindersStore.setState({ reminders: natal });

    renderHook(() => usePdvReminders(false));

    expect(mocks.getReminders).not.toHaveBeenCalled();
    expect(usePdvRemindersStore.getState().reminders).toEqual(natal);
  });

  it("erro da API é silêncio: o lembrete guardado continua", async () => {
    usePdvRemindersStore.setState({ reminders: natal });
    mocks.getReminders.mockRejectedValue(new Error("502"));

    renderHook(() => usePdvReminders(true));

    await waitFor(() => expect(mocks.getReminders).toHaveBeenCalled());
    expect(usePdvRemindersStore.getState().reminders).toEqual(natal);
  });

  it("relê a cada cinco minutos: o vale cadastrado no admin chega ao balcão", async () => {
    vi.useFakeTimers();
    mocks.getReminders.mockResolvedValue(natal);

    renderHook(() => usePdvReminders(true));
    expect(mocks.getReminders).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
    expect(mocks.getReminders).toHaveBeenCalledTimes(2);
  });
});
