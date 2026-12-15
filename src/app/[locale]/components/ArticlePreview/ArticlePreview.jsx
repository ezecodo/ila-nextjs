"use client";

import EntityBadges from "../EntityBadges/EntityBadges";
import ArticleHead, { readingMinutesOf } from "../ArticleHead/ArticleHead";
import { articleTransforms, renderArticleBody } from "@/lib/articleRender";

// Vorschau del artículo COMPLETO tal como sale en la web — la usa el publilab
// (botón "Vorschau"). Marco y clases calcados de la página pública
// (ausgaben/[...legacyPath]/page.js): columna max-w-3xl con la de artículos
// relacionados (320px) a la derecha, cabecera compartida (ArticleHead: ila N ·
// tipo, título, subtítulo, autoría · fecha · lectura), imágenes (la principal a
// sangre en el móvil), Vorspann como lead, cuerpo, Zusatzinfo y temas al final.
// El cuerpo pasa por el MISMO formateo que la web (src/lib/articleRender.js,
// variante "ausgaben" si va en un Dossier, "online" si no).
//
// Si cambia el marco de la página pública, actualizar acá también (el
// formateo del cuerpo ya es compartido; el marco de alrededor todavía no).
// Sin interacción (links/hover/popup): es para ver, no para navegar.
//
// Props (todas opcionales salvo bodyHtml):
//   bodyHtml, locale, variant ("ausgaben" | "online"), date, title, subtitle,
//   vorspannHtml, additionalInfoHtml, beitragstyp, beitragssubtyp,
//   edition { number, title }, authors [nombre], interviewees [nombre],
//   regions/topics/categories [{ id, name }], images [{ url, alt, title }],
//   mediaTitle (Buchbesprechung).
export default function ArticlePreview({
  bodyHtml,
  locale = "de",
  variant = "ausgaben",
  date,
  title,
  subtitle,
  vorspannHtml,
  additionalInfoHtml,
  beitragstyp,
  beitragssubtyp,
  edition,
  authors = [],
  interviewees = [],
  regions = [],
  topics = [],
  categories = [],
  images = [],
  mediaTitle,
}) {
  const { rewriteEditionLinksWithLocale } = articleTransforms(variant);
  const html = renderArticleBody(bodyHtml || "", locale, variant);
  const hasText = (h) => !!(h || "").replace(/<[^>]+>/g, "").trim();

  const formatDate = (d) => {
    if (!d) return "";
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return "";
    return dt.toLocaleDateString(locale === "es" ? "es-ES" : "de-DE", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  // Buchbesprechung: la tapa va flotada dentro del Vorspann (igual que la web).
  const isBuchbesprechung = beitragstyp === "Buchbesprechung";
  const bookCoverImage = isBuchbesprechung ? images[0] : null;
  const remainingImages = bookCoverImage ? images.slice(1) : images;
  const isInterview =
    (beitragstyp || "").toLowerCase() === "interview" && interviewees.length > 0;
  const hasVorspann = hasText(vorspannHtml);

  return (
    <main className="max-w-4xl lg:max-w-7xl mx-auto px-4 py-6 md:px-6">
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10 lg:items-start">
        <article>
          <div className="max-w-3xl mx-auto lg:ml-auto lg:mr-0">
            <ArticleHead
              edition={edition?.number ? `ila ${edition.number}` : null}
              typeLabel={
                beitragstyp
                  ? [beitragstyp, beitragssubtyp].filter(Boolean).join(" → ")
                  : null
              }
              title={title || <span className="text-gray-300">Titel</span>}
              subtitle={subtitle}
              authors={
                authors.length > 0 ? (
                  <span className="font-semibold">{authors.join(", ")}</span>
                ) : null
              }
              interviewees={
                isInterview ? (
                  <span className="font-semibold">{interviewees.join(", ")}</span>
                ) : null
              }
              date={formatDate(date)}
              readingMinutes={readingMinutesOf(html)}
            />
          </div>

          {/* IMÁGENES (la web: horizontal → recorte 3:2; vertical/cuadrada →
              completa con tope de alto — acá sin medir, se muestra completa
              con el mismo tope, que es lo que pasa con la mayoría de los
              recortes del PDF). */}
          {remainingImages.length > 0 && (
            <div className="flex flex-col items-center mb-6 gap-4">
              {remainingImages.map((image, idx) => (
                <div
                  key={image.url || idx}
                  className={`w-full max-w-3xl ${
                    idx === 0 ? "-mx-4 w-[calc(100%+2rem)] md:mx-0 md:w-full" : ""
                  }`}
                >
                  <div className={`overflow-hidden ${idx === 0 ? "md:shadow-md" : "shadow-md"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={image.url}
                      alt={image.alt || "Imagen del artículo"}
                      className="w-full mx-auto object-contain"
                      style={{ maxHeight: "80vh" }}
                    />
                  </div>
                  <div className={`mt-2 ${idx === 0 ? "px-4 text-left md:px-0" : "text-center"}`}>
                    {image.alt && (
                      <p className="text-sm italic text-gray-600">{image.alt}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {mediaTitle && isBuchbesprechung && (
            <p className="mb-3 text-sm italic text-gray-600 dark:text-gray-300">
              {mediaTitle}
            </p>
          )}

          {/* VORSPANN */}
          {(hasVorspann || bookCoverImage) && (
            <div className="mb-6 border-l-2 border-[#BD0E0D] pl-4 md:pl-5">
              <div className="article-content text-[17px] md:text-xl font-medium leading-relaxed text-gray-900 dark:text-gray-100">
                {bookCoverImage && (
                  <figure
                    className="inline-image-figure inline-image-left"
                    style={{ width: "35%" }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={bookCoverImage.url}
                      alt={bookCoverImage.alt || "Buchcover"}
                      className="shadow-md"
                    />
                    {bookCoverImage.alt && <figcaption>{bookCoverImage.alt}</figcaption>}
                  </figure>
                )}
                {hasVorspann && (
                  <div
                    dangerouslySetInnerHTML={{
                      __html: rewriteEditionLinksWithLocale(vorspannHtml, locale),
                    }}
                  />
                )}
              </div>
            </div>
          )}

          {/* CUERPO */}
          <div
            className={`article-content text-gray-700 dark:text-gray-200${variant === "online" ? " mt-6" : ""}`}
            dangerouslySetInnerHTML={{ __html: html }}
          />

          {/* ZUSATZINFO */}
          {hasText(additionalInfoHtml) && (
            <div className="mt-8 mb-6 p-5 bg-gray-50 dark:bg-gray-800 border-l-4 border-red-600 rounded-r-lg shadow-sm">
              <div
                className="text-sm leading-relaxed text-gray-700 dark:text-gray-300 [&_p]:mb-2 [&_a]:text-blue-600 [&_a]:hover:underline"
                dangerouslySetInnerHTML={{
                  __html: rewriteEditionLinksWithLocale(additionalInfoHtml, locale),
                }}
              />
            </div>
          )}

          {/* Temas y regiones al final */}
          <div className="mt-10 flex flex-wrap gap-2 items-center">
            <EntityBadges
              categories={categories}
              regions={regions}
              topics={topics}
              locale={locale}
            />
          </div>
        </article>

        {/* Lugar de "artículos relacionados" en la web — vacío, solo para que
            el ancho del texto sea el mismo. */}
        <aside className="hidden lg:block">
          <div className="border border-dashed border-gray-200 px-4 py-6 text-xs text-gray-300 text-center">
            Verwandte Artikel
          </div>
        </aside>
      </div>
    </main>
  );
}
