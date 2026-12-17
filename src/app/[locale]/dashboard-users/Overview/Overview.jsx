"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  FaArrowRight,
  FaBookOpen,
  FaCompass,
  FaFilePdf,
  FaGlobeAmericas,
  FaHeadphones,
  FaHeart,
  FaLock,
  FaUnlock,
  FaColumns,
} from "react-icons/fa";
import useAboListenOn from "../../components/DigiAboOffer/useAboListenOn";
import FirstSteps from "./FirstSteps";

// Pantalla de entrada del DIGIabo: saludo con el estado del abo, el dossier
// actual, accesos a cada función y cómo sacarle provecho (Anhören, Lesemodus,
// Vorabzugang). Verde = sub-marca DIGIabo; rojo solo como filete de ila.
export default function Overview({ locale, abo, name, onTab }) {
  const t = useTranslations("user_dashboard.overview");
  const tTabs = useTranslations("user_dashboard.tabs");
  const listenOn = useAboListenOn();
  const [edition, setEdition] = useState(null);
  const [articles, setArticles] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const ed = await fetch("/api/editions?current=true").then((r) =>
          r.json(),
        );
        if (!alive || !ed?.number) return setArticles([]);
        setEdition(ed);
        const list = await fetch(`/api/articles/edition/${ed.number}`).then(
          (r) => r.json(),
        );
        if (alive) setArticles(Array.isArray(list) ? list : []);
      } catch {
        if (alive) setArticles([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const fmt = (d) =>
    new Date(d).toLocaleDateString(locale === "es" ? "es-ES" : "de-DE", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });

  const firstName = (name || "").trim().split(/\s+/)[0];
  const exclusive = (articles || []).filter((a) => a.isPublished === false);
  const tryArticle = (exclusive[0] || (articles || [])[0])?.legacyPath;
  const editionTitle =
    edition &&
    (locale === "es" && edition.titleES ? edition.titleES : edition.title);

  const tiles = [
    {
      key: "globila",
      href: `/${locale}/map`,
      Icon: FaGlobeAmericas,
      title: (
        <>
          GLOB<span className="text-[#89B881]">ila</span>
        </>
      ),
      text: t("tile_globila"),
      featured: true,
    },
    {
      key: "expeditions",
      Icon: FaCompass,
      title: tTabs("expeditions"),
      text: t("tile_expeditions"),
    },
    {
      key: "favorites",
      Icon: FaHeart,
      title: tTabs("favorites"),
      text: t("tile_favorites"),
    },
    {
      key: "pdf-dossiers",
      Icon: FaFilePdf,
      title: tTabs("pdf_dossiers"),
      text: t("tile_archive"),
    },
  ];

  const howto = [
    listenOn && {
      Icon: FaHeadphones,
      title: t("howto_listen_title"),
      text: t("howto_listen"),
    },
    {
      Icon: FaColumns,
      title: t("howto_reader_title"),
      text: t("howto_reader"),
    },
    {
      Icon: FaUnlock,
      title: t("howto_early_title"),
      text: t("howto_early"),
    },
  ].filter(Boolean);

  return (
    <div className="space-y-8">
      {/* saludo + estado del abo */}
      <section>
        <h2 className="font-oswald text-[26px] font-semibold leading-tight text-gray-900 dark:text-gray-100">
          {firstName ? t("hello", { name: firstName }) : t("hello_anon")}
        </h2>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-600 dark:text-gray-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[color:var(--dash-accent)] dark:text-[#89B881]">
            <span className="h-2 w-2 bg-[#89B881]" />
            {t("status_active")}
          </span>
          {abo?.since && (
            <span>· {t("status_since", { date: fmt(abo.since) })}</span>
          )}
          {abo?.until && (
            <span>· {t("status_until", { date: fmt(abo.until) })}</span>
          )}
        </p>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {t("intro")}
        </p>
      </section>

      {/* primeros pasos: aprender a usar el abo probando cada función */}
      <FirstSteps
        locale={locale}
        listenOn={listenOn}
        articlePath={tryArticle}
        onTab={onTab}
      />

      {/* dossier actual */}
      <section className="relative overflow-hidden border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
        <span className="absolute inset-y-0 left-0 w-1 bg-[#89B881]" />
        {edition ? (
          <div className="flex items-start gap-4 p-4 pl-5 sm:items-center sm:gap-5 sm:p-5 sm:pl-6">
            <button
              type="button"
              onClick={() => onTab("latest-dossier")}
              className="relative aspect-[3/4] w-24 shrink-0 overflow-hidden bg-gray-100 shadow-[0_8px_20px_-10px_rgba(0,0,0,0.45)] transition-transform hover:-translate-y-0.5 sm:w-32 dark:bg-gray-700"
            >
              {edition.coverImage && (
                <Image
                  src={edition.coverImage}
                  alt={`ila ${edition.number}`}
                  fill
                  sizes="128px"
                  className="object-cover"
                />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wide text-[#BD0E0D]">
                {t("current_label")} · <span className="normal-case">ila</span>{" "}
                {edition.number}
              </p>
              <h3 className="mt-1 font-oswald text-[24px] font-semibold leading-tight text-gray-900 sm:text-[30px] dark:text-gray-100">
                {editionTitle}
              </h3>
              {articles && articles.length > 0 && (
                <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-gray-600 dark:text-gray-300">
                  <span>
                    {t("current_articles", { count: articles.length })}
                  </span>
                  {exclusive.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[color:var(--dash-accent)] dark:text-[#89B881]">
                      <FaLock size={10} />
                      {t("current_exclusive", { count: exclusive.length })}
                    </span>
                  )}
                </p>
              )}
              <button
                type="button"
                onClick={() => onTab("latest-dossier")}
                className="mt-3 inline-flex items-center gap-2 bg-gradient-to-r from-[#557a4c] sm:mt-4 to-[#46663f] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:from-[#46663f] hover:to-[#2c4327]"
              >
                <FaBookOpen size={13} />
                {t("read_dossier")}
                <FaArrowRight size={11} />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex animate-pulse gap-5 p-5 pl-6">
            <div className="aspect-[3/4] w-24 bg-gray-200 sm:w-32 dark:bg-gray-700" />
            <div className="flex-1 space-y-3 py-2">
              <div className="h-3 w-40 bg-gray-200 dark:bg-gray-700" />
              <div className="h-7 w-2/3 bg-gray-200 dark:bg-gray-700" />
              <div className="h-3 w-1/3 bg-gray-100 dark:bg-gray-700/60" />
            </div>
          </div>
        )}
      </section>

      {/* accesos a cada función */}
      <section>
        <SectionTitle>{t("tiles_heading")}</SectionTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map(({ key, href, Icon, title, text, featured }) => {
            const body = (
              <>
                <span
                  className={`row-span-2 flex h-10 w-10 items-center justify-center ${
                    featured
                      ? "bg-[#89B881] text-[#1f3a1a]"
                      : "bg-[#89B881]/15 text-[#46663f] dark:text-[#89B881]"
                  }`}
                >
                  <Icon size={17} />
                </span>
                <span
                  className={`flex items-center gap-1.5 font-oswald text-[19px] sm:mt-3 font-semibold leading-tight ${
                    featured ? "text-white" : "text-gray-900 dark:text-gray-100"
                  }`}
                >
                  <span>{title}</span>
                  <FaArrowRight
                    size={11}
                    className="opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-70"
                  />
                </span>
                <span
                  className={`col-start-2 mt-0.5 text-[13px] leading-snug sm:mt-1 ${
                    featured
                      ? "text-white/80"
                      : "text-gray-500 dark:text-gray-400"
                  }`}
                >
                  {text}
                </span>
              </>
            );
            const cls = `group grid grid-cols-[2.5rem_1fr] items-start gap-x-3 border p-3.5 text-left sm:flex sm:flex-col sm:p-4 transition-all hover:-translate-y-0.5 hover:shadow-md ${
              featured
                ? "border-transparent"
                : "border-gray-200 bg-white hover:border-[#89B881] dark:border-gray-700 dark:bg-gray-800"
            }`;
            const style = featured
              ? {
                  background:
                    "linear-gradient(135deg, #46663f 0%, #2c4327 100%)",
                }
              : undefined;
            return href ? (
              <Link key={key} href={href} className={cls} style={style}>
                {body}
              </Link>
            ) : (
              <button
                key={key}
                type="button"
                onClick={() => onTab(key)}
                className={cls}
                style={style}
              >
                {body}
              </button>
            );
          })}
        </div>
      </section>

      {/* cómo sacarle provecho */}
      <section>
        <SectionTitle>{t("howto_heading")}</SectionTitle>
        <div className="grid grid-cols-1 gap-px border border-gray-200 bg-gray-200 sm:grid-cols-3 dark:border-gray-700 dark:bg-gray-700">
          {howto.map(({ Icon, title, text }) => (
            <div
              key={title}
              className="flex gap-3 bg-white p-4 dark:bg-gray-800"
            >
              <Icon
                size={18}
                className="mt-0.5 shrink-0 text-[#46663f] dark:text-[#89B881]"
              />
              <div>
                <p className="text-sm font-bold text-gray-900 dark:text-gray-100">
                  {title}
                </p>
                <p className="mt-0.5 text-[13px] leading-snug text-gray-600 dark:text-gray-400">
                  {text}
                </p>
              </div>
            </div>
          ))}
        </div>
        {tryArticle && (
          <Link
            href={`/${locale}${tryArticle}`}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#46663f] hover:underline dark:text-[#89B881]"
          >
            {t("howto_try")} <FaArrowRight size={11} />
          </Link>
        )}
      </section>
    </div>
  );
}

function SectionTitle({ children }) {
  return (
    <h3 className="mb-3 flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.12em] text-gray-500 dark:text-gray-400">
      <span className="h-[2px] w-5 bg-[#BD0E0D]" />
      {children}
    </h3>
  );
}
