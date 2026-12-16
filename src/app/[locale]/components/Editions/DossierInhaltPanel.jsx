"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import IlaLoader from "../IlaLoader/IlaLoader";
import DossierEditorial from "./DossierEditorial";

// "Editorial und Inhalt" abierto en la portada (escritorio), en el lugar del
// artículo principal y los compactos, dentro del lomo del dossier. Mismos datos
// y mismas piezas que la página del dossier (DossierEditorial; el índice
// lo hace tarjetas la portada con parseToc); sin las herramientas de admin, que siguen en esa página.
const cache = new Map(); // editionId → { edition, articles, matches }

async function loadInhalt(editionId) {
  const key = String(editionId);
  if (cache.has(key)) return cache.get(key);
  const res = await fetch(`/api/editions/${editionId}`);
  if (!res.ok) throw new Error(`editions ${res.status}`);
  const edition = await res.json();
  const [articles, matches] = await Promise.all([
    fetch(`/api/articles/edition/${edition.number}?withLocked=1`)
      .then((r) => r.json())
      .catch(() => []),
    fetch(`/api/toc-match?editionId=${edition.id}`)
      .then((r) => r.json())
      .catch(() => []),
  ]);
  const matchMap = {};
  if (Array.isArray(matches)) {
    matches.forEach((m) => {
      matchMap[m.tocTitle] = m.article;
    });
  }
  const payload = {
    edition,
    articles: Array.isArray(articles) ? articles : [],
    matches: matchMap,
  };
  cache.set(key, payload);
  return payload;
}

// Al pasar el mouse por "Editorial und Inhalt": así al hacer clic ya está.
export const prefetchInhalt = (editionId) => {
  if (editionId) loadInhalt(editionId).catch(() => {});
};

// `centerRef` va al editorial del centro: con él se mide cuántas tarjetas
// entran a los lados. `aside` = la columna de tarjetas de la derecha (la arma
// la portada con onLoaded(datos): el índice del Heft hecho tarjetas).
export default function DossierInhaltPanel({
  editionId,
  locale,
  onClose,
  centerRef,
  aside,
  onLoaded,
}) {
  const t = useTranslations("dossiers");
  const [data, setData] = useState(() => cache.get(String(editionId)) || null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    setData(cache.get(String(editionId)) || null);
    loadInhalt(editionId)
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [editionId]);

  // La portada arma las tarjetas con el índice y mide cuando el texto está
  useEffect(() => {
    if (data?.edition) onLoaded?.(data);
  }, [data, onLoaded]);

  const isES = locale === "es";
  const edition = data?.edition;
  const summary =
    isES && edition?.isTranslatedES ? edition.summaryES : edition?.summary;
  const subtitle =
    isES && edition?.isTranslatedES ? edition.subtitleES : edition?.subtitle;
  const fullPage = `/${locale}/editions/${editionId}`;

  return (
    <section
      aria-label={t("editorialButton")}
      className="flex flex-1 flex-col animate-[fadeIn_200ms_ease-out_both]"
    >
      <div className="mb-5 flex items-center justify-between gap-4 border-b border-gray-200 pb-3 dark:border-gray-700">
        <button
          type="button"
          onClick={onClose}
          className="group/back inline-flex min-h-10 items-center gap-2 text-[14px] font-bold text-gray-900 transition-colors hover:text-[#BD0E0D] dark:text-gray-100"
        >
          <span
            aria-hidden="true"
            className="text-[#BD0E0D] transition-transform group-hover/back:-translate-x-1"
          >
            ←
          </span>
          {t("inhaltBack")}
        </button>
        <Link
          href={fullPage}
          className="text-[13px] font-semibold text-gray-500 underline-offset-2 hover:text-[#BD0E0D] hover:underline dark:text-gray-400"
        >
          {t("inhaltFullPage")}
        </Link>
      </div>

      {failed ? (
        <p className="py-10 text-center text-gray-600 dark:text-gray-400">
          {t("dossierLoadError")}{" "}
          <Link href={fullPage} className="font-bold text-[#BD0E0D] underline">
            {t("inhaltFullPage")}
          </Link>
        </p>
      ) : !edition ? (
        <div className="flex min-h-[400px] flex-1 items-center justify-center">
          <IlaLoader />
        </div>
      ) : (
        <div className="grid items-start gap-6 grid-cols-[1.35fr_1fr] xl:gap-8">
          <div ref={centerRef} className="min-w-0">
            <h3 className="mb-3 text-[13px] font-bold uppercase tracking-wide text-[#BD0E0D]">
              {t("editorialHeading")}
            </h3>
            {subtitle && (
              <p className="mb-4 text-[17px] font-semibold leading-snug text-gray-800 dark:text-gray-200">
                {subtitle}
              </p>
            )}
            <DossierEditorial
              summary={summary}
              className="text-[17px] leading-relaxed text-gray-800 dark:text-gray-200"
            />
          </div>
          {aside}
        </div>
      )}
    </section>
  );
}
