import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiGet, apiPut } from "./client";
import { hasRecentWrite } from "./pending-writes";

/** Resposta que só chega quando o teste manda. */
function pendingResponse() {
  let respond!: (ok?: boolean) => void;
  const promise = new Promise<Response>((resolve) => {
    respond = (ok = true) =>
      resolve(new Response(ok ? "{}" : '{"message":"recusado"}', { status: ok ? 200 : 400 }));
  });
  return { promise, respond };
}

describe("hasRecentWrite", () => {
  let start = Date.now();

  beforeEach(() => {
    // Uma hora por teste: o módulo lembra da gravação do anterior.
    start += 60 * 60_000;
    vi.useFakeTimers({ now: start });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("vale durante a gravação e por um intervalo depois dela", async () => {
    const { promise, respond } = pendingResponse();
    vi.stubGlobal("fetch", () => promise);

    const saving = apiPut("/ProductGroups/39/images", []);
    vi.advanceTimersByTime(60_000);
    expect(hasRecentWrite(5_000)).toBe(true);

    respond();
    await saving;
    // O salvar do produto emenda outra chamada logo em seguida.
    expect(hasRecentWrite(5_000)).toBe(true);

    vi.advanceTimersByTime(5_000);
    expect(hasRecentWrite(5_000)).toBe(false);
  });

  it("gravação recusada também termina", async () => {
    const { promise, respond } = pendingResponse();
    vi.stubGlobal("fetch", () => promise);

    const saving = apiPut("/Products/1", {});
    respond(false);
    await expect(saving).rejects.toThrow();

    vi.advanceTimersByTime(5_000);
    expect(hasRecentWrite(5_000)).toBe(false);
  });

  it("consulta não conta", async () => {
    const { promise, respond } = pendingResponse();
    vi.stubGlobal("fetch", () => promise);

    const reading = apiGet("/Products");
    expect(hasRecentWrite(5_000)).toBe(false);

    respond();
    await reading;
    expect(hasRecentWrite(5_000)).toBe(false);
  });
});
