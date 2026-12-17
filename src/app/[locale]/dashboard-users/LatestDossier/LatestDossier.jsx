"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { FaLock, FaArrowRight } from "react-icons/fa";
import DashSkeleton from "../DashSkeleton";

export default function LatestDossier({ locale }) {
  const [edition, setEdition] = useState(null);
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const t = useTranslations("user_dashboard.latest_dossier");
  const tDash = useTranslations("user_dashboard");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const editionRes = await fetch("/api/editions?current=true");
        const editionData = await editionRes.json();
        if (cancelled) return;
        if (!editionData?.number) {
          setLoading(false);
          return;
        }
        setEdition(editionData);

        const articlesRes = await fetch(
          `/api/articles/edition/${editionData.number}`,
        );
        const articlesData = await articlesRes.json();
        if (cancelled) return;
        setArticles(Array.isArray(articlesData) ? articlesData : []);
      } catch {
        // se muestra el estado vacío
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <DashSkeleton label={tDash("loading")} />;
  }

  if (!edition) {
    return (
      <div className="border border-dashed border-gray-300 px-6 py-12 text-center dark:border-gray-700">
        <p className="text-sm text-gray-500">{t("no_current")}</p>
      </div>
    );
  }

  const fmtDate = (d) =>
    new Date(d).toLocaleDateString(locale === "es" ? "es-ES" : "de-DE", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });

  const editionTitle =
    locale === "es" && edition.titleES ? edition.titleES : edition.title;

  return (
    <div>
      {/* Cabecera del dossier */}
      <div className="flex flex-col sm:flex-row gap-5 mb-8">
        <div className="relative w-28 sm:w-36 flex-shrink-0 aspect-[3/4] bg-gray-100 dark:bg-gray-700 overflow-hidden shadow-[0_8px_20px_-10px_rgba(0,0,0,0.45)]">
          {edition.coverImage ? (
            <Image
              src={edition.coverImage}
              alt={`ila ${edition.number}`}
              fill
              className="object-cover"
              sizes="144px"
            />
          ) : (
            <div
              className="w-full h-full flex items-center justify-center"
              style={{ background: "#BD0E0D" }}
            >
              <span
                className="text-white text-2xl font-black"
                style={{ fontFamily: "var(--font-futura), sans-serif" }}
              >
                ila
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col justify-center">
          <p className="text-xs font-bold uppercase tracking-wide text-[#BD0E0D]">
            {t("heading")} · <span className="normal-case">ila</span>{" "}
            {edition.number}
          </p>
          <h2 className="mt-1 font-oswald text-[30px] font-semibold leading-tight text-gray-900 dark:text-gray-100">
            {editionTitle}
          </h2>
          <Link
            href={`/${locale}/editions/${edition.id}`}
            className="mt-3 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[color:var(--dash-accent)] hover:underline dark:text-[#89B881]"
          >
            {t("view_toc")} <FaArrowRight size={11} />
          </Link>
        </div>
      </div>

      {/* Lista de artículos */}
      {articles.length === 0 ? (
        <p className="text-gray-500 text-sm">{t("empty")}</p>
      ) : (
        <div className="space-y-2">
          {articles.map((article) => {
            const title =
              locale === "es" && article.isTranslatedES && article.titleES
                ? article.titleES
                : article.title;
            const subtitle =
              locale === "es" && article.isTranslatedES && article.subtitleES
                ? article.subtitleES
                : article.subtitle;
            const isExclusive = article.isPublished === false;
            const authorNames = (article.authors || [])
              .map((a) => a.name)
              .filter(Boolean)
              .join(", ");
            const imageUrl = article.image?.url || null;
            const imageAlt =
              (locale === "es" && article.image?.altES) ||
              article.image?.alt ||
              title;

            return (
              <Link
                key={article.id}
                href={
                  article.legacyPath ? `/${locale}${article.legacyPath}` : "#"
                }
                className={`group relative block border bg-white p-3 transition-all duration-200 hover:shadow-md dark:bg-gray-800 ${
                  isExclusive
                    ? "border-[#89B881]/60 hover:border-[#89B881]"
                    : "border-gray-200 hover:border-gray-300 dark:border-gray-700 dark:hover:border-gray-600"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="relative w-20 sm:w-24 flex-shrink-0 aspect-[4/3] overflow-hidden bg-gray-100 dark:bg-gray-700">
                    {imageUrl ? (
                      <Image
                        src={imageUrl}
                        alt={imageAlt}
                        fill
                        className="object-cover"
                        sizes="96px"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center"
                        style={{ background: "#BD0E0D" }}
                      >
                        <span
                          className="text-white text-sm font-black"
                          style={{
                            fontFamily: "var(--font-futura), sans-serif",
                          }}
                        >
                          ila
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    {isExclusive && (
                      <p className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                        <span className="inline-flex items-center gap-1 bg-[#46663f] px-1.5 py-0.5 font-bold uppercase tracking-wide text-white">
                          <FaLock size={8} />
                          {t("exclusive_badge")}
                        </span>
                        {article.publicationDate && (
                          <span className="text-gray-500 dark:text-gray-400">
                            {t("public_from", {
                              date: fmtDate(article.publicationDate),
                            })}
                          </span>
                        )}
                      </p>
                    )}
                    <h3 className="text-[15px] font-bold leading-snug text-gray-900 group-hover:text-[color:var(--dash-accent)] dark:text-gray-100 dark:group-hover:text-[#89B881]">
                      {title}
                    </h3>
                    {subtitle && (
                      <p className="text-xs text-gray-600 dark:text-gray-400 italic leading-relaxed mt-1">
                        {subtitle}
                      </p>
                    )}
                    {authorNames && (
                      <p className="text-xs text-gray-700 dark:text-gray-300 font-medium mt-1">
                        {authorNames}
                      </p>
                    )}
                  </div>
                  <FaArrowRight
                    size={12}
                    className="mt-1 flex-shrink-0 text-[color:var(--dash-accent)] opacity-0 transition-opacity group-hover:opacity-100 dark:text-[#89B881]"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
