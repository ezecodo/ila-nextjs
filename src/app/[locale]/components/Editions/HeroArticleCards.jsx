"use client";

// Tarjetas de la primera franja de la home (al lado de la portada del dossier).
// Las dos se estiran al alto de su celda: la imagen absorbe lo que sobre, así la
// franja nunca deja un hueco debajo del texto. Sin foto, ese lugar lo llena el
// comienzo del artículo (nada de recuadros de color de relleno).
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link as LocaleLink } from "@/i18n/navigation";
import ArticleLink from "../Articles/ArticleLink/ArticleLink";
import EntityBadges from "../EntityBadges/EntityBadges";
import FavoriteButton from "../FavoriteButton/FavoriteButton";
import HoverInfo from "../HoverInfo/HoverInfo";
import ColumnText, { toParagraphs } from "./ColumnText";

// También los usa DossierPreload, para bajar el mismo archivo.
export const LEAD_SIZES = "(max-width: 1280px) 45vw, 620px";
export const COMPACT_SIZES = "220px";

const stripHTML = (html) =>
  (html || "")
    // Los cortes de párrafo o verso separan palabras
    .replace(/<(br|\/p|\/div|\/h[1-6]|\/li)\b[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

function useArticleText(article) {
  const locale = useLocale();
  const isES = locale === "es" && article.isTranslatedES;
  return {
    locale,
    title: isES ? article.titleES : article.title,
    subtitle: isES ? article.subtitleES : article.subtitle,
    teaser: isES
      ? stripHTML(article.previewTextES) || stripHTML(article.contentES).slice(0, 400)
      : stripHTML(article.previewText) || stripHTML(article.content).slice(0, 400),
    body: isES ? article.contentES : article.content,
    intro: isES ? article.previewTextES : article.previewText,
    image: article.images?.[0]?.url ? article.images[0] : null,
  };
}

const underline =
  "bg-gradient-to-r from-[#BD0E0D] to-[#BD0E0D] bg-[length:0%_2px] bg-left-bottom bg-no-repeat group-hover:bg-[length:100%_2px] transition-all duration-500";

function Authors({ article }) {
  const t = useTranslations("article");
  if (!article.authors?.length) return null;
  return (
    <p className="relative z-10 w-fit text-[12px] text-gray-500 dark:text-gray-400">
      {t("by")}{" "}
      {article.authors.map((author, i) => (
        <span key={author.id}>
          <LocaleLink
            href={`/authors/${author.id}`}
            className="text-[#BD0E0D] hover:underline font-semibold"
          >
            <HoverInfo id={author.id} name={author.name} entityType="authors" />
          </LocaleLink>
          {i < article.authors.length - 1 && ", "}
        </span>
      ))}
    </p>
  );
}

function CardImage({ image, title, sizes, priority = false }) {
  return (
    <Image
      src={image.url}
      alt={image.alt || title || ""}
      fill
      sizes={sizes}
      priority={priority}
      style={{ objectFit: "cover", objectPosition: "50% 30%" }}
      className="transition-transform duration-700 ease-out group-hover:scale-[1.04]"
    />
  );
}

// Artículo principal sin foto: título grande y el comienzo del texto a dos
// columnas, como una página del Heft.
function LeadTextCard({ article }) {
  const { locale, title, subtitle, intro, body } = useArticleText(article);
  const introText = stripHTML(intro);
  // Sin entretítulos: en texto plano se leerían como un párrafo más
  const paragraphs = useMemo(
    () =>
      toParagraphs(
        (body || "").replace(/<(h[1-6])\b[^>]*>[\s\S]*?<\/\1>/gi, ""),
      ).slice(0, 30),
    [body],
  );
  return (
    <article className="group relative flex h-full flex-col">
      <div className="flex items-start justify-between gap-4">
        <EntityBadges
          categories={article.categories}
          regions={article.regions}
          topics={article.topics}
          context="articles"
          locale={locale}
          maxBadges={3}
          className="relative z-10 w-fit"
        />
        <div className="relative z-10 ml-auto shrink-0">
          <FavoriteButton articleId={article.id} variant="compact" />
        </div>
      </div>
      <h3
        lang={locale}
        className="mt-2 break-words font-oswald text-[32px] xl:text-[42px] font-semibold leading-[1.08] text-[#2b2b2b] dark:text-gray-100 text-balance"
      >
        <span className={underline}>{title}</span>
      </h3>
      {subtitle && (
        <p className="mt-2 text-[17px] leading-snug text-gray-600 dark:text-gray-400 line-clamp-2">
          {subtitle}
        </p>
      )}
      {introText && (
        <p className="mt-3 text-base font-semibold leading-relaxed text-gray-900 dark:text-gray-100 line-clamp-4">
          {introText}
        </p>
      )}
      <ColumnText
        paragraphs={paragraphs}
        lang={locale}
        columns="[column-count:1] xl:[column-count:2]"
        className="mb-3 mt-4 min-h-[130px] flex-1"
      />
      <Authors article={article} />
      <ArticleLink article={article} className="absolute inset-0 z-0">
        <span className="sr-only">{title}</span>
      </ArticleLink>
    </article>
  );
}

// Tarjeta sin foto para las filas a todo el ancho y el carrusel del móvil.
export function TextArticleCard({ article, className = "" }) {
  const { locale, title, subtitle, teaser } = useArticleText(article);
  return (
    <article
      className={`group relative flex h-full flex-col border-t-2 border-[#2b2b2b] pt-3 dark:border-gray-400 ${className}`}
    >
      <EntityBadges
        categories={article.categories}
        regions={article.regions}
        topics={article.topics}
        context="articles"
        locale={locale}
        maxBadges={2}
        className="relative z-10 w-fit"
      />
      <h3
        lang={locale}
        className="mt-2 break-words hyphens-auto font-oswald text-[22px] font-semibold leading-[1.15] text-[#2b2b2b] dark:text-gray-100 text-balance"
      >
        <span className={underline}>{title}</span>
      </h3>
      {subtitle && (
        <p className="mt-1.5 text-[14px] leading-snug text-gray-600 dark:text-gray-400 line-clamp-3">
          {subtitle}
        </p>
      )}
      {teaser && (
        <p className="mt-2 text-[14px] leading-relaxed text-gray-700 dark:text-gray-300 line-clamp-5">
          {teaser}
        </p>
      )}
      <div className="mt-auto flex items-end justify-between gap-2 pt-3">
        <Authors article={article} />
        <div className="relative z-10 ml-auto shrink-0">
          <FavoriteButton articleId={article.id} variant="compact" />
        </div>
      </div>
      <ArticleLink article={article} className="absolute inset-0 z-0">
        <span className="sr-only">{title}</span>
      </ArticleLink>
    </article>
  );
}

export function LeadArticleCard({ article }) {
  const { locale, title, subtitle, teaser, image } = useArticleText(article);
  if (!image) return <LeadTextCard article={article} />;
  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative min-h-[260px] w-full flex-1 overflow-hidden bg-gray-100 dark:bg-gray-800">
        <CardImage
          image={image}
          title={title}
          sizes={LEAD_SIZES}
          priority
        />
        <div className="absolute right-2.5 top-2.5 z-10 rounded-full bg-white/90 p-1 shadow-sm dark:bg-gray-800/90">
          <FavoriteButton articleId={article.id} variant="compact" />
        </div>
      </div>
      <div className="flex flex-col gap-2 pt-3">
        <EntityBadges
          categories={article.categories}
          regions={article.regions}
          topics={article.topics}
          context="articles"
          locale={locale}
          maxBadges={3}
          className="relative z-10 w-fit"
        />
        <h3 className="font-oswald text-[28px] xl:text-[34px] font-semibold leading-[1.08] text-[#2b2b2b] dark:text-gray-100 text-balance">
          <span className={underline}>{title}</span>
        </h3>
        {subtitle && (
          <p className="text-[15px] leading-snug text-gray-600 dark:text-gray-400 line-clamp-2">
            {subtitle}
          </p>
        )}
        {teaser && (
          <p className="text-[15px] leading-relaxed text-gray-700 dark:text-gray-300 line-clamp-2">
            {teaser}
          </p>
        )}
        <Authors article={article} />
      </div>
      <ArticleLink article={article} className="absolute inset-0 z-0">
        <span className="sr-only">{title}</span>
      </ArticleLink>
    </article>
  );
}

const TEASER_LINE = 20; // px, igual que leading-5

// Ocupa el alto que sobra en la tarjeta y muestra las líneas enteras que entran
// (o ninguna). No suma alto propio, así nunca hace la franja más alta que la portada.
function FillTeaser({ text }) {
  const ref = useRef(null);
  const [lines, setLines] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setLines(Math.floor(entry.contentRect.height / TEASER_LINE)),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="min-h-0 flex-1 basis-0 overflow-hidden">
      {text && lines > 0 && (
        <p
          className="line-clamp-1 text-[13px] leading-5 text-gray-700 dark:text-gray-300"
          style={{ WebkitLineClamp: lines }}
        >
          {text}
        </p>
      )}
    </div>
  );
}

export function CompactArticleCard({ article }) {
  const { locale, title, subtitle, teaser, image } = useArticleText(article);
  return (
    <article className="group relative flex flex-1 gap-3 xl:gap-4 border-t border-gray-200 pt-4 first:border-t-0 first:pt-0 dark:border-gray-700">
      {image && (
        <div className="relative w-[32%] xl:w-[38%] shrink-0 overflow-hidden bg-gray-100 dark:bg-gray-800">
          <CardImage image={image} title={title} sizes={COMPACT_SIZES} />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h3
          lang={locale}
          className="shrink-0 break-words hyphens-auto font-oswald text-[17px] xl:text-[20px] font-semibold leading-[1.15] text-[#2b2b2b] dark:text-gray-100 text-balance line-clamp-4"
        >
          <span className={underline}>{title}</span>
        </h3>
        {subtitle && (
          <p className="shrink-0 text-[13px] leading-snug text-gray-600 dark:text-gray-400 line-clamp-2 xl:line-clamp-3">
            {subtitle}
          </p>
        )}
        <FillTeaser text={teaser} />
        <div className="mt-auto flex items-end justify-between gap-2">
          <Authors article={article} />
          <div className="relative z-10 ml-auto shrink-0">
            <FavoriteButton articleId={article.id} variant="compact" />
          </div>
        </div>
      </div>
      <ArticleLink article={article} className="absolute inset-0 z-0">
        <span className="sr-only">{title}</span>
      </ArticleLink>
    </article>
  );
}
