"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { FaDownload, FaSearch, FaTimes } from "react-icons/fa";
import DashSkeleton from "../DashSkeleton";
import { markStep } from "../../components/DigiAboOffer/firstSteps";
import StepTour from "../../components/DigiAboOffer/StepTour";

// recorrido del archivo (primeros pasos del DIGIabo): abrir un Heft en el
// lector de ila y, al volver, bajarlo como PDF
const TOUR = ["open", "download"];

const PdfReader = dynamic(
  () => import("../../components/PdfReader/PdfReader"),
  { ssr: false },
);

export default function PdfDossiers({ locale }) {
  const [editions, setEditions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activePdf, setActivePdf] = useState(null); // { url, title }
  const rootRef = useRef(null);
  const t = useTranslations("user_dashboard.pdf_dossiers");
  const tDash = useTranslations("user_dashboard");
  const [query, setQuery] = useState("");
  const [decade, setDecade] = useState(null);

  const yearOf = (e) => new Date(e.datePublished).getUTCFullYear();
  const titleOf = (e) =>
    locale === "es" && e.titleES ? e.titleES : e.title || "";

  // décadas presentes en el archivo, de la más nueva a la más vieja
  const decades = useMemo(() => {
    const set = new Set(
      editions.map((e) => Math.floor(yearOf(e) / 10) * 10).filter(Boolean),
    );
    return [...set].sort((a, b) => b - a);
  }, [editions]);

  const visible = useMemo(() => {
    const q = query
      .trim()
      .toLowerCase()
      .replace(/^#|^ila\s*/i, "");
    return editions.filter((e) => {
      if (decade && Math.floor(yearOf(e) / 10) * 10 !== decade) return false;
      if (!q) return true;
      return (
        String(e.number) === q ||
        String(e.number).startsWith(q) ||
        titleOf(e).toLowerCase().includes(q) ||
        (e.title || "").toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editions, query, decade, locale]);

  useEffect(() => {
    fetch("/api/user/pdf-abo/editions")
      .then((r) => r.json())
      .then((data) => setEditions(data.editions || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Visor a pantalla completa
  if (activePdf) {
    return (
      <PdfReader
        pdfUrl={activePdf.url}
        title={activePdf.title}
        onClose={() => setActivePdf(null)}
        guide
      />
    );
  }

  if (loading) {
    return <DashSkeleton label={tDash("loading")} />;
  }

  if (editions.length === 0) {
    return (
      <div className="border border-dashed border-gray-300 px-6 py-12 text-center dark:border-gray-700">
        <p className="text-sm text-gray-500">{t("empty")}</p>
      </div>
    );
  }

  return (
    <div ref={rootRef}>
      <StepTour
        rootRef={rootRef}
        attr="data-pdf-tour"
        layer="z-[60]"
        order={TOUR}
        seenKey="ila-pdf-tour-seen"
        titleKey="pdf_tour_title"
        textPrefix="pdf_tour_"
      />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 className="font-oswald text-[26px] font-semibold leading-tight text-gray-900 dark:text-gray-100">
            {t("heading")}
          </h2>
          <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
            {visible.length === editions.length
              ? editions.length === 1
                ? t("available_one", { count: 1 })
                : t("available_other", { count: editions.length })
              : t("showing", { count: visible.length, total: editions.length })}
          </p>
        </div>
        <label className="relative w-full sm:w-72">
          <span className="sr-only">{t("search_placeholder")}</span>
          <FaSearch
            size={12}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("search_placeholder")}
            className="w-full border border-gray-300 bg-white py-2 pl-8 pr-8 text-sm text-gray-900 outline-none focus:border-[color:var(--dash-accent)] focus:ring-1 focus:ring-[color:var(--dash-accent)] dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="✕"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700"
            >
              <FaTimes size={11} />
            </button>
          )}
        </label>
      </div>

      {decades.length > 1 && (
        <div className="mb-6 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[null, ...decades].map((d) => {
            const active = decade === d;
            return (
              <button
                key={d ?? "all"}
                type="button"
                onClick={() => setDecade(d)}
                aria-pressed={active}
                className={`shrink-0 border px-3 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                  active
                    ? "border-[color:var(--dash-accent)] bg-[color:var(--dash-accent)] text-white"
                    : "border-gray-300 bg-white text-gray-600 hover:border-[color:var(--dash-accent)] hover:text-[color:var(--dash-accent)] dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300"
                }`}
              >
                {d == null
                  ? t("all_decades")
                  : t("decade", { decade: d, short: String(d).slice(2) })}
              </button>
            );
          })}
        </div>
      )}

      {visible.length === 0 && (
        <p className="border border-dashed border-gray-300 px-6 py-10 text-center text-sm text-gray-500 dark:border-gray-700">
          {t("no_results")}
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
        {visible.map((edition, i) => (
          <EditionCard
            key={edition.id}
            edition={edition}
            guide={i === 0}
            locale={locale}
            onOpen={() => {
              markStep("pdf");
              setActivePdf({
                url: edition.pdf.pdfUrl,
                title: `ila ${edition.number} — ${locale === "es" && edition.titleES ? edition.titleES : edition.title}`,
              });
            }}
          />
        ))}
      </div>
    </div>
  );
}

function EditionCard({ edition, locale, onOpen, guide }) {
  const t = useTranslations("user_dashboard.pdf_dossiers");
  const title =
    locale === "es" && edition.titleES ? edition.titleES : edition.title;
  const year = new Date(edition.datePublished).getUTCFullYear();

  return (
    <div className="relative group hover:-translate-y-0.5 transition-transform duration-200">
      <button
        onClick={onOpen}
        data-pdf-tour={guide ? "open" : undefined}
        className="w-full flex flex-col overflow-hidden border border-gray-200 bg-white text-left shadow-sm transition-shadow duration-200 group-hover:border-[color:var(--dash-accent)] group-hover:shadow-md dark:border-gray-700 dark:bg-gray-800"
      >
        {/* Portada */}
        <div className="relative w-full aspect-[3/4] bg-gray-100 dark:bg-gray-700">
          {edition.coverImage ? (
            <Image
              src={edition.coverImage}
              alt={`ila ${edition.number}`}
              fill
              className="object-cover"
              sizes="(max-width: 640px) 50vw, 20vw"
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
          {/* Overlay al hover */}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all duration-200 flex items-center justify-center">
            <span className="bg-[color:var(--dash-accent)] px-3 py-1.5 text-sm font-bold text-white opacity-0 transition-opacity group-hover:opacity-100">
              {t("open")}
            </span>
          </div>
        </div>

        {/* Info */}
        <div className="p-3">
          <p className="text-[11px] font-bold tabular-nums text-[#BD0E0D]">
            ila {edition.number}{" "}
            <span className="font-normal text-gray-400">· {year}</span>
          </p>
          <p className="mt-0.5 line-clamp-2 text-[13px] font-semibold leading-tight text-gray-800 dark:text-gray-100">
            {title}
          </p>
        </div>
      </button>

      {/* Descarga: hermano del botón (un <a> no puede ir dentro de un <button>) */}
      <a
        href={edition.pdf.pdfUrl}
        download={`ila-${edition.number}.pdf`}
        onClick={() => markStep("pdf")}
        data-pdf-tour={guide ? "download" : undefined}
        title={t("download")}
        aria-label={t("download")}
        className="absolute top-2 right-2 z-10 flex h-8 w-8 items-center justify-center bg-white/95 text-gray-700 shadow transition-colors hover:bg-[color:var(--dash-accent)] hover:text-white"
      >
        <FaDownload className="text-sm" />
      </a>
    </div>
  );
}
