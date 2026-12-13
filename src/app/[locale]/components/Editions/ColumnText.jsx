"use client";

// Párrafos en texto plano a partir de HTML o de texto con saltos de línea.
// Sólo en el navegador (DOMParser): el contenido llega siempre por fetch.
export function toParagraphs(raw) {
  if (!raw) return [];
  const isHtml = /<\/?[a-z][\s\S]*>/i.test(raw);
  const source = isHtml
    ? raw.replace(/<br\s*\/?>|<\/(p|div|h[1-6]|li|blockquote)>/gi, "$&\n")
    : raw;
  const text =
    new DOMParser().parseFromString(source, "text/html").body.textContent || "";
  return text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

// Texto corrido en columnas que llena el alto que le dejen, sin sumar alto
// propio. Lo que no entra no se ve: las columnas desbordan hacia la derecha, así
// nunca queda una línea cortada por la mitad.
export default function ColumnText({
  paragraphs,
  lang,
  columns = "[column-count:1] md:[column-count:2]",
  className = "",
}) {
  return (
    <div className={`relative ${className}`}>
      <div
        lang={lang}
        className={`absolute inset-0 gap-8 overflow-hidden text-base leading-relaxed text-gray-800 hyphens-auto dark:text-gray-200 ${columns}`}
      >
        {paragraphs.map((p, i) => (
          <p key={i} className="mb-3 [orphans:2] [widows:2]">
            {p}
          </p>
        ))}
      </div>
    </div>
  );
}
