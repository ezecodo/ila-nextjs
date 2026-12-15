"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  FaInstagram,
  FaFacebookF,
  FaGlobe,
  FaNewspaper,
  FaCalendarAlt,
  FaBook,
  FaEnvelope,
  FaExternalLinkAlt,
  FaChevronRight,
} from "react-icons/fa";

import { IlaMark } from "../dashboard/ila-stories/StoryTemplates";
import InstagramPosts from "./InstagramPosts";

// Página del "link in bio" de Instagram: quien llega viene del teléfono, con una
// sola mano y buscando algo concreto. Una columna angosta, un solo estilo de
// tarjeta y el rojo de la marca solo donde hay que tocar.

const ICONS = {
  globe: FaGlobe,
  newspaper: FaNewspaper,
  calendar: FaCalendarAlt,
  book: FaBook,
  envelope: FaEnvelope,
  instagram: FaInstagram,
  facebook: FaFacebookF,
};

const CATEGORIES = ["general", "articles", "events", "editions", "social"];

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BD0E0D]";

const stripHtml = (html) =>
  String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const hostOf = (url) => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
};

// Un título cargado como dirección en mayúsculas ("WWW.ILA-WEB.DE") se muestra
// como se escribe una dirección.
const linkTitle = (link, locale) => {
  const title = (locale === "es" && link.titleES) || link.title || "";
  return /^[^\s]+\.[a-z]{2,}$/i.test(title) && title === title.toUpperCase()
    ? title.toLowerCase()
    : title;
};

function SectionTitle({ children, hint }) {
  return (
    <div className="mb-4">
      <h2 className="flex items-center gap-2.5 text-[17px] font-bold leading-tight text-gray-900 dark:text-white">
        <span aria-hidden="true" className="h-4 w-1 bg-[#BD0E0D]" />
        {children}
      </h2>
      {hint && (
        <p className="mt-1 pl-[14px] text-[13px] leading-snug text-gray-600 dark:text-gray-400">
          {hint}
        </p>
      )}
    </div>
  );
}

// Futura no trae la é: se dibuja el acento encima de la e (como en la cabecera).
function Tagline({ locale }) {
  if (locale !== "es") return "Das Lateinamerika-Magazin";
  return (
    <>
      La revista de Am
      <span style={{ position: "relative", display: "inline-block" }}>
        e
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            left: "0.24em",
            top: "0.12em",
            width: "0.17em",
            height: "0.08em",
            background: "#fff",
            borderRadius: "0.03em",
            transform: "rotate(-35deg)",
          }}
        />
      </span>
      rica Latina
    </>
  );
}

function Header({ locale }) {
  const t = useTranslations("linksPage");
  return (
    <header className="bg-[#BD0E0D] px-5 pb-6 pt-7 text-white">
      <a
        href={`/${locale}`}
        className={`inline-flex items-end gap-4 ${focusRing} focus-visible:outline-white`}
      >
        <IlaMark className="w-[76px]" />
        <span className="pb-1">
          <span className="futura block text-[19px] font-bold leading-tight">
            <Tagline locale={locale} />
          </span>
          <span className="mt-1 block text-[13px] text-white/80">
            {t("since")}
          </span>
        </span>
      </a>
    </header>
  );
}

function IssueCard({ issue, locale }) {
  const t = useTranslations("linksPage");
  const title =
    locale === "es" ? issue.titleES || issue.title : issue.title || "";
  const summary = stripHtml(locale === "es" ? issue.summaryES : issue.summary);
  const date = issue.datePublished
    ? new Intl.DateTimeFormat(locale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(issue.datePublished))
    : "";

  return (
    <section>
      <SectionTitle>{t("currentIssue")}</SectionTitle>
      <Link
        href={`/${locale}/editions/${issue.id}`}
        className={`group flex gap-4 border border-gray-200 bg-white p-3 transition-shadow hover:shadow-md dark:border-gray-800 dark:bg-gray-900 ${focusRing}`}
      >
        {issue.coverImage && (
          <img
            src={issue.coverImage}
            alt=""
            className="aspect-[2/3] w-[108px] flex-none object-cover shadow-[0_4px_12px_-4px_rgba(0,0,0,0.35)]"
          />
        )}
        <span className="flex min-w-0 flex-1 flex-col justify-center py-0.5">
          <span className="text-[13px] font-semibold text-[#BD0E0D]">
            {t("issueLabel", { number: issue.number, date })}
          </span>
          <span className="mt-1 text-[22px] font-bold leading-tight text-gray-900 dark:text-white">
            {title}
          </span>
          {issue.subtitle && locale !== "es" && (
            <span className="mt-1 text-[14px] leading-snug text-gray-700 dark:text-gray-300">
              {issue.subtitle}
            </span>
          )}
          {summary && (
            <span className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-gray-600 dark:text-gray-400">
              {summary}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 pt-3 text-[14px] font-semibold text-[#BD0E0D]">
            {t("toIssue")}
            <FaChevronRight
              aria-hidden="true"
              size={11}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </span>
        </span>
      </Link>
    </section>
  );
}

function LinkRow({ link, locale, onOpen }) {
  const title = linkTitle(link, locale);
  const host = hostOf(link.url);
  // La dirección solo se muestra si sale de ila: dentro de la web no dice nada.
  const external = !host.endsWith("ila-web.de");
  const detail = link.authorName || (external ? host : "");
  const Icon = ICONS[link.icon] || (external ? FaExternalLinkAlt : FaNewspaper);
  // Destacado = ícono en rojo lleno y filete a la izquierda. El rojo de fondo
  // queda para el contenido (post, dossier): dos bloques rojos llenos competían.
  const featured = link.isFeatured;

  return (
    <a
      href={link.url}
      onClick={(e) => onOpen(e, link)}
      className={`group flex min-h-[64px] items-center gap-3.5 border border-gray-200 bg-white px-4 py-3 text-gray-900 transition-colors hover:border-gray-400 dark:border-gray-800 dark:bg-gray-900 dark:text-white ${focusRing} ${
        featured ? "border-l-[3px] border-l-[#BD0E0D] pl-[14px]" : ""
      }`}
    >
      {link.imageUrl ? (
        <img
          src={link.imageUrl}
          alt=""
          className={`flex-none object-cover ${
            link.category === "editions" ? "h-14 w-10" : "h-11 w-11"
          }`}
          loading="lazy"
        />
      ) : (
        <span
          aria-hidden="true"
          className={`flex h-10 w-10 flex-none items-center justify-center ${
            featured
              ? "bg-[#BD0E0D] text-white"
              : "bg-red-50 text-[#BD0E0D] dark:bg-red-950"
          }`}
        >
          <Icon size={17} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-snug">
          {title}
        </span>
        {detail && (
          <span
            className={`mt-0.5 block truncate text-[12px] text-gray-500 dark:text-gray-400`}
          >
            {detail}
          </span>
        )}
      </span>
      <FaChevronRight
        aria-hidden="true"
        size={12}
        className={`flex-none transition-transform group-hover:translate-x-0.5 text-gray-400 group-hover:text-[#BD0E0D]`}
      />
    </a>
  );
}

function Skeleton() {
  return (
    <div aria-hidden="true" className="space-y-3">
      <div className="h-5 w-40 animate-pulse bg-gray-200 dark:bg-gray-800" />
      <div className="h-[184px] animate-pulse bg-gray-100 dark:bg-gray-900" />
      <div className="h-16 animate-pulse bg-gray-100 dark:bg-gray-900" />
      <div className="h-16 animate-pulse bg-gray-100 dark:bg-gray-900" />
    </div>
  );
}

export default function LinksPage() {
  const locale = useLocale();
  const t = useTranslations("linksPage");
  const tNav = useTranslations("navMenu");
  const [links, setLinks] = useState([]);
  const [currentDossier, setCurrentDossier] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadLinks() {
      try {
        const [linksRes, edRes] = await Promise.all([
          fetch("/api/links"),
          fetch("/api/editions?current=true"),
        ]);
        const data = await linksRes.json();
        const ed = await edRes.json();
        setLinks(Array.isArray(data) ? data : []);
        setCurrentDossier(ed && ed.id ? ed : null);
      } catch (err) {
        console.error("Error cargando links:", err);
      } finally {
        setLoading(false);
      }
    }
    loadLinks();
  }, []);

  // Vista previa del panel (iframe con ?preview=1): se mira y se desplaza, pero
  // los toques no navegan ni cuentan clics o visitas.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("preview") !== "1")
      return;
    const block = (e) => {
      if (!e.target.closest?.("a, button")) return;
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener("click", block, true);
    return () => document.removeEventListener("click", block, true);
  }, []);

  // Cuenta el clic sin frenar la navegación. Lo de ila se abre en la misma
  // pestaña; lo de afuera, en una nueva.
  const openLink = (e, link) => {
    if (typeof link.id === "number") {
      fetch(`/api/links/click/${link.id}`, {
        method: "POST",
        keepalive: true,
      }).catch(() => {});
    }
    if (!hostOf(link.url).endsWith("ila-web.de")) {
      e.preventDefault();
      window.open(link.url, "_blank", "noopener,noreferrer");
    }
  };

  // El Dossier vigente tiene su propia tarjeta: no se repite en la lista.
  const groups = useMemo(() => {
    const grouped = {};
    for (const link of links) {
      const cat = link.category || "general";
      if (
        cat === "editions" &&
        currentDossier &&
        (String(link.url).includes(`/editions/${currentDossier.id}`) ||
          link.editionNumber === currentDossier.number)
      ) {
        continue;
      }
      (grouped[cat] ||= []).push(link);
    }
    return Object.entries(grouped).sort(
      ([a], [b]) => CATEGORIES.indexOf(a) - CATEGORIES.indexOf(b),
    );
  }, [links, currentDossier]);

  return (
    <div className="min-h-screen bg-gray-100 font-sans text-gray-900 dark:bg-black">
      <div className="mx-auto flex min-h-screen w-full max-w-[480px] flex-col bg-gray-50 shadow-sm dark:bg-gray-950">
        <Header locale={locale} />

        <main className="flex-1 space-y-10 px-4 pb-10 pt-7">
          {/* Primero: quien llega desde un post de Instagram busca esa imagen. */}
          <InstagramPosts />

          {loading ? (
            <Skeleton />
          ) : (
            <>
              {currentDossier && (
                <IssueCard issue={currentDossier} locale={locale} />
              )}
              {groups.map(([category, items]) => (
                <section key={category}>
                  {groups.length > 1 && (
                    <SectionTitle>
                      {CATEGORIES.includes(category)
                        ? t(`categories.${category}`)
                        : category}
                    </SectionTitle>
                  )}
                  <div className="space-y-2.5">
                    {items.map((link) => (
                      <LinkRow
                        key={link.id}
                        link={link}
                        locale={locale}
                        onOpen={openLink}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </>
          )}
        </main>

        <footer className="border-t border-gray-200 px-5 pb-8 pt-6 text-center dark:border-gray-800">
          <div className="flex justify-center gap-2">
            {[
              ["https://instagram.com/ila_bonn", FaInstagram, "Instagram"],
              ["https://facebook.com/ila.web", FaFacebookF, "Facebook"],
            ].map(([href, Icon, label]) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className={`flex h-11 w-11 items-center justify-center text-gray-500 transition-colors hover:text-[#BD0E0D] dark:text-gray-400 ${focusRing}`}
              >
                <Icon size={20} />
              </a>
            ))}
          </div>
          <a
            href={`/${locale}`}
            className={`mt-2 inline-block text-[14px] font-semibold text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-[#BD0E0D] dark:text-white ${focusRing}`}
          >
            www.ila-web.de
          </a>
          <p className="mt-3 text-[12px] text-gray-500 dark:text-gray-400">
            <a
              href={`/${locale}/about/legal`}
              className={`hover:text-gray-900 dark:hover:text-white ${focusRing}`}
            >
              {tNav("legalNotice")}
            </a>
            <span aria-hidden="true" className="mx-2">
              ·
            </span>
            <a
              href={`/${locale}/about/privacy`}
              className={`hover:text-gray-900 dark:hover:text-white ${focusRing}`}
            >
              {tNav("privacy")}
            </a>
          </p>
        </footer>
      </div>
    </div>
  );
}
