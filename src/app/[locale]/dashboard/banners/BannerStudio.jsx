"use client";

// Piezas del "taller de banners" (Fase 1, 2026-12): para que el equipo arme banners sin
// tener que entender position / inFeed / carrusel.
// - PlacementPicker: "¿Dónde aparece?" Startseite / In Artikeln / Beides (+ modo de la home)
// - BannerOverview: qué se ve AHORA en cada lugar, avisando si un banner no se ve
// - StatusBadge: Entwurf / Geplant / Läuft / Abgelaufen
// - ContextPreviewModal: el banner dentro de un artículo y en la grilla de la búsqueda
// Textos en el namespace `bannerStudio` (de/es). El resto del editor sigue en español
// hardcodeado hasta la Fase 2.

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import BannerSlide from "../../components/Banners/SlideBanner/BannerSlide";
import {
  PLACEMENTS,
  placementOf,
  bannerStatus,
  bannerLabel,
  sortLikeApi,
} from "../../components/Banners/SlideBanner/blocks";

// ── Dibujitos de cada lugar (esquema de página, no capturas) ──
function PlacementSketch({ placement }) {
  const home = placement !== "articles";
  const articles = placement !== "home";
  const on = "#BD0E0D";
  const off = "#d1d5db";
  return (
    <svg viewBox="0 0 120 64" className="w-full h-auto" aria-hidden="true">
      {/* Startseite: portada + columna */}
      <rect x="2" y="2" width="56" height="60" fill="#fff" stroke="#e5e7eb" />
      <rect x="6" y="6" width="18" height="24" fill={off} />
      <rect x="6" y="33" width="18" height="16" fill={home ? on : "#f3f4f6"} stroke={home ? on : off} strokeDasharray={home ? "" : "2 2"} />
      {[8, 16, 24, 32, 40].map((y) => (
        <rect key={y} x="28" y={y} width="26" height="4" fill={off} />
      ))}
      {/* Artikel: texto + recuadro en el medio */}
      <rect x="62" y="2" width="56" height="60" fill="#fff" stroke="#e5e7eb" />
      {[7, 13, 19].map((y) => (
        <rect key={y} x="67" y={y} width="46" height="3" fill={off} />
      ))}
      <rect x="67" y="25" width="46" height="14" fill={articles ? on : "#f3f4f6"} stroke={articles ? on : off} strokeDasharray={articles ? "" : "2 2"} />
      {[45, 51, 57].map((y) => (
        <rect key={y} x="67" y={y} width="46" height="3" fill={off} />
      ))}
    </svg>
  );
}

export function PlacementPicker({ placement, homeMode, onPlacement, onHomeMode }) {
  const t = useTranslations("bannerStudio");
  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold">{t("whereTitle")}</p>
        <p className="text-xs text-gray-500">{t("whereHelp")}</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {PLACEMENTS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPlacement(p)}
            className={`flex flex-col gap-1 rounded border-2 p-2 text-left transition-colors ${
              placement === p
                ? "border-[#BD0E0D] bg-red-50 dark:bg-red-900/20"
                : "border-gray-200 dark:border-gray-700 hover:border-gray-400"
            }`}
          >
            <PlacementSketch placement={p} />
            <span className="text-xs font-semibold leading-tight">{t(`place_${p}`)}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-gray-600 dark:text-gray-400">{t(`place_${placement}_help`)}</p>

      {placement !== "articles" && (
        <div>
          <p className="text-xs font-semibold mb-1">{t("homeModeTitle")}</p>
          <div className="flex flex-wrap gap-2">
            {["edition-sidebar-stacked", "edition-sidebar"].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onHomeMode(m)}
                className={`px-2.5 py-1 text-xs rounded border ${
                  homeMode === m
                    ? "bg-gray-900 text-white border-gray-900 dark:bg-white dark:text-gray-900"
                    : "border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
                }`}
              >
                {t(m === "edition-sidebar" ? "homeModeCarousel" : "homeModeStacked")}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const STATUS_CLS = {
  live: "bg-green-100 text-green-800",
  scheduled: "bg-blue-100 text-blue-800",
  draft: "bg-gray-200 text-gray-700",
  expired: "bg-gray-100 text-gray-500 line-through",
};

export function StatusBadge({ banner }) {
  const t = useTranslations("bannerStudio");
  const s = bannerStatus(banner);
  return <span className={`px-2 py-1 rounded text-xs font-semibold ${STATUS_CLS[s]}`}>{t(`status_${s}`)}</span>;
}

export function PlacementBadge({ banner }) {
  const t = useTranslations("bannerStudio");
  if (banner.type !== "custom") return <span className="px-2 py-1 rounded bg-gray-100 dark:bg-gray-700 text-xs">{t("place_cta")}</span>;
  const p = placementOf(banner);
  const carousel = p !== "articles" && banner.position === "edition-sidebar";
  return (
    <span className="px-2 py-1 rounded bg-gray-100 dark:bg-gray-700 text-xs">
      📍 {t(`place_${p}`)}
      {carousel ? ` · ${t("homeModeCarouselShort")}` : ""}
    </span>
  );
}

// ── ¿Qué se ve ahora mismo? ──
export function BannerOverview({ banners, onEdit }) {
  const t = useTranslations("bannerStudio");
  const live = sortLikeApi(banners.filter((b) => bannerStatus(b) === "live"));
  const custom = live.filter((b) => b.type === "custom");
  const homeStacked = custom.filter((b) => placementOf(b) !== "articles" && b.position === "edition-sidebar-stacked");
  const homeCarousel = custom.filter((b) => placementOf(b) !== "articles" && b.position === "edition-sidebar");
  const inArticles = custom.filter((b) => placementOf(b) !== "home");
  const campaign = live.filter((b) => b.type !== "custom" && b.position === "top");
  const count = (s) => banners.filter((b) => bannerStatus(b) === s).length;

  const Item = ({ b, note, muted }) => (
    <li>
      <button
        type="button"
        onClick={() => onEdit(b)}
        className={`text-left text-sm hover:underline ${muted ? "text-gray-400" : "text-gray-900 dark:text-gray-100"}`}
      >
        {bannerLabel(b) || t("untitled")}
      </button>
      {note && <p className="text-xs text-amber-700 dark:text-amber-400">{note}</p>}
    </li>
  );

  const Empty = () => <p className="text-sm text-gray-400">{t("nothing")}</p>;

  return (
    <section className="mb-6 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">
      <h2 className="font-bold mb-3">{t("overviewTitle")}</h2>
      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">🏠 {t("place_home")}</p>
          {homeStacked.length + homeCarousel.length === 0 ? (
            <Empty />
          ) : (
            <ul className="space-y-1">
              {homeStacked.map((b) => (
                <Item key={b.id} b={b} />
              ))}
              {homeCarousel.map((b) => (
                <Item key={b.id} b={b} note={homeCarousel.length > 1 ? t("inCarousel") : null} />
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">📰 {t("place_articles")}</p>
          {inArticles.length === 0 ? (
            <Empty />
          ) : (
            <ul className="space-y-1">
              {inArticles.map((b, i) => (
                <Item key={b.id} b={b} muted={i > 0} note={i > 0 ? t("hiddenInArticles") : null} />
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">🎯 {t("place_cta")}</p>
          {campaign.length === 0 ? (
            <Empty />
          ) : (
            <ul className="space-y-1">
              {campaign.map((b, i) => (
                <Item key={b.id} b={b} muted={i > 0} note={i > 0 ? t("hiddenCampaign") : null} />
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-gray-500">
        {t("counts", { scheduled: count("scheduled"), draft: count("draft"), expired: count("expired") })}
      </p>
    </section>
  );
}

// ── Vista previa en contexto ──
function Lines({ n }) {
  return (
    <div className="space-y-2" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="h-2.5 rounded bg-gray-200 dark:bg-gray-700" style={{ width: i === n - 1 ? "60%" : "100%" }} />
      ))}
    </div>
  );
}

export function ContextPreviewModal({ banner, stats, placement, onClose }) {
  const t = useTranslations("bannerStudio");
  const tf = useTranslations("inFeedBanner");
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/60 flex items-start justify-center overflow-y-auto p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white dark:bg-gray-900 w-full max-w-4xl my-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-gray-700">
          <h3 className="font-bold">{t("previewTitle")}</h3>
          <button type="button" onClick={onClose} className="px-2 text-gray-500 hover:text-gray-900" aria-label="✕">
            ✕
          </button>
        </div>
        <div className="p-6 space-y-10">
          {placement !== "home" && (
            <>
              <section>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-3">{t("previewArticle")}</p>
                <div className="max-w-3xl mx-auto">
                  <div className="h-6 w-2/3 rounded bg-gray-300 dark:bg-gray-600 mb-4" />
                  <Lines n={5} />
                  <div className="my-10">
                    <BannerSlide banner={banner} stats={stats} locale="de" badge={tf("label")} wide />
                  </div>
                  <Lines n={4} />
                </div>
              </section>
              <section>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-3">{t("previewSearch")}</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 items-stretch">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="border border-gray-200 dark:border-gray-700">
                      <div className="aspect-[16/10] bg-gray-200 dark:bg-gray-700" />
                      <div className="p-3">
                        <Lines n={3} />
                      </div>
                    </div>
                  ))}
                  <div className="flex flex-col">
                    <BannerSlide banner={banner} stats={stats} locale="de" badge={tf("label")} fill />
                  </div>
                </div>
              </section>
            </>
          )}
          {placement !== "articles" && (
            <section>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-3">{t("previewHome")}</p>
              <div className="flex gap-6 items-start">
                <div className="w-[380px] shrink-0">
                  <div className="aspect-[3/4] bg-gray-200 dark:bg-gray-700 mb-4" />
                  <BannerSlide banner={banner} stats={stats} locale="de" />
                </div>
                <div className="flex-1 grid grid-cols-2 gap-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="border border-gray-200 dark:border-gray-700 p-3">
                      <Lines n={4} />
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
