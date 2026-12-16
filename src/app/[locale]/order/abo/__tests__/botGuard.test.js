import { describe, it, expect } from "vitest";
import { botReason, BOT_TRAP_FIELD, BOT_STARTED_FIELD } from "@/lib/botGuard";

describe("botGuard", () => {
  const ago = (ms) => Date.now() - ms;

  it("deja pasar a una persona (trampa vacía, tardó más de 3 s)", () => {
    expect(
      botReason({ [BOT_TRAP_FIELD]: "", [BOT_STARTED_FIELD]: ago(40000) }),
    ).toBe(null);
  });

  it("frena si el campo trampa viene lleno", () => {
    expect(
      botReason({
        [BOT_TRAP_FIELD]: "http://spam.example",
        [BOT_STARTED_FIELD]: ago(40000),
      }),
    ).toBe("trap");
  });

  it("frena si se envió en menos de 3 s", () => {
    expect(
      botReason({ [BOT_TRAP_FIELD]: "", [BOT_STARTED_FIELD]: ago(500) }),
    ).toBe("too-fast");
  });

  it("deja pasar un pedido sin la hora (página abierta desde antes del deploy)", () => {
    expect(botReason({ firstName: "Ana" })).toBe(null);
  });

  it("no castiga un reloj adelantado (hora en el futuro)", () => {
    expect(botReason({ [BOT_STARTED_FIELD]: Date.now() + 60000 })).toBe(null);
  });
});
