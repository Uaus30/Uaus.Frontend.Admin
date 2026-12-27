import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const checkHealth = vi.fn();

vi.mock("@workspace/api-client-react", () => ({
  checkHealth: () => checkHealth(),
}));

const { watchConnectivity } = await import("./connectivity");

describe("watchConnectivity", () => {
  let stop: () => void = () => undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    checkHealth.mockReset().mockResolvedValue(true);
  });

  afterEach(() => {
    stop();
    vi.useRealTimers();
  });

  it("avisa a cada sondagem, e não só quando o estado muda", async () => {
    // REGRESSÃO: com um aviso por mudança, 12 sondagens online davam 1 aviso, e a
    // venda que caiu na fila no meio delas não tinha o que a fizesse subir.
    const onProbe = vi.fn();
    stop = watchConnectivity(onProbe);

    await vi.advanceTimersByTimeAsync(45_000);

    expect(onProbe.mock.calls).toEqual([[true], [true], [true], [true]]);
  });

  it("sonda de 5 em 5 segundos com a API fora, para voltar rápido", async () => {
    checkHealth.mockRejectedValue(new TypeError("Failed to fetch"));
    const onProbe = vi.fn();
    stop = watchConnectivity(onProbe);

    await vi.advanceTimersByTimeAsync(10_000);

    expect(onProbe.mock.calls).toEqual([[false], [false], [false]]);
  });

  it("para de avisar depois de encerrado", async () => {
    const onProbe = vi.fn();
    stop = watchConnectivity(onProbe);
    await vi.advanceTimersByTimeAsync(0);

    stop();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(onProbe).toHaveBeenCalledTimes(1);
  });
});
