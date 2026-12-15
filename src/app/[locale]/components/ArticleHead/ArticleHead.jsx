"use client";

import { useTranslations } from "next-intl";

// Cabecera del artículo, estilo portal: contexto (ila N · tipo), título,
// subtítulo y una línea con autoría · fecha · tiempo de lectura. La usan las
// dos páginas públicas (ausgaben, online) y la Vorschau del publilab
// (ArticlePreview), así las tres se ven igual.
//
// Es solo el marco: los links (dossier, autor·innen con su HoverInfo, idiomas,
// favoritos) los arma cada página y llegan como nodos, porque la Vorschau no
// navega y las páginas sí.
//
// Props:
//   edition       nodo "ila 482" (link o texto), o null
//   typeLabel     "Buchbesprechung → …", o null
//   title, subtitle
//   authors       nodo con los nombres, o null
//   interviewees  nodo con los nombres (solo entrevistas), o null
//   date          texto ya formateado
//   readingMinutes número, o null
//   actions       nodo a la derecha de la línea de autoría (Artikel merken)
//   children      debajo de todo (barra de idiomas, versión original…)
export default function ArticleHead({
  edition,
  typeLabel,
  title,
  subtitle,
  authors,
  interviewees,
  date,
  readingMinutes,
  actions,
  children,
}) {
  const t = useTranslations("article");
  const hasKicker = edition || typeLabel;
  const meta = [
    date,
    readingMinutes ? t("readingTime", { minutes: readingMinutes }) : null,
  ].filter(Boolean);

  return (
    <header className="mb-5 md:mb-6">
      {hasKicker && (
        <p className="mb-2 flex flex-wrap items-baseline gap-x-2 text-[13px] font-bold uppercase tracking-[0.08em] text-[#BD0E0D]">
          {edition && <span className="normal-case tracking-normal">{edition}</span>}
          {edition && typeLabel && (
            <span aria-hidden="true" className="text-gray-300 dark:text-gray-600">
              ·
            </span>
          )}
          {typeLabel && (
            <span className="text-gray-500 dark:text-gray-400">{typeLabel}</span>
          )}
        </p>
      )}

      <h1
        className="text-[2rem] md:text-5xl font-bold leading-[1.1] tracking-tight text-gray-900 dark:text-white break-words hyphens-auto text-balance"
        itemProp="headline"
        data-tts="title"
      >
        {title}
      </h1>

      {subtitle && (
        <h2
          className="mt-3 text-lg md:text-xl leading-snug text-gray-600 dark:text-gray-300"
          data-tts="subtitle"
        >
          {subtitle}
        </h2>
      )}

      {(authors || meta.length > 0 || actions) && (
        <div className="mt-4 flex items-start justify-between gap-3 border-t border-gray-200 pt-3 dark:border-gray-700">
          <div className="min-w-0 text-sm leading-snug text-gray-600 dark:text-gray-300">
            {authors && (
              <p
                className="text-gray-900 dark:text-gray-100"
                itemProp="author"
                itemScope
                itemType="https://schema.org/Person"
              >
                {interviewees ? (
                  <>
                    {t("bylineInterview")} {authors} {t("bylineWith")}{" "}
                    {interviewees}
                  </>
                ) : (
                  <>
                    {t("bylineBy")} {authors}
                  </>
                )}
              </p>
            )}
            {meta.length > 0 && (
              <p className="mt-0.5 text-gray-500 dark:text-gray-400">
                {meta.join(" · ")}
              </p>
            )}
          </div>
          {actions && <div className="shrink-0 print:hidden">{actions}</div>}
        </div>
      )}

      {children}
    </header>
  );
}

// Minutos de lectura (≈200 palabras por minuto) a partir del HTML del cuerpo
export function readingMinutesOf(html) {
  const words = (html || "")
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return words >= 120 ? Math.max(1, Math.round(words / 200)) : null;
}
