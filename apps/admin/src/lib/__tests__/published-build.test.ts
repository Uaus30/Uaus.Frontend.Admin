import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPublishedBuild, RUNNING_BUILD } from "../published-build";

function respond(body: string, ok = true) {
  const fetchMock = vi.fn(async () => ({ ok, json: async () => JSON.parse(body) as unknown }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("fetchPublishedBuild", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("lê o build publicado sem passar pelo cache", async () => {
    const fetchMock = respond('{"version":"3.0.2","build":"abc@2026-12-19"}');

    expect(await fetchPublishedBuild()).toBe("abc@2026-12-19");
    expect(fetchMock).toHaveBeenCalledWith("/version.json", { cache: "no-store" });
  });

  it.each([
    ["404", "{}", false],
    ["o index.html no lugar do arquivo", "<!doctype html>", true],
    ["arquivo sem o campo", "{}", true],
    ["null", "null", true],
  ])("na dúvida devolve null: %s", async (_caso, body, ok) => {
    respond(body, ok);

    expect(await fetchPublishedBuild()).toBeNull();
  });

  it("sem internet devolve null", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    expect(await fetchPublishedBuild()).toBeNull();
  });

  it("no teste e no dev server não há build publicado", () => {
    expect(RUNNING_BUILD).toBeNull();
  });
});
