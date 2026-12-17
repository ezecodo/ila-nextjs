"use client";

import { useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link as LocaleLink } from "@/i18n/navigation";
import HoverInfo from "../../HoverInfo/HoverInfo";
import ArticleLink from "../ArticleLink/ArticleLink";
import FavoriteButton from "../../FavoriteButton/FavoriteButton";

// Tarjeta de la "fila editorial" de los carruseles de artículos: foto 4:3
// arriba y el texto debajo, sobre blanco (la foto nunca tapa el texto).
// Las fotos verticales o escaneadas no se recortan: van enteras sobre una
// copia desenfocada de sí mismas, como en la portada.
const SIZES = "(max-width: 640px) 82vw, (max-width: 1024px) 45vw, 24vw";

const stripHTML = (html) =>
  (html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

// Sin foto propia: la tapa del Heft como objeto sobre su versión desenfocada
// (da contexto y vende el Heft); sin tapa, un bloque tipográfico rojo con el
// comienzo del texto. Nunca el hueco gris.
function NoImage({ cover, number, teaser }) {
  if (cover) {
    return (
      <>
        <Image
          src={cover}
          alt=""
          aria-hidden="true"
          fill
          sizes={SIZES}
          className="scale-110 object-cover opacity-70 blur-2xl"
        />
        <div className="absolute inset-0 bg-black/10" />
        <div className="absolute inset-y-[9%] left-1/2 aspect-[3/4] -translate-x-1/2 transition-transform duration-700 ease-out group-hover:-translate-y-1 group-hover:scale-[1.03]">
          <Image
            src={cover}
            alt={number ? `ila ${number}` : ""}
            fill
            sizes="200px"
            className="object-cover shadow-[0_10px_24px_-8px_rgba(0,0,0,0.55)]"
          />
        </div>
      </>
    );
  }
  return (
    <div className="absolute inset-0 flex flex-col bg-[#BD0E0D] p-5 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:14px_14px]"
      />
      <span
        aria-hidden="true"
        className="relative font-oswald text-6xl leading-[0.6] text-white/80"
      >
        „
      </span>
      <p className="relative mt-3 line-clamp-4 text-[15px] font-medium leading-snug">
        {teaser}
      </p>
      <span className="relative mt-auto inline-block self-start bg-white px-1.5 font-futura text-lg font-bold leading-tight text-[#BD0E0D]">
        ila
      </span>
    </div>
  );
}

const nameOf = (entity, locale) =>
  entity ? (locale === "es" && entity.nameES) || entity.name : null;

export default function RailCard({ article }) {
  const locale = useLocale();
  const t = useTranslations("article");
  const isES = locale === "es" && article.isTranslatedES;
  const title = isES ? article.titleES : article.title;
  const subtitle = isES ? article.subtitleES : article.subtitle;

  const image =
    article.images?.[0] ||
    (article.articleImage
      ? { url: article.articleImage, alt: article.imageAlt }
      : null);

  // Vertical o casi cuadrada → entera sobre fondo desenfocado (se sabe al cargar).
  const [upright, setUpright] = useState(false);

  const teaser = stripHTML(
    isES
      ? article.previewTextES || article.contentES
      : article.previewText || article.content,
  ).slice(0, 220);

  const kicker = [
    nameOf(article.regions?.[0], locale),
    nameOf(article.categories?.[0], locale),
  ]
    .filter(Boolean)
    .join(" · ");

  const year = article.edition?.datePublished
    ? new Date(article.edition.datePublished).getUTCFullYear()
    : article.publicationDate
      ? new Date(article.publicationDate).getFullYear()
      : null;

  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-gray-100 dark:bg-gray-800">
        {!image?.url && (
          <NoImage
            cover={article.edition?.coverImage}
            number={article.edition?.number}
            teaser={teaser}
          />
        )}
        {image?.url && (
          <>
            {upright && (
              <Image
                src={image.url}
                alt=""
                aria-hidden="true"
                fill
                sizes={SIZES}
                className="scale-110 object-cover opacity-60 blur-xl"
              />
            )}
            <Image
              src={image.url}
              alt={image.alt || title || ""}
              fill
              sizes={SIZES}
              onLoad={(e) => {
                const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
                if (w && h) setUpright(w / h < 1.15);
              }}
              className={`transition-transform duration-700 ease-out group-hover:scale-[1.04] ${
                upright ? "object-contain" : "object-cover"
              }`}
              style={upright ? undefined : { objectPosition: "50% 30%" }}
            />
          </>
        )}
        <div className="absolute right-2 top-2 z-10 rounded-full bg-white/90 p-1 opacity-0 shadow-sm transition-opacity focus-within:opacity-100 group-hover:opacity-100 dark:bg-gray-800/90 max-lg:opacity-90">
          <FavoriteButton articleId={article.id} variant="compact" />
        </div>
      </div>

      <div className="flex flex-1 flex-col pt-3">
        {kicker && (
          <p className="mb-1.5 truncate text-[11px] font-bold uppercase tracking-[0.12em] text-[#BD0E0D]">
            {kicker}
          </p>
        )}
        <h3 className="font-oswald text-[21px] font-semibold leading-[1.12] text-[#2b2b2b] text-balance line-clamp-3 dark:text-gray-100">
          <span className="bg-gradient-to-r from-[#BD0E0D] to-[#BD0E0D] bg-[length:0%_2px] bg-left-bottom bg-no-repeat transition-all duration-500 group-hover:bg-[length:100%_2px]">
            {title}
          </span>
        </h3>
        {subtitle && (
          <p className="mt-1.5 text-[14px] font-semibold leading-snug text-gray-800 line-clamp-2 dark:text-gray-200">
            {subtitle}
          </p>
        )}

        <div className="relative z-10 mt-auto flex items-baseline justify-between gap-3 pt-3 text-[12px]">
          {article.authors?.length > 0 ? (
            <span className="min-w-0 truncate text-gray-500 dark:text-gray-400">
              {t("by")}{" "}
              {article.authors.map((author, i) => (
                <span key={author.id}>
                  <LocaleLink
                    href={`/authors/${author.id}`}
                    className="font-semibold text-[#BD0E0D] hover:underline"
                  >
                    <HoverInfo
                      id={author.id}
                      name={author.name}
                      entityType="authors"
                    />
                  </LocaleLink>
                  {i < article.authors.length - 1 && ", "}
                </span>
              ))}
            </span>
          ) : (
            <span />
          )}
          {article.edition?.number && (
            <span className="shrink-0 font-semibold tabular-nums text-gray-400">
              ila {article.edition.number}
              {year ? ` · ${year}` : ""}
            </span>
          )}
        </div>
      </div>

      {/* Un solo <a> por tarjeta, debajo del autor y de favoritos */}
      <ArticleLink article={article} className="absolute inset-0 z-0">
        <span className="sr-only">{title}</span>
      </ArticleLink>
    </article>
  );
}
