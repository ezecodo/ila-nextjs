"use client";

// Tarjetas de la primera franja de la home (al lado de la portada del dossier).
// El formato general es horizontal. Una foto cuadrada o vertical se ve entera dentro
// del marco horizontal, sobre su propio fondo desenfocado; si es vertical y le toca
// ser la principal, va al lado del texto. El alto que sobre lo llena el avance. Sin foto, ese lugar lo ocupa el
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

const withoutHeadings = (html) =>
  (html || "").replace(/<(h[1-6])\b[^>]*>[\s\S]*?<\/\1>/gi, " ");

// Comienzo del artículo en texto plano. La API lo manda recortado, quizá a mitad
// de palabra: la última se cambia por "…".
const openingText = (html) => {
  const text = stripHTML(withoutHeadings(html));
  return text.length > 400 ? text.replace(/[\s.,;:–-]*\s\S*$/, "…") : text;
};

function useArticleText(article) {
  const locale = useLocale();
  const isES = locale === "es" && article.isTranslatedES;
  const introText = stripHTML(
    isES ? article.previewTextES : article.previewText,
  );
  const opening = openingText(isES ? article.contentES : article.content);
  return {
    locale,
    // Párrafos para llenar el lugar que sobre: Vorspann y comienzo del artículo
    flow: [
      introText,
      introText && opening.startsWith(introText.slice(0, 60)) ? "" : opening,
    ].filter(Boolean),
    title: isES ? article.titleES : article.title,
    subtitle: isES ? article.subtitleES : article.subtitle,
    teaser: isES
      ? stripHTML(article.previewTextES) ||
        stripHTML(article.contentES).slice(0, 400)
      : stripHTML(article.previewText) ||
        stripHTML(article.content).slice(0, 400),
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

// Proporción (ancho / alto) de cada foto ya vista: la base casi nunca la tiene.
const ratios = new Map();
const DEFAULT_RATIO = 3 / 2;
const isHorizontal = (ratio) => ratio >= 1.2;

export function rememberRatio(url, { naturalWidth, naturalHeight }) {
  if (naturalWidth && naturalHeight) {
    ratios.set(url, naturalWidth / naturalHeight);
  }
}

function usePhotoRatio(image) {
  const [, refresh] = useState(0);
  const ratio =
    ratios.get(image?.url) ||
    (image?.width && image?.height ? image.width / image.height : null);
  const onLoad = (e) => {
    rememberRatio(image.url, e.currentTarget);
    refresh((n) => n + 1);
  };
  return [ratio || DEFAULT_RATIO, onLoad];
}

// `whole`: la foto entera, centrada, con ella misma desenfocada de fondo.
function CardImage({
  image,
  title,
  sizes,
  onLoad,
  whole = false,
  priority = false,
}) {
  return (
    <>
      {whole && (
        <Image
          src={image.url}
          alt=""
          aria-hidden="true"
          fill
          sizes={sizes}
          className="scale-125 object-cover opacity-70 blur-xl"
        />
      )}
      <Image
        src={image.url}
        alt={image.alt || title || ""}
        fill
        sizes={sizes}
        priority={priority}
        onLoad={onLoad}
        style={{
          objectFit: whole ? "contain" : "cover",
          objectPosition: whole ? "50% 50%" : "50% 30%",
        }}
        className="transition-transform duration-700 ease-out group-hover:scale-[1.04]"
      />
    </>
  );
}

// Pie de la tarjeta principal: autoría y etiquetas. Van abajo para que arriba
// mande el título, a la altura de la portada.
function LeadFooter({ article, locale }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <Authors article={article} />
      <EntityBadges
        categories={article.categories}
        regions={article.regions}
        topics={article.topics}
        context="articles"
        locale={locale}
        maxBadges={3}
        className="relative z-10 w-fit"
      />
    </div>
  );
}

// Artículo principal sin foto: título grande y el comienzo del texto a dos
// columnas, como una página del Heft.
function LeadTextCard({ article }) {
  const { locale, title, subtitle, intro, body } = useArticleText(article);
  const introText = stripHTML(intro);
  // Sin entretítulos: en texto plano se leerían como un párrafo más
  const paragraphs = useMemo(
    () => toParagraphs(withoutHeadings(body)).slice(0, 30),
    [body],
  );
  return (
    <article className="group relative flex h-full flex-col">
      <div className="flex items-start justify-between gap-4">
        <h3
          lang={locale}
          className="min-w-0 break-words font-oswald text-[32px] xl:text-[42px] font-semibold leading-[1.08] text-[#2b2b2b] dark:text-gray-100 text-balance"
        >
          <span className={underline}>{title}</span>
        </h3>
        <div className="relative z-10 shrink-0">
          <FavoriteButton articleId={article.id} variant="compact" />
        </div>
      </div>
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
      <LeadFooter article={article} locale={locale} />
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
  const { locale, title, subtitle, flow, image } = useArticleText(article);
  const [ratio, onLoad] = usePhotoRatio(image);
  if (!image) return <LeadTextCard article={article} />;

  const isVertical = ratio < 0.97;
  const whole = !isVertical && !isHorizontal(ratio);
  const photo = (
    <>
      <CardImage
        whole={whole}
        image={image}
        title={title}
        sizes={LEAD_SIZES}
        onLoad={onLoad}
        priority
      />
      <div className="absolute right-2.5 top-2.5 z-10 rounded-full bg-white/90 p-1 shadow-sm dark:bg-gray-800/90">
        <FavoriteButton articleId={article.id} variant="compact" />
      </div>
    </>
  );
  const heading = (
    <>
      <h3 className="font-oswald text-[28px] xl:text-[34px] font-semibold leading-[1.08] text-[#2b2b2b] dark:text-gray-100 text-balance">
        <span className={underline}>{title}</span>
      </h3>
      {subtitle && (
        <p className="text-[16px] font-semibold leading-snug text-gray-800 dark:text-gray-200 line-clamp-2">
          {subtitle}
        </p>
      )}
    </>
  );
  const link = (
    <ArticleLink article={article} className="absolute inset-0 z-0">
      <span className="sr-only">{title}</span>
    </ArticleLink>
  );

  // Foto vertical: título arriba y la foto entera con el texto al lado. A todo el
  // ancho habría que cortarle la mitad.
  if (isVertical) {
    return (
      <article className="group relative flex h-full flex-col gap-2">
        {heading}
        <div className="mt-1 flex min-h-[340px] flex-1 gap-5 [container-type:size]">
          <div
            className="relative shrink-0 self-start overflow-hidden bg-gray-100 dark:bg-gray-800"
            style={{
              aspectRatio: ratio,
              width: `min(66cqw, 100cqh * ${ratio})`,
            }}
          >
            {photo}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <FillTeaser paragraphs={flow} />
          </div>
        </div>
        <LeadFooter article={article} locale={locale} />
        {link}
      </article>
    );
  }

  // Crece hasta su alto natural; lo que sobre es del texto. Las panorámicas se
  // recortan un poco a los lados: tan bajas dejarían un hueco debajo.
  const frame = whole ? DEFAULT_RATIO : Math.min(ratio, 1.6);
  const naturalHeight = `calc(100cqw / ${frame})`;
  return (
    <article className="group relative flex h-full flex-col [container-type:inline-size]">
      <div
        className="relative w-full overflow-hidden bg-gray-100 dark:bg-gray-800"
        style={{
          flex: "1000 1 0px",
          minHeight: `min(260px, ${naturalHeight})`,
          maxHeight: naturalHeight,
        }}
      >
        {photo}
      </div>
      <div className="flex flex-1 flex-col gap-2 pt-3">
        {heading}
        {flow.length > 0 && (
          <FillTeaser paragraphs={flow} className="min-h-[48px]" />
        )}
        <LeadFooter article={article} locale={locale} />
      </div>
      {link}
    </article>
  );
}

const TEASER_LINE = 24; // px, igual que leading-6

// Ocupa el alto que sobra en la tarjeta y muestra las líneas enteras que entran
// (o ninguna). No suma alto propio, así nunca hace la franja más alta que la portada.
function FillTeaser({ paragraphs, className = "" }) {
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
    <div
      ref={ref}
      className={`flex-1 basis-0 overflow-hidden ${className || "min-h-0"}`}
    >
      {lines > 0 && (
        <p
          className="line-clamp-1 text-[15px] leading-6 text-gray-600 dark:text-gray-400"
          style={{ WebkitLineClamp: lines }}
        >
          {paragraphs.map((p, i) => (
            <span key={i} className={`block ${i > 0 ? "indent-4" : ""}`}>
              {p}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

// Avance que rodea la foto: sigue al lado y después por debajo, a todo el ancho.
// `line-clamp` no puede rodear un float, así que el texto se corta midiendo. El
// párrafo tiene alto 0 para no estirar la tarjeta: sólo usa el lugar que sobra.
// `footerRef`: el renglón del autor. El texto llena renglones enteros, así que
// casi siempre sobra un pedazo de renglón; el autor sube hasta pegarse al texto
// (transform: no cambia el alto, no vuelve a disparar la medición) y ese
// sobrante queda debajo, como margen antes de la siguiente tarjeta.
function WrapTeaser({ text, lang, footerRef }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!box) return;
    let active = true;
    const lift = (room) => {
      const footer = footerRef?.current;
      if (!footer) return;
      let spare = Math.max(0, Math.floor(room - el.scrollHeight));
      // Nunca más arriba que el final de la foto (si el texto es más corto
      // que la foto, el autor quedaría encima de ella)
      const img = box.querySelector(".float-left");
      if (img && spare) {
        footer.style.transform = "";
        const limit =
          footer.getBoundingClientRect().top -
          img.getBoundingClientRect().bottom -
          6;
        spare = Math.min(spare, Math.max(0, Math.floor(limit)));
      }
      footer.style.transform = spare ? `translateY(-${spare}px)` : "";
      // Línea divisoria: en el medio entre el autor (ya subido) y el comienzo
      // de la tarjeta siguiente, medido (el hueco depende del contenedor).
      const card = footer.parentElement;
      const line = card?.querySelector("[data-divider]");
      const next = card?.nextElementSibling?.querySelector(".flow-root");
      if (line && next) {
        const from = footer.getBoundingClientRect().bottom;
        const to = next.getBoundingClientRect().top;
        const top = (from + to) / 2 - card.getBoundingClientRect().top;
        line.style.top = `${Math.round(top)}px`;
      }
    };
    const fit = () => {
      if (!active) return;
      const room =
        box.getBoundingClientRect().bottom - el.getBoundingClientRect().top;
      const fits = (value) => {
        el.textContent = value;
        return el.scrollHeight <= room + 1;
      };
      if (fits(text)) return lift(room);
      const words = text.split(" ");
      const cut = (n) =>
        n
          ? `${words
              .slice(0, n)
              .join(" ")
              .replace(/[\s.,;:–-]+$/, "")}…`
          : "";
      let low = 0;
      let high = words.length - 1;
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        if (fits(cut(mid))) low = mid;
        else high = mid - 1;
      }
      el.textContent = cut(low);
      lift(room);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    // El título cambia de alto cuando llega su tipografía
    document.fonts?.ready.then(fit);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [text, footerRef]);
  return (
    <p
      ref={ref}
      lang={lang}
      className="mt-1.5 h-0 hyphens-auto text-[13px] leading-5 text-gray-600 dark:text-gray-400"
    />
  );
}

// `onLockedOpen`: exclusivo que esta persona todavía no puede leer — se ve
// igual, pero al tocarlo se llama a esta función (la oferta del Digital-Abo)
// en vez de abrir el artículo, y al pie va cuándo se libera.
export function CompactArticleCard({ article, kicker = null, onLockedOpen }) {
  const { locale, title, subtitle, flow, image } = useArticleText(article);
  const [ratio, onLoad] = usePhotoRatio(image);
  const footerRef = useRef(null);
  return (
    <article className="group relative flex flex-1 flex-col gap-1.5 pt-3 first:pt-0">
      <div className="flow-root flex-1">
        {image && (
          <div className="relative float-left mr-3 aspect-[3/2] w-[38%] overflow-hidden bg-gray-100 xl:mr-4 xl:w-[42%] dark:bg-gray-800">
            <CardImage
              whole={!isHorizontal(ratio)}
              image={image}
              title={title}
              sizes={COMPACT_SIZES}
              onLoad={onLoad}
            />
          </div>
        )}
        {kicker}
        <h3
          lang={locale}
          className="break-words hyphens-auto font-oswald text-[17px] xl:text-[20px] font-semibold leading-[1.15] text-[#2b2b2b] dark:text-gray-100 text-balance line-clamp-4"
        >
          <span className={underline}>{title}</span>
        </h3>
        {subtitle && (
          <p className="mt-1.5 text-[13px] font-semibold leading-snug text-gray-800 dark:text-gray-200 line-clamp-2 xl:line-clamp-3">
            {subtitle}
          </p>
        )}
        {flow.length > 0 && (
          <WrapTeaser
            text={flow.join(" ")}
            lang={locale}
            footerRef={footerRef}
          />
        )}
      </div>
      {/* El botón de guardar mide 32 px: con margen negativo no agranda el
          renglón del autor (antes dejaba un hueco encima de "von …").
          z-10: WrapTeaser lo sube con transform, que lo vuelve su propia capa;
          sin esto el enlace de la tarjeta quedaba encima del autor (no se
          podía tocar ni mostraba la cantidad de artículos). */}
      <div
        ref={footerRef}
        className={`pointer-events-none relative z-10 flex items-center justify-between gap-2 [&>*]:pointer-events-auto ${onLockedOpen ? "flex-wrap gap-y-0.5" : ""}`}
      >
        <Authors article={article} />
        {onLockedOpen ? (
          <LockedNote releaseDate={article.publicationDate} />
        ) : (
          <div className="relative z-10 -my-1.5 -mr-1.5 ml-auto shrink-0">
            <FavoriteButton articleId={article.id} variant="compact" />
          </div>
        )}
      </div>
      {/* Línea divisoria: WrapTeaser la centra entre el autor de esta
          tarjeta y la siguiente (hasta medir, al pie de la tarjeta). */}
      <span
        aria-hidden="true"
        data-divider
        className="pointer-events-none absolute inset-x-0 top-full h-px bg-gray-200 group-last:hidden dark:bg-gray-700"
      />
      {onLockedOpen ? (
        <button
          type="button"
          onClick={() => onLockedOpen(article)}
          aria-haspopup="dialog"
          className="absolute inset-0 z-0 cursor-pointer"
        >
          <span className="sr-only">{title}</span>
        </button>
      ) : (
        <ArticleLink article={article} className="absolute inset-0 z-0">
          <span className="sr-only">{title}</span>
        </ArticleLink>
      )}
    </article>
  );
}

// Renglón del Heft sin tarjeta con foto (panel "Editorial und Inhalt"): un
// artículo exclusivo que todavía no está en la portada, o uno que no se puede
// leer online. Mismo marco que CompactArticleCard (divisoria incluida).
export function TocLineCard({ kicker, title, subtitle, author, href, note }) {
  const locale = useLocale();
  return (
    <article className="group relative flex flex-col gap-1.5 pt-3 first:pt-0">
      <div>
        {kicker}
        <h3
          lang={locale}
          className={`break-words hyphens-auto font-oswald text-[17px] xl:text-[20px] font-semibold leading-[1.15] text-balance line-clamp-4 ${
            href
              ? "text-[#2b2b2b] dark:text-gray-100"
              : "text-gray-500 dark:text-gray-400"
          }`}
        >
          {href ? <span className={underline}>{title}</span> : title}
        </h3>
        {subtitle && (
          <p className="mt-1.5 text-[13px] font-semibold leading-snug text-gray-600 dark:text-gray-300 line-clamp-2">
            {subtitle}
          </p>
        )}
      </div>
      <div className="flex items-baseline justify-between gap-2 text-[13px]">
        {author && (
          <span className="min-w-0 truncate text-gray-600 dark:text-gray-400">
            {author}
          </span>
        )}
        {note && (
          <span className="ml-auto shrink-0 text-[12px] italic text-gray-400">
            {note}
          </span>
        )}
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -bottom-2 h-px bg-gray-200 group-last:hidden dark:bg-gray-700"
      />
      {href && (
        <LocaleLink href={href} className="absolute inset-0 z-0">
          <span className="sr-only">{title}</span>
        </LocaleLink>
      )}
    </article>
  );
}

// Fecha en que un exclusivo se libera para todos, ya escrita ("18. Dezember"),
// o null si no hay o ya pasó.
export function useReleaseDate(releaseDate) {
  const locale = useLocale();
  const date = releaseDate ? new Date(releaseDate) : null;
  if (!date || date <= new Date()) return null;
  return date.toLocaleDateString(locale === "es" ? "es-ES" : "de-DE", {
    day: "numeric",
    month: "long",
    ...(date.getFullYear() !== new Date().getFullYear() && {
      year: "numeric",
    }),
    timeZone: "Europe/Berlin",
  });
}

// "Ab 18. Dezember frei" (o "Bald frei verfügbar").
export function useReleaseLabel(releaseDate) {
  const t = useTranslations("dossiers");
  const date = useReleaseDate(releaseDate);
  return date ? t("lockedFrom", { date }) : t("lockedSoon");
}

export function LockIcon({ className = "h-3.5 w-3.5" }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
      />
    </svg>
  );
}

function LockedNote({ releaseDate }) {
  const label = useReleaseLabel(releaseDate);
  return (
    <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[12px] text-gray-500 dark:text-gray-400">
      <LockIcon />
      {label}
    </span>
  );
}
