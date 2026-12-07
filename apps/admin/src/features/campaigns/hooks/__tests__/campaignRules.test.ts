import { describe, expect, it } from "vitest";
import type { CampaignDto } from "@workspace/api-client-react";
import {
  buildCampaignPayload,
  campaignFormFromDto,
  describeVoucherProblem,
  emptyCampaignForm,
} from "../campaignRules";

/** O vale de volta da campanha (06/12/2026): o formulário, a validação e o payload. */
describe("vale de volta da campanha", () => {
  const form = (voucherValue: string, voucherMinimum = "") => ({
    ...emptyCampaignForm(),
    name: "Natal 2026",
    voucherValue,
    voucherMinimum,
  });

  it("campo vazio é campanha sem vale — e não vale de R$ 0,00", () => {
    const payload = buildCampaignPayload(form("", "30,00"), []);

    expect(payload.voucherValue).toBeNull();
    // Sem vale, o mínimo não viaja.
    expect(payload.voucherMinimumPurchase).toBeNull();
    expect(describeVoucherProblem(form("", "30,00"))).toBeNull();
  });

  it("vírgula nos centavos vira número; mínimo vazio é qualquer compra", () => {
    expect(buildCampaignPayload(form("5,00", "29,90"), [])).toMatchObject({
      voucherValue: 5,
      voucherMinimumPurchase: 29.9,
    });
    expect(buildCampaignPayload(form("5", ""), [])).toMatchObject({
      voucherValue: 5,
      voucherMinimumPurchase: null,
    });
  });

  it.each([["0"], ["-5"], ["500,01"], ["cinco"]])("valor %s é recusado na modal", (value) => {
    expect(describeVoucherProblem(form(value))).toMatch(/valor do vale/);
  });

  it("R$ 500,00 é o teto e passa", () => {
    expect(describeVoucherProblem(form("500,00"))).toBeNull();
  });

  it("mínimo ilegível ou negativo é recusado", () => {
    expect(describeVoucherProblem(form("5,00", "trinta"))).toMatch(/compra mínima/);
    expect(describeVoucherProblem(form("5,00", "-1"))).toMatch(/compra mínima/);
  });

  it("abrir a campanha gravada mostra o vale com vírgula, e salvar sem mexer grava o mesmo valor", () => {
    const campaign: CampaignDto = {
      id: 7,
      createdAt: "2026-12-01T08:00:00",
      name: "Natal 2026",
      startsAt: "2026-12-01T00:00:00",
      endsAt: "2026-12-24T23:59:59",
      isActive: true,
      voucherValue: 5.5,
      voucherMinimumPurchase: 29.9,
      questions: [],
    };

    const loaded = campaignFormFromDto(campaign);

    expect(loaded).toMatchObject({ voucherValue: "5,5", voucherMinimum: "29,9" });
    expect(buildCampaignPayload(loaded, [])).toMatchObject({
      voucherValue: 5.5,
      voucherMinimumPurchase: 29.9,
    });
  });

  it("o cupom do vale viaja com o vale e cai sem ele", () => {
    const withCoupon = { ...form("5,00", "30"), voucherCouponId: 42 };

    expect(buildCampaignPayload(withCoupon, []).voucherCouponId).toBe(42);
    // Tirar o vale solta o cupom junto: o caixa não fala prazo de vale que não há.
    expect(buildCampaignPayload({ ...withCoupon, voucherValue: "" }, []).voucherCouponId).toBeNull();
    expect(buildCampaignPayload(form("5,00"), []).voucherCouponId).toBeNull();
  });

  it("abrir a campanha gravada traz o cupom do vale; sem vale, não traz", () => {
    const campaign: CampaignDto = {
      id: 7,
      createdAt: "2026-12-01T08:00:00",
      name: "Natal 2026",
      startsAt: "2026-12-01T00:00:00",
      isActive: true,
      voucherValue: 5,
      voucherCouponId: 42,
      questions: [],
    };

    expect(campaignFormFromDto(campaign).voucherCouponId).toBe(42);
    expect(campaignFormFromDto({ ...campaign, voucherValue: null }).voucherCouponId).toBeNull();
  });

  it("campanha antiga, sem os campos, abre sem vale", () => {
    const loaded = campaignFormFromDto({
      id: 1,
      createdAt: "2026-10-01T08:00:00",
      name: "Dia das Crianças",
      startsAt: "2026-10-01T00:00:00",
      isActive: true,
      questions: [],
    });

    expect(loaded).toMatchObject({ voucherValue: "", voucherMinimum: "", voucherCouponId: null });
  });
});
