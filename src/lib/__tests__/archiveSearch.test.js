import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const reply = (resultados) => ({
  ok: true,
  json: async () => ({ resultados }),
});
let thematicIds;

beforeEach(async () => {
  vi.resetModules(); // memoria y contador vacíos en cada test
  vi.spyOn(console, "error").mockImplementation(() => {});
  ({ thematicIds } = await import("../archiveSearch"));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("thematicIds", () => {
  it("deja afuera lo poco parecido y lo que no tiene medida", async () => {
    const found = [
      { articuloId: 1, similitud: 0.6 },
      { articuloId: 2, similitud: 0.3 },
      { articuloId: 3 },
      { articuloId: 4, similitud: 0.5 },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => reply(found)),
    );
    expect(await thematicIds("Wasser")).toEqual([1, 4]);
  });

  it("devuelve ocho como mucho", async () => {
    const found = Array.from({ length: 20 }, (_, i) => ({
      articuloId: i,
      similitud: 0.6,
    }));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => reply(found)),
    );
    expect(await thematicIds("Wasser")).toHaveLength(8);
  });

  it("no falla si el servicio está caído, y vuelve a probar después", async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error("caído"));
    fetchMock.mockResolvedValueOnce(reply([{ articuloId: 1, similitud: 0.6 }]));
    vi.stubGlobal("fetch", fetchMock);
    expect(await thematicIds("Wasser")).toEqual([]);
    expect(await thematicIds("Wasser")).toEqual([1]);
  });

  it("recuerda las búsquedas repetidas", async () => {
    const fetchMock = vi.fn(async () =>
      reply([{ articuloId: 1, similitud: 0.6 }]),
    );
    vi.stubGlobal("fetch", fetchMock);
    await thematicIds("Wasser");
    await thematicIds("wasser");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("con muchas a la vez, las que sobran no esperan", async () => {
    let open;
    const gate = new Promise((r) => (open = r));
    const fetchMock = vi.fn(async () => {
      await gate;
      return reply([{ articuloId: 1, similitud: 0.6 }]);
    });
    vi.stubGlobal("fetch", fetchMock);
    const first = ["a", "b", "c"].map((q) => thematicIds(q));
    expect(await thematicIds("d")).toEqual([]);
    open();
    expect(await Promise.all(first)).toEqual([[1], [1], [1]]);
  });
});
