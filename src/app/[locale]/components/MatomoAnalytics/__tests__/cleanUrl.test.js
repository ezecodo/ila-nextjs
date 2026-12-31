import { describe, expect, it } from "vitest";
import { cleanPath, cleanReferrer } from "../cleanUrl";

const ORIGIN = "https://www.ila-web.de";

describe("cleanPath", () => {
  it("saca correo, nombre y token", () => {
    expect(
      cleanPath("/de/auth/signup", "?pdfAbo=true&email=a%40b.de&name=Ana"),
    ).toBe("/de/auth/signup");
    expect(cleanPath("/de/auth/verify", "?token=abc")).toBe("/de/auth/verify");
  });

  it("conserva lo que sirve para medir", () => {
    expect(cleanPath("/de/order/digital-abo", "?ref=empfehlung&x=1")).toBe(
      "/de/order/digital-abo?ref=empfehlung",
    );
    expect(cleanPath("/de", "?utm_source=newsletter")).toBe(
      "/de?utm_source=newsletter",
    );
  });
});

describe("cleanReferrer", () => {
  it("limpia las páginas propias y respeta las externas", () => {
    expect(cleanReferrer(`${ORIGIN}/de/auth/verify?token=abc`, ORIGIN)).toBe(
      `${ORIGIN}/de/auth/verify`,
    );
    expect(cleanReferrer("https://www.google.com/?x=1", ORIGIN)).toBe(
      "https://www.google.com/?x=1",
    );
    expect(cleanReferrer("", ORIGIN)).toBe("");
  });
});
