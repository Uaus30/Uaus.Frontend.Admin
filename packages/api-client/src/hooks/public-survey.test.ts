import { afterEach, describe, expect, it, vi } from "vitest";
import { savePublicSurveyResponse } from "./public-survey";

describe("savePublicSurveyResponse", () => {
  const fetchOriginal = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = fetchOriginal;
  });

  it("manda o código no corpo, nunca na URL, e sem sessão", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response('{"answers":[]}', { status: 200, headers: { "Content-Type": "application/json" } }),
      );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await savePublicSurveyResponse("grupo", { responseToken: "segredo", answers: [] });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(String(url)).toMatch(/\/Storefront\/survey\/grupo\/response$/);
    expect(init.method).toBe("PUT");
    expect(init.body).toContain("segredo");
    expect(new Headers(init.headers).has("Authorization")).toBe(false);
  });
});
