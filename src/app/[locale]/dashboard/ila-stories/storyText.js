// Textos de las plantillas: los usan el generador y la página de links.

export const monthYear = (date, lang = "de") =>
  date
    ? new Date(date).toLocaleDateString(lang, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";

// El crédito está dentro del pie de foto: "… Foto: Andreas Boueke".
export const creditOf = (caption) =>
  (caption || "")
    .match(
      /(?:Fotos?|Grafik|Illustration|Zeichnung|Karikatur|Gráfico|Ilustración|Dibujo|Caricatura):(?!.*(?:Fotos?|Grafik|Illustration|Zeichnung|Karikatur|Gráfico|Ilustración|Dibujo|Caricatura):).*$/,
    )?.[0]
    // "(Foto: Ana Rey)": el pie abre el paréntesis antes del crédito.
    ?.replace(/^([^(]*)\)\s*$/, "$1")
    .trim() || "";

// Vorspann (HTML) como texto corrido, con una línea en blanco entre párrafos.
export function plainText(html) {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(
    html.replace(/<br\s*\/?>/gi, " ").replace(/<\/(p|div|h[1-6]|li)>/gi, "\n"),
    "text/html",
  );
  return doc.body.textContent
    .replace(/\u00AD/g, "") // guiones de corte invisibles
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n\n");
}
