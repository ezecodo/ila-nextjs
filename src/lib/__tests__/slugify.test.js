import { describe, it, expect } from "vitest";
import slugify from "@/lib/slugify";

describe("slugify", () => {
  it("pasa a minúsculas y separa con guiones", () => {
    expect(slugify("Hola Mundo")).toBe("hola-mundo");
  });
  it("convierte ä ö ü en ae oe ue", () => {
    expect(slugify("Bürger")).toBe("buerger");
    expect(slugify("Österreich")).toBe("oesterreich");
    expect(slugify("Räder")).toBe("raeder");
  });
  it("convierte ß en ss", () => {
    expect(slugify("Fußball")).toBe("fussball");
  });
  // TODO: tus tests acá — uno por regla de la lista
});
