import { describe, expect, it } from "vitest";
import { parseSearch } from "../searchTerms";

describe("parseSearch", () => {
  it("no devuelve términos si no hay texto", () => {
    expect(parseSearch("  ")).toEqual({ terms: [], phrase: null });
    expect(parseSearch(null)).toEqual({ terms: [], phrase: null });
  });

  it("deja una sola palabra tal cual", () => {
    expect(parseSearch(" Uruguay ")).toEqual({
      terms: ["Uruguay"],
      phrase: null,
    });
    expect(parseSearch("der")).toEqual({ terms: ["der"], phrase: null });
  });

  it("separa varias palabras y conserva la frase", () => {
    expect(parseSearch("Patagonien  Ressourcen")).toEqual({
      terms: ["Patagonien", "Ressourcen"],
      phrase: "Patagonien Ressourcen",
    });
  });

  it("saca artículos, preposiciones, signos y repetidas", () => {
    expect(parseSearch("Frauen in der Guerilla, frauen!").terms).toEqual([
      "Frauen",
      "Guerilla",
    ]);
  });

  it("no se queda sin términos si todas son palabras comunes", () => {
    expect(parseSearch("in der").terms).toEqual(["in", "der"]);
  });

  it("trata lo que va entre comillas como frase exacta", () => {
    expect(parseSearch('"Aufstand in Patagonien"')).toEqual({
      terms: ["Aufstand in Patagonien"],
      phrase: null,
    });
    expect(parseSearch("„Vaca Muerta“ Fracking").terms).toEqual([
      "Vaca Muerta",
      "Fracking",
    ]);
  });

  it("aguanta una comilla sin cerrar y solo signos", () => {
    expect(parseSearch('"Vaca Muerta').terms).toEqual(["Vaca", "Muerta"]);
    expect(parseSearch("? !").terms).toEqual(["? !"]);
  });
});
