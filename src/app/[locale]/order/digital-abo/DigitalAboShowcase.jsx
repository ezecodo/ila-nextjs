"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { loadEditions } from "../../components/Editions/dossierData";
import useAboListenOn from "../../components/DigiAboOffer/useAboListenOn";
import GlobilaDemo from "../../components/GlobilaDemo/GlobilaDemo";

const GLOBILA_MAP_SRC = "/digital-abo/globila-map.png";

const SLIDE_MS = 6000;
// GLOBila es la estrella: su diapositiva dura lo que tardan unos 3 países
const GLOBE_SLIDE_MS = 16000;
// las escenas animadas necesitan su tiempo para terminar de contarse
const SLIDE_MS_BY_KEY = {
  1: 7000,
  3: 8500,
  2: 9500,
  4: GLOBE_SLIDE_MS,
  6: 9000,
  Listen: 12000,
};

/* ── Mockups CSS por feature (no screenshots: UI simulada on-brand) ── */

// Favoritos, como funciona de verdad: el botón "Artikel merken" del artículo
// pasa a "Gemerkt" y el artículo aparece arriba de tus Lieblingsartikel. Se
// muestra solo (un cursor lo toca) y también se puede tocar a mano.
function MockFavorites() {
  const t = useTranslations("digitalAbo");
  const tFav = useTranslations("favorites");
  const tUser = useTranslations("user_dashboard");
  // 0 quieto · 1 el cursor va al botón · 2 guardado · 3 ya en la lista
  const [phase, setPhase] = useState(0);
  const [manual, setManual] = useState(false);
  const saved = phase >= 2;

  useEffect(() => {
    if (manual) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase(3);
      return;
    }
    const timers = [
      setTimeout(() => setPhase(1), 700),
      setTimeout(() => setPhase(2), 1900),
      setTimeout(() => setPhase(3), 2600),
    ];
    return () => timers.forEach(clearTimeout);
  }, [manual]);

  const toggle = () => {
    setManual(true);
    setPhase((p) => (p >= 2 ? 0 : 3));
  };

  const rows = [t("mockArticle2"), t("mockArticle3"), t("mockArticle4")];
  const Bookmark = ({ filled, className = "" }) => (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M6 3.5h12a1 1 0 0 1 1 1V21l-7-4-7 4V4.5a1 1 0 0 1 1-1z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );

  return (
    <div className="relative w-full max-w-md space-y-3">
      <style>{`
        @keyframes favRowIn {
          from { opacity: 0; transform: translateY(-10px); max-height: 0; }
          to { opacity: 1; transform: none; max-height: 60px; }
        }
        @keyframes favPop {
          0% { transform: scale(1); }
          40% { transform: scale(1.12); }
          100% { transform: scale(1); }
        }
        @keyframes favPlus {
          from { opacity: 1; transform: translateY(0); }
          to { opacity: 0; transform: translateY(-26px); }
        }
      `}</style>

      {/* El artículo, con su botón real */}
      <div className="bg-white border border-gray-200 shadow-lg p-5 dark:bg-gray-900 dark:border-gray-700">
        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#BD0E0D]">
          ila 499 · Reportage
        </span>
        <h4 className="mt-1 font-oswald text-[20px] font-semibold leading-snug text-gray-900 dark:text-white">
          {t("mockEarlyTitle")}
        </h4>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="h-2 w-24 bg-gray-200 dark:bg-gray-700" />
            <div className="h-2 w-16 bg-gray-200 dark:bg-gray-700" />
          </div>
          <div className="relative">
            <button
              type="button"
              onClick={toggle}
              aria-pressed={saved}
              className="flex min-h-10 items-center gap-2 border border-gray-300 px-4 text-sm font-bold text-[#BD0E0D] transition-colors hover:border-[#BD0E0D] dark:border-gray-600"
              style={saved ? { animation: "favPop 0.35s ease-out" } : undefined}
            >
              <Bookmark filled={saved} className="h-4 w-4" />
              {tFav(saved ? "saved" : "add")}
            </button>
            {phase === 2 && !manual && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-2 right-3 text-sm font-bold text-[#BD0E0D]"
                style={{ animation: "favPlus 0.7s ease-out forwards" }}
              >
                +1
              </span>
            )}
            {/* cursor que lo toca */}
            {!manual && (
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="pointer-events-none absolute h-6 w-6 drop-shadow transition-all duration-1000 ease-out"
                style={{
                  left: phase >= 1 ? "55%" : "130%",
                  top: phase >= 1 ? "55%" : "190%",
                  opacity: phase === 0 || phase >= 3 ? 0 : 1,
                  transform: phase === 2 ? "scale(0.85)" : "none",
                }}
              >
                <path
                  d="M4 2l15 9.5-6.6 1.4 3.8 7.3-2.7 1.4-3.8-7.3L5 19z"
                  fill="#fff"
                  stroke="#111"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </div>
        </div>
      </div>

      {/* Lieblingsartikel */}
      <div className="bg-white border border-gray-200 shadow-lg dark:bg-gray-900 dark:border-gray-700">
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-2.5 dark:border-gray-700">
          <span className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
            <Bookmark filled className="h-4 w-4 text-[#BD0E0D]" />
            {tUser("favorites_heading")}
          </span>
          <span
            key={phase >= 3 ? "4" : "3"}
            className="min-w-[22px] bg-[#BD0E0D] px-1.5 py-0.5 text-center text-[11px] font-bold tabular-nums text-white"
            style={phase >= 3 ? { animation: "favPop 0.35s ease-out" } : undefined}
          >
            {phase >= 3 ? 4 : 3}
          </span>
        </div>
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {phase >= 3 && (
            <li
              className="flex items-center gap-2.5 overflow-hidden bg-[#BD0E0D]/[0.06] px-4 py-2.5"
              style={{ animation: "favRowIn 0.5s cubic-bezier(0.16,1,0.3,1) both" }}
            >
              <Bookmark filled className="h-3.5 w-3.5 shrink-0 text-[#BD0E0D]" />
              <span className="truncate text-[13px] font-semibold text-gray-900 dark:text-white">
                {t("mockEarlyTitle")}
              </span>
            </li>
          )}
          {rows.map((r) => (
            <li key={r} className="flex items-center gap-2.5 px-4 py-2.5">
              <Bookmark filled className="h-3.5 w-3.5 shrink-0 text-[#BD0E0D]/60" />
              <span className="truncate text-[13px] text-gray-700 dark:text-gray-300">
                {r}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* Portada de revista — usa una portada real si la hay, si no un fallback. */
function Cover({ src, label, className = "" }) {
  return (
    <div
      className={`relative aspect-[3/4] bg-[#7a0908] overflow-hidden shadow-md ${className}`}
    >
      {src ? (
        <Image
          src={src}
          alt=""
          fill
          sizes="240px"
          className="object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex flex-col p-2">
          <span
            className="text-white text-base font-bold leading-none"
            style={{ fontFamily: "var(--font-futura), sans-serif" }}
          >
            ila
          </span>
          <div className="mt-auto space-y-1">
            <div className="h-1 w-full bg-white/80" />
            <div className="h-1 w-2/3 bg-white/50" />
          </div>
        </div>
      )}
      {label && (
        <span className="absolute bottom-0 inset-x-0 bg-black/55 text-white text-[10px] sm:text-[11px] font-semibold px-2 py-1.5 leading-tight line-clamp-2">
          {label}
        </span>
      )}
    </div>
  );
}

// Paquete PDF, como funciona de verdad en "Lieblingsartikel": se tocan los
// artículos en el orden en que van al PDF (cada uno toma su número), aparece
// la barra "3 Artikel ausgewählt · PDF herunterladen" y sale el PDF con su
// portada "Meine Artikel" y el índice. Se muestra solo y también se puede
// hacer a mano (tocar artículos y descargar).
const PACK_PICKS = [1, 0, 3]; // el orden del recorrido automático
const PACK_ISSUES = [499, 498, 497, 495]; // Heft de cada artículo de muestra
function MockPdfPackage() {
  const t = useTranslations("digitalAbo");
  const tb = useTranslations("user_dashboard.pdf_bundle");
  const tUser = useTranslations("user_dashboard");
  const titles = [
    t("mockArticle1"),
    t("mockArticle2"),
    t("mockArticle3"),
    t("mockArticle4"),
  ];
  const [order, setOrder] = useState([]); // índices elegidos, en orden
  const [stage, setStage] = useState("pick"); // pick | pdf
  const [manual, setManual] = useState(false);
  const [cursor, setCursor] = useState(null); // { x, y, press }
  const [typed, setTyped] = useState(0);
  const boxRef = useRef(null);
  const rowRefs = useRef([]);
  const dlRef = useRef(null);
  const packName = t("mockPackName");
  // la fecha de hoy, como la pone el PDF real en la portada
  const locale = useLocale();
  const today = new Date().toLocaleDateString(
    locale === "es" ? "es-ES" : "de-DE",
    { day: "2-digit", month: "long", year: "numeric" },
  );

  const pointAt = (el, press = false) => {
    const box = boxRef.current;
    if (!box || !el) return;
    const b = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setCursor({
      x: r.left - b.left + r.width * 0.72,
      y: r.top - b.top + r.height * 0.55,
      press,
    });
  };

  // recorrido automático
  useEffect(() => {
    if (manual) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOrder(PACK_PICKS);
      setStage("pdf");
      setTyped(999);
      return;
    }
    const steps = [];
    let at = 500;
    PACK_PICKS.forEach((idx, n) => {
      steps.push([at, () => pointAt(rowRefs.current[idx])]);
      steps.push([at + 450, () => {
        pointAt(rowRefs.current[idx], true);
        setOrder(PACK_PICKS.slice(0, n + 1));
      }]);
      at += 700;
    });
    steps.push([at + 300, () => pointAt(dlRef.current)]);
    steps.push([at + 800, () => pointAt(dlRef.current, true)]);
    steps.push([at + 1150, () => {
      setCursor(null);
      setStage("pdf");
    }]);
    const timers = steps.map(([ms, fn]) => setTimeout(fn, ms));
    return () => timers.forEach(clearTimeout);
  }, [manual]);

  // el nombre del paquete se escribe solo, letra por letra
  useEffect(() => {
    if (stage !== "pdf" || typed >= packName.length) return;
    const id = setTimeout(() => setTyped((n) => n + 1), 45);
    return () => clearTimeout(id);
  }, [stage, typed, packName.length]);

  const takeOver = () => {
    if (!manual) {
      setManual(true);
      setCursor(null);
    }
  };
  const toggleRow = (idx) => {
    takeOver();
    setStage("pick");
    setOrder((o) => (o.includes(idx) ? o.filter((x) => x !== idx) : [...o, idx]));
  };
  const download = () => {
    takeOver();
    setTyped(0);
    setStage("pdf");
  };

  const count = order.length;

  return (
    <div ref={boxRef} className="relative w-full max-w-md">
      <style>{`
        @keyframes packBadge { from { transform: scale(0); } 70% { transform: scale(1.25); } to { transform: scale(1); } }
        @keyframes packBar { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
        @keyframes packPage { from { opacity: 0; transform: translateY(18px) rotate(var(--r)) scale(0.96); } to { opacity: 1; transform: rotate(var(--r)); } }
        @keyframes packFile { from { opacity: 0; transform: translateY(8px) scale(0.9); } to { opacity: 1; transform: none; } }
        @keyframes packCaret { 50% { opacity: 0; } }
      `}</style>

      {stage === "pick" ? (
        <div className="bg-white border border-gray-200 shadow-lg dark:bg-gray-900 dark:border-gray-700">
          <div className="flex items-center justify-between gap-2 border-b border-gray-200 px-4 py-2.5 dark:border-gray-700">
            <span className="text-sm font-bold text-gray-900 dark:text-white">
              {tUser("favorites_heading")}
            </span>
            <span className="border border-[#BD0E0D] px-2 py-0.5 text-[11px] font-bold text-[#BD0E0D]">
              {tb("create_button")}
            </span>
          </div>
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {titles.map((title, idx) => {
              const pos = order.indexOf(idx);
              const on = pos >= 0;
              return (
                <li key={idx}>
                  <button
                    type="button"
                    ref={(el) => (rowRefs.current[idx] = el)}
                    onClick={() => toggleRow(idx)}
                    aria-pressed={on}
                    className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                      on ? "bg-[#BD0E0D]/[0.06]" : "hover:bg-gray-50 dark:hover:bg-gray-800"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center text-[12px] font-bold tabular-nums ${
                        on
                          ? "bg-[#BD0E0D] text-white shadow-sm"
                          : "border-2 border-gray-300 dark:border-gray-600"
                      }`}
                      style={on ? { animation: "packBadge 0.35s ease-out" } : undefined}
                    >
                      {on ? pos + 1 : ""}
                    </span>
                    <span
                      className={`truncate text-[13px] ${
                        on ? "font-semibold text-gray-900 dark:text-white" : "text-gray-700 dark:text-gray-300"
                      }`}
                    >
                      {title}
                    </span>
                    <span className="ml-auto shrink-0 text-[11px] tabular-nums text-gray-400">
                      ila {PACK_ISSUES[idx]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {/* la barra oscura de la web, con el botón de descarga */}
          <div className="h-[58px] px-3 pb-3">
            {count > 0 && (
              <div
                className="flex items-center justify-between gap-3 bg-gray-900 px-4 py-2 text-white shadow-xl"
                style={{ animation: "packBar 0.35s ease-out both" }}
              >
                <span className="text-[12px] font-medium">
                  {tb(count === 1 ? "selected_one" : "selected_other", { count })}
                </span>
                <button
                  type="button"
                  ref={dlRef}
                  onClick={download}
                  className="flex items-center gap-1.5 bg-[#BD0E0D] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-[#a50c0b]"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                    <path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {tb("download")}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        // el PDF que sale: índice detrás, portada adelante
        <button
          type="button"
          onClick={() => {
            takeOver();
            setStage("pick");
          }}
          className="relative mx-auto block h-[306px] w-full max-w-[370px] text-left sm:h-[350px]"
          aria-label={tb("create_button")}
        >
          {/* atrás: la primera página de artículo, como el PDF real
              (línea "ila N · fecha", título, texto) */}
          <span
            className="absolute right-0 top-3 block h-[222px] w-[165px] bg-white px-3.5 py-4 shadow-xl sm:h-[262px] sm:w-[200px] sm:px-5 sm:py-5"
            style={{ "--r": "5deg", animation: "packPage 0.5s 0.25s cubic-bezier(0.16,1,0.3,1) both" }}
          >
            {order[0] != null && (
              <>
                <span className="block text-[8.5px] font-semibold text-gray-500">
                  ila {PACK_ISSUES[order[0]]} · {today}
                </span>
                <span className="mt-1 block font-oswald text-[14px] font-semibold leading-tight text-gray-900 sm:text-[16px]">
                  {titles[order[0]]}
                </span>
              </>
            )}
            <span className="mt-3 block space-y-1.5">
              {[100, 94, 100, 88, 100, 96, 70, 100, 92].map((w, k) => (
                <span key={k} className="block h-[4px] bg-gray-200" style={{ width: `${w}%` }} />
              ))}
            </span>
          </span>
          {/* adelante: la portada del PDF real — filete rojo, "ila", el
              nombre del paquete, la fecha y el índice */}
          <span
            className="absolute left-0 top-0 flex h-[256px] w-[170px] flex-col bg-white px-3.5 py-4 shadow-2xl sm:h-[300px] sm:w-[200px] sm:px-5 sm:py-5"
            style={{ "--r": "-4deg", animation: "packPage 0.5s cubic-bezier(0.16,1,0.3,1) both" }}
          >
            <span className="block h-5 w-[3px] bg-[#BD0E0D]" />
            <span className="mt-1.5 block text-[30px] font-bold leading-none tracking-tight text-[#BD0E0D] sm:text-[34px]">
              ila
            </span>
            <span className="mt-1.5 block min-h-[38px] text-[13px] font-bold leading-tight text-gray-900 sm:text-[15px]">
              {packName.slice(0, typed)}
              {typed < packName.length && (
                <span
                  className="ml-px inline-block h-[13px] w-[2px] translate-y-[2px] bg-[#BD0E0D]"
                  style={{ animation: "packCaret 0.8s steps(1) infinite" }}
                />
              )}
            </span>
            <span className="block text-[8.5px] text-gray-500">{today}</span>
            <span className="mt-2.5 block border-b border-gray-300 pb-1 text-[7.5px] font-bold tracking-[0.15em] text-gray-500">
              {tb("toc_label")}
            </span>
            {order.map((idx, n) => (
              <span key={idx} className="mt-1.5 flex items-start gap-1.5">
                <span className="w-3 shrink-0 text-[9px] font-bold tabular-nums text-[#BD0E0D]">{n + 1}</span>
                <span className="min-w-0">
                  <span className="line-clamp-1 text-[9.5px] font-semibold leading-snug text-gray-800">
                    {titles[idx]}
                  </span>
                  <span className="block text-[8px] text-gray-500">ila {PACK_ISSUES[idx]}</span>
                </span>
              </span>
            ))}
            <span className="mt-auto block pt-2 text-[6.5px] leading-tight text-gray-400">
              {tb("footer")}
            </span>
          </span>
          {/* el archivo descargado */}
          {typed >= packName.length && (
            <span
              className="absolute bottom-0 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap bg-[#BD0E0D] px-3.5 py-2 text-[12px] font-bold text-white shadow-lg"
              style={{ animation: "packFile 0.4s ease-out both" }}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                <path d="M7 3h7l5 5v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1zm6 1.5V8h3.5L13 4.5z" />
              </svg>
              {t("mockPdfName")}
              <span aria-hidden="true">↓</span>
            </span>
          )}
        </button>
      )}

      {/* cursor del recorrido automático */}
      {cursor && (
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 h-6 w-6 drop-shadow transition-transform duration-500 ease-out"
          style={{ transform: `translate(${cursor.x}px, ${cursor.y}px) scale(${cursor.press ? 0.85 : 1})` }}
        >
          <path
            d="M4 2l15 9.5-6.6 1.4 3.8 7.3-2.7 1.4-3.8-7.3L5 19z"
            fill="#fff"
            stroke="#111"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
}

// Acceso anticipado, como funciona: los Beiträge del Heft actual salen al
// público de a poco (cada uno con su fecha); con el DIGIabo se leen ya. El
// interruptor pasa de "Ohne Abo" a "Mit DIGIabo", los candados se abren uno
// por uno y se abre el artículo con el aviso rojo real de la página
// ("Exklusiver Vorabzugriff für Digitalabo – öffentlich erscheint … am …").
const EARLY_ROWS = [
  { title: "mockArticle3", days: -6 }, // ya público
  { title: "mockEarlyTitle", days: 9 },
  { title: "mockArticle2", days: 16 },
];
function MockEarlyAccess({ issue }) {
  const t = useTranslations("digitalAbo");
  const tArt = useTranslations("article");
  const locale = useLocale();
  // 0 sin abo · 1 con DIGIabo · 2-3 candados abriéndose · 4 artículo abierto
  const [phase, setPhase] = useState(0);
  const [manual, setManual] = useState(false);

  useEffect(() => {
    if (manual) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase(3);
      return;
    }
    const timers = [
      setTimeout(() => setPhase(1), 1400),
      setTimeout(() => setPhase(2), 1900),
      setTimeout(() => setPhase(3), 2400),
      setTimeout(() => setPhase(4), 3600),
    ];
    return () => timers.forEach(clearTimeout);
  }, [manual]);

  const fmt = (days) =>
    new Date(Date.now() + days * 864e5).toLocaleDateString(
      locale === "es" ? "es-ES" : "de-DE",
      { day: "numeric", month: "long", year: "numeric" },
    );
  const withAbo = phase >= 1;
  const open = (k) => (k === 0 ? true : withAbo && phase >= k + 1);
  const hand = (fn) => (e) => {
    e.stopPropagation();
    setManual(true);
    fn();
  };

  const Lock = ({ opened }) => (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="1" fill="currentColor" stroke="none" />
      <path
        d={opened ? "M8 11V7a4 4 0 0 1 7.7-1.5" : "M8 11V7a4 4 0 0 1 8 0v4"}
        className="transition-all duration-300"
      />
    </svg>
  );

  return (
    <div className="relative w-full max-w-md">
      <style>{`
        @keyframes earlyPop { 0% { transform: scale(1); } 45% { transform: scale(1.35); } 100% { transform: scale(1); } }
        @keyframes earlyPage { from { opacity: 0; transform: translateY(18px) scale(.97); } to { opacity: 1; transform: none; } }
      `}</style>

      {/* el Heft actual: sus Beiträge y cuándo salen al público */}
      <div className="bg-white shadow-2xl ring-1 ring-black/5">
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-3">
          <span className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#BD0E0D]">
              {issue ? `ila ${issue} · ` : ""}
              {t("mockEarlyIssue")}
            </span>
          </span>
          {/* Ohne Abo / Mit DIGIabo */}
          <button
            type="button"
            onClick={hand(() => setPhase((p) => (p >= 1 ? 0 : 3)))}
            className="relative flex shrink-0 bg-gray-100 p-0.5 text-[10px] font-bold"
          >
            <span
              aria-hidden="true"
              className={`absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] shadow transition-all duration-300 ${
                withAbo ? "translate-x-full bg-[#557a4c]" : "bg-white"
              }`}
            />
            <span className={`relative px-2 py-1 transition-colors ${withAbo ? "text-gray-500" : "text-gray-900"}`}>
              {t("mockEarlyWithout")}
            </span>
            <span className={`relative px-2 py-1 transition-colors ${withAbo ? "text-white" : "text-gray-500"}`}>
              {t("mockEarlyWith")}
            </span>
          </button>
        </div>
        <ul>
          {EARLY_ROWS.map((r, k) => {
            const isOpen = open(k);
            const early = k > 0;
            return (
              <li key={k} className="border-b border-gray-100 last:border-0">
                <button
                  type="button"
                  disabled={!isOpen}
                  onClick={hand(() => setPhase(k === 1 ? 4 : phase))}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                    phase === 4 && k === 1 ? "bg-[#89B881]/15" : ""
                  }`}
                >
                  <span
                    key={`${k}-${isOpen}`}
                    className={`flex h-7 w-7 shrink-0 items-center justify-center transition-colors duration-300 ${
                      !early
                        ? "bg-gray-100 text-gray-400"
                        : isOpen
                          ? "bg-[#557a4c] text-white"
                          : "bg-gray-200 text-gray-500"
                    }`}
                    style={early && isOpen ? { animation: "earlyPop .45s ease-out" } : undefined}
                  >
                    {early ? <Lock opened={isOpen} /> : <span className="text-[13px]">✓</span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[13px] font-semibold ${isOpen ? "text-gray-900" : "text-gray-400"}`}>
                      {t(r.title)}
                    </span>
                    <span className="mt-0.5 block text-[10.5px] text-gray-500">
                      {early
                        ? t("mockEarlyPublic", { date: fmt(r.days) })
                        : t("mockEarlyOnline", { date: fmt(r.days) })}
                    </span>
                  </span>
                  {early && isOpen && (
                    <span className="shrink-0 bg-[#557a4c] px-2 py-1 text-[10px] font-bold text-white">
                      {t("mockEarlyRead")}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* el artículo, con el aviso de la página real */}
      {phase === 4 && (
        <button
          type="button"
          onClick={hand(() => setPhase(3))}
          className="absolute inset-x-3 top-8 block bg-white p-4 text-left shadow-[0_20px_50px_-12px_rgba(0,0,0,0.55)] ring-1 ring-black/5"
          style={{ animation: "earlyPage .45s cubic-bezier(.16,1,.3,1) both" }}
        >
          <span className="flex items-start gap-2 border-l-4 border-[#BD0E0D] bg-[#BD0E0D]/5 px-3 py-2 text-[11px] leading-snug text-gray-700">
            <span aria-hidden="true">📰</span>
            <span>{tArt("exclusivePreviewBadge", { date: fmt(EARLY_ROWS[1].days) })}</span>
          </span>
          <span className="mt-3 block text-[10px] font-bold uppercase tracking-[0.14em] text-[#BD0E0D]">
            {issue ? `ila ${issue} · ` : ""}
            {t("mockReaderMeta")}
          </span>
          <span className="mt-1 block font-oswald text-lg font-semibold leading-snug text-gray-900">
            {t("mockEarlyTitle")}
          </span>
          <span className="mt-2 line-clamp-3 block text-[12px] leading-relaxed text-gray-600">
            {t("mockReaderText")}
          </span>
        </button>
      )}
    </div>
  );
}

function SchematicGlobe() {
  return (
    <div className="relative w-44 h-44 sm:w-52 sm:h-52">
      <div className="absolute inset-0 rounded-full border-2 border-[#BD0E0D]/30" />
      <div className="absolute inset-0 rounded-full border border-[#BD0E0D]/20 rotate-45 scale-y-[0.4]" />
      <div className="absolute inset-0 rounded-full border border-[#BD0E0D]/20 scale-x-[0.4]" />
      <div className="absolute inset-0 rounded-full bg-[#BD0E0D]/5" />
      {[
        [30, 35],
        [55, 28],
        [42, 55],
        [62, 62],
        [35, 70],
        [70, 45],
      ].map(([top, left], i) => (
        <span
          key={i}
          className="absolute w-2.5 h-2.5 rounded-full bg-[#BD0E0D] shadow"
          style={{ top: `${top}%`, left: `${left}%` }}
        />
      ))}
    </div>
  );
}

function MockGlobe() {
  const [imgOk, setImgOk] = useState(true);
  return (
    <div className="w-full max-w-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-md overflow-hidden">
      {imgOk ? (
        <Image
          src={GLOBILA_MAP_SRC}
          alt="GLOBila"
          width={1766}
          height={1626}
          sizes="512px"
          className="block w-full h-auto max-h-[380px] object-contain"
          onError={() => setImgOk(false)}
        />
      ) : (
        <div className="flex items-center justify-center py-8">
          <SchematicGlobe />
        </div>
      )}
    </div>
  );
}

function MockDownload({ covers }) {
  return (
    <div className="relative w-56">
      <Cover src={covers[0]} className="shadow-lg" />
      <div className="absolute -bottom-3 -right-3 w-14 h-14 rounded-full bg-[#BD0E0D] text-white flex items-center justify-center shadow-xl ring-4 ring-gray-50 dark:ring-gray-900/40">
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor">
          <path d="M12 3a1 1 0 011 1v9.6l3.3-3.3 1.4 1.4L12 17.4l-5.7-5.7 1.4-1.4L11 13.6V4a1 1 0 011-1zM5 19h14v2H5v-2z" />
        </svg>
      </div>
    </div>
  );
}

// Modo lectura, como el real (ReadingMode.jsx): la misma barra (ila, título,
// Anhören, A−/A+, ancho, colores, cerrar) y los mismos colores claro/sepia/
// oscuro. Un recorrido toca cada opción y muestra su nombre, como el aviso del
// botón; también se puede tocar a mano.
const READER_THEMES = {
  light: { bg: "#faf9f7", text: "#2b2b2b", muted: "#6b7280", bar: "#ffffff", line: "#e5e7eb" },
  sepia: { bg: "#f4ecd8", text: "#5b4636", muted: "#8a7a5c", bar: "#efe6cf", line: "#e0d3b0" },
  dark: { bg: "#0e0e0e", text: "#d9d9d9", muted: "#8a8a8a", bar: "#161616", line: "#2a2a2a" },
};
const READER_ORDER = ["light", "sepia", "dark"];
const READER_FONTS = [11, 12.5, 14, 16]; // los 4 tamaños, a escala
const READER_WIDTHS = [72, 86, 100]; // los 3 anchos de columna (%)
function MockReader() {
  const t = useTranslations("digitalAbo");
  const tr = useTranslations("readingMode");
  const listenOn = useAboListenOn();
  const [theme, setTheme] = useState("light");
  const [font, setFont] = useState(1);
  const [width, setWidth] = useState(1);
  const [tip, setTip] = useState(null); // { key, label }
  const [manual, setManual] = useState(false);

  useEffect(() => {
    if (manual) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const show = (key, label, fn) => () => {
      setTip({ key, label });
      fn();
    };
    const steps = [
      [700, show("plus", tr("increaseFont"), () => setFont(2))],
      [1400, show("plus", tr("increaseFont"), () => setFont(3))],
      [2500, show("theme", tr("toggleTheme"), () => setTheme("sepia"))],
      [3500, show("theme", tr("toggleTheme"), () => setTheme("dark"))],
      [4700, show("width", tr("toggleWidth"), () => setWidth(0))],
      [5700, show("minus", tr("decreaseFont"), () => setFont(1))],
      [6700, show("theme", tr("toggleTheme"), () => setTheme("light"))],
      [7300, show("width", tr("toggleWidth"), () => setWidth(1))],
      [8000, () => setTip(null)],
    ];
    const timers = steps.map(([ms, fn]) => setTimeout(fn, ms));
    return () => timers.forEach(clearTimeout);
  }, [manual, tr]);

  const hand = (fn) => () => {
    setManual(true);
    setTip(null);
    fn();
  };
  const c = READER_THEMES[theme];
  const fs = READER_FONTS[font];
  const Btn = ({ id, label, onClick, disabled, children, className = "" }) => (
    <span className="relative">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        title={label}
        className={`inline-flex h-7 w-7 items-center justify-center font-bold transition-all disabled:opacity-30 hover:text-[#BD0E0D] ${
          tip?.key === id ? "scale-110 text-[#BD0E0D]" : ""
        } ${className}`}
      >
        {children}
      </button>
      {tip?.key === id && (
        <span className="pointer-events-none absolute right-0 top-full z-10 mt-1.5 whitespace-nowrap bg-gray-900 px-2 py-1 text-[10px] font-semibold text-white shadow-lg">
          {tip.label}
        </span>
      )}
    </span>
  );

  return (
    <div
      className="w-full max-w-md overflow-hidden shadow-2xl ring-1 ring-black/5 transition-colors duration-500"
      style={{ backgroundColor: c.bg, color: c.text }}
    >
      {/* la barra del modo lectura */}
      <div
        className="flex items-center gap-2 border-b px-3 py-2 transition-colors duration-500"
        style={{ backgroundColor: c.bar, borderColor: c.line }}
      >
        <span
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center bg-[#BD0E0D] text-[13px] font-bold leading-none text-white"
          style={{ fontFamily: "var(--font-futura), Arial, sans-serif" }}
          aria-hidden="true"
        >
          ila
        </span>
        <span className="min-w-0 flex-1 truncate text-[11px] font-semibold">
          {t("mockEarlyTitle")}
        </span>
        <span className="flex shrink-0 items-center gap-0.5 text-[12px]">
          {listenOn && (
            <span className="mr-0.5 inline-flex h-6 items-center gap-1 bg-[#557a4c] px-1.5 text-[10px] font-bold text-white">
              <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden="true">
                <path d="M12 3a9 9 0 0 0-9 9v6a3 3 0 0 0 3 3h1a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1H5a7 7 0 0 1 14 0h-2a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h1a3 3 0 0 0 3-3v-6a9 9 0 0 0-9-9z" />
              </svg>
              {tr("listen")}
            </span>
          )}
          <Btn id="minus" label={tr("decreaseFont")} disabled={font === 0} onClick={hand(() => setFont((f) => Math.max(0, f - 1)))}>
            A−
          </Btn>
          <Btn id="plus" label={tr("increaseFont")} disabled={font === READER_FONTS.length - 1} onClick={hand(() => setFont((f) => Math.min(READER_FONTS.length - 1, f + 1)))} className="text-[14px]">
            A+
          </Btn>
          <Btn id="width" label={tr("toggleWidth")} onClick={hand(() => setWidth((w) => (w + 1) % READER_WIDTHS.length))}>
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7L4 12l4 5M16 7l4 5-4 5M4 12h16" />
            </svg>
          </Btn>
          <Btn id="theme" label={tr("toggleTheme")} onClick={hand(() => setTheme((th) => READER_ORDER[(READER_ORDER.indexOf(th) + 1) % READER_ORDER.length]))}>
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
            </svg>
          </Btn>
        </span>
      </div>

      {/* el artículo: texto de verdad, así se ve cambiar el tamaño */}
      <div className="h-[290px] overflow-hidden px-5 py-5">
        <div
          className="mx-auto transition-[max-width] duration-500"
          style={{ maxWidth: `${READER_WIDTHS[width]}%` }}
        >
          <h4 className="font-bold leading-tight tracking-tight transition-[font-size] duration-300" style={{ fontSize: fs * 1.6 }}>
            {t("mockEarlyTitle")}
          </h4>
          <p className="mt-1.5 text-[10px] transition-colors duration-500">
            <span className="text-[#BD0E0D]">ila 499</span>
            <span style={{ color: c.muted }}> · {t("mockReaderMeta")}</span>
          </p>
          <span className="mt-3 block h-[2px] w-10 bg-[#BD0E0D]" />
          <p className="mt-3 transition-[font-size] duration-300" style={{ fontSize: fs, lineHeight: 1.7 }}>
            {t("mockReaderText")}
          </p>
        </div>
      </div>
    </div>
  );
}

function MockSurprise() {
  const t = useTranslations("digitalAbo");
  return (
    <div className="relative w-full max-w-sm">
      {/* tarjeta "envuelta" — misterio, sin pistas concretas */}
      <div className="relative bg-white border border-gray-200 ring-1 ring-black/5 shadow-2xl px-8 py-10 overflow-hidden">
        {/* destellos */}
        {[
          [12, 14, 10],
          [82, 20, 7],
          [70, 78, 9],
          [20, 80, 6],
          [50, 8, 6],
        ].map(([top, left, size], i) => (
          <svg
            key={i}
            viewBox="0 0 24 24"
            className="absolute text-[#BD0E0D]"
            style={{
              top: `${top}%`,
              left: `${left}%`,
              width: `${size}px`,
              height: `${size}px`,
              animation: `dasparkle 2.4s ease-in-out ${i * 0.3}s infinite`,
            }}
            fill="currentColor"
          >
            <path d="M12 0l2.5 9.5L24 12l-9.5 2.5L12 24l-2.5-9.5L0 12l9.5-2.5L12 0z" />
          </svg>
        ))}

        {/* gran signo de interrogación */}
        <div className="relative flex justify-center mb-7">
          <div className="w-28 h-28 bg-[#BD0E0D] flex items-center justify-center shadow-xl">
            <span
              className="text-white text-7xl font-black leading-none"
              style={{ fontFamily: "var(--font-futura), sans-serif" }}
            >
              ?
            </span>
          </div>
        </div>

        {/* sello "Demnächst" */}
        <div className="flex justify-center mb-6">
          <span className="border-2 border-[#BD0E0D] text-[#BD0E0D] text-[11px] font-black uppercase tracking-[0.25em] px-4 py-1.5 -rotate-3">
            {t("mockSoon")}
          </span>
        </div>

        {/* líneas de texto difuminadas (shimmer) */}
        <div className="space-y-3 blur-[3px] opacity-70 select-none">
          <div className="h-2.5 w-full bg-gray-200" />
          <div className="h-2.5 w-5/6 bg-gray-200 mx-auto" />
          <div className="h-2.5 w-2/3 bg-gray-200 mx-auto" />
        </div>
      </div>
    </div>
  );
}

// Escuchar: ya está leyendo. Como en la página del artículo (ArticleListen):
// el párrafo que suena con fondo y filete rojo, la palabra exacta en rojo, y
// avanza palabra por palabra; abajo, el reproductor con tiempo y velocidad.
const LISTEN_WORD_MS = 290; // ~1,1×, la velocidad por defecto
const LISTEN_TOTAL_S = 192; // 3:12, largo ficticio del artículo
const LISTEN_START_S = 41; // arranca a mitad: ya estaba hablando
const mmss = (sec) =>
  `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
function MockListen() {
  const t = useTranslations("digitalAbo");
  const text = t("mockReaderText");
  // dos párrafos (corte en la mitad de las oraciones), palabras numeradas
  const paras = useMemo(() => {
    const sentences = text.split(/(?<=[.!?])\s+/);
    const cut = Math.max(1, Math.ceil(sentences.length / 2));
    let n = 0;
    return [sentences.slice(0, cut), sentences.slice(cut)]
      .filter((p) => p.length)
      .map((p) =>
        p
          .join(" ")
          .split(/\s+/)
          .map((w) => ({ w, i: n++ })),
      );
  }, [text]);
  const total = paras.reduce((a, p) => a + p.length, 0);
  const [word, setWord] = useState(6);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(
      // al terminar, una pausa corta y vuelve a empezar
      () => setWord((w) => (w >= total + 3 ? 0 : w + 1)),
      LISTEN_WORD_MS,
    );
    return () => clearInterval(id);
  }, [total]);

  const elapsed = LISTEN_START_S + (word * LISTEN_WORD_MS) / 1000;

  return (
    <div className="w-full max-w-md bg-white border border-gray-200 ring-1 ring-black/5 shadow-2xl">
      {/* <style> común (no styled-jsx, que renombra los keyframes) */}
      <style>{`
        @keyframes dawave {
          0%, 100% { transform: scaleY(0.35); }
          50% { transform: scaleY(1); }
        }
        @media (prefers-reduced-motion: reduce) {
          .dawave-bar { animation: none !important; }
        }
      `}</style>
      <div className="px-6 pb-5 pt-6 sm:px-7">
        <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#BD0E0D]">
          ila 499 · {t("mockReaderMeta")}
        </p>
        <h4 className="mb-3 font-oswald text-xl font-semibold leading-snug text-gray-900">
          {t("mockEarlyTitle")}
        </h4>
        <div className="space-y-2 text-[13px] leading-[1.65] text-gray-700">
          {paras.map((p, k) => {
            const reading = word >= p[0].i && word <= p[p.length - 1].i;
            return (
              <p
                key={k}
                className="py-0.5 pl-3 transition-colors duration-300"
                style={
                  reading
                    ? {
                        backgroundColor: "rgba(189,14,13,0.08)",
                        boxShadow: "-3px 0 0 0 #BD0E0D",
                      }
                    : undefined
                }
              >
                {p.map(({ w, i }) => (
                  <Fragment key={i}>
                    <span
                      className={`px-[1px] transition-colors duration-150 ${
                        i === word ? "bg-[#BD0E0D] text-white" : ""
                      }`}
                    >
                      {w}
                    </span>{" "}
                  </Fragment>
                ))}
              </p>
            );
          })}
        </div>
      </div>
      <div className="flex items-center gap-3 bg-[#2c4327] px-4 py-3 text-white">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-white text-[#2c4327]">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
          </svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between text-[11px] font-semibold tabular-nums text-white/85">
            <span>{mmss(elapsed)}</span>
            <span>{mmss(LISTEN_TOTAL_S)}</span>
          </span>
          <span className="mt-1.5 flex h-1 bg-white/25">
            <span
              className="block h-full bg-white transition-[width] duration-300 ease-linear"
              style={{ width: `${Math.min(100, (elapsed / LISTEN_TOTAL_S) * 100)}%` }}
            />
          </span>
        </span>
        <span className="shrink-0 border border-white/40 px-1.5 py-0.5 text-[11px] font-bold">
          1,1×
        </span>
        <span className="flex h-6 items-end gap-[3px]" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className="dawave-bar w-[3px] origin-bottom bg-[#89B881]"
              style={{
                height: "100%",
                animation: `dawave 0.9s ease-in-out ${i * 0.15}s infinite`,
              }}
            />
          ))}
        </span>
      </div>
    </div>
  );
}

// Diapositivas: `key` = sufijo de los textos (feature{key}Title/Desc). La
// sorpresa anunciada («liest» entre comillas) ERA escuchar los artículos: con
// "Escuchar" encendido para el Digital-Abo (Cuarto), su diapositiva la
// reemplaza.
const BASE_SLIDES = [
  { Mock: MockFavorites, key: "1" },
  { Mock: MockPdfPackage, key: "2" },
  { Mock: MockEarlyAccess, key: "3" },
  { Mock: MockGlobe, key: "4" },
  { Mock: MockDownload, key: "5" },
  { Mock: MockReader, key: "6" },
  { Mock: MockSurprise, key: "7" },
];
const LISTEN_SLIDE = { Mock: MockListen, key: "Listen" };
// Las escenas del pase con "Anhören", para el video de Instagram
// (/order/digital-abo/video); la 4 (GLOBila) la arma el video con GlobilaDemo.
export const VIDEO_SLIDES = [...BASE_SLIDES.slice(0, -1), LISTEN_SLIDE];

// compact: versión para la derecha del hero de /order/abo (Digital-Abo elegido),
// sobre el verde: una columna — número y título arriba y, debajo, la
// imagen de la función. Mismas piezas y mismo avance que el pase grande.
export default function DigitalAboShowcase({ compact = false }) {
  const t = useTranslations("digitalAbo");
  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);
  const [covers, setCovers] = useState([]);
  const [issue, setIssue] = useState(null); // número del Heft actual
  const rootRef = useRef(null);
  const listenOn = useAboListenOn();
  const slides = listenOn
    ? [...BASE_SLIDES.slice(0, -1), LISTEN_SLIDE]
    : BASE_SLIDES;
  const COUNT = slides.length;
  // Alguien tocó el globo de GLOBila: el pase espera hasta que cambie a mano
  const [hold, setHold] = useState(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    // Avanza sólo con el pase bien a la vista: casi entero o, si no entra (móvil),
    // ocupando la mayor parte de la pantalla. Al perderlo de vista vuelve al 01,
    // así quien llega siempre lo ve desde el principio.
    const obs = new IntersectionObserver(
      ([{ isIntersecting, intersectionRatio, intersectionRect, rootBounds }]) => {
        const screen = rootBounds?.height || window.innerHeight;
        setInView(
          intersectionRatio >= 0.8 || intersectionRect.height >= screen * 0.65,
        );
        if (!isIntersecting) setActive(0);
      },
      {
        threshold: Array.from({ length: 21 }, (_, i) => i / 20),
        rootMargin: "-100px 0px 0px 0px", // la cabecera fija tapa arriba
      },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    let alive = true;
    loadEditions()
      .then((editions) => {
        if (!alive) return;
        setIssue(editions[0]?.number ?? null);
        const imgs = editions
          .slice(0, 12)
          .map((d) => d.coverImage)
          .filter(Boolean);
        setCovers(imgs.sort(() => Math.random() - 0.5));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const go = useCallback(
    (i) => setActive(((i % COUNT) + COUNT) % COUNT),
    [COUNT],
  );

  const running = inView && !hold;
  const activeKey = slides[Math.min(active, COUNT - 1)]?.key;

  useEffect(() => {
    if (!running) return;
    const ms = SLIDE_MS_BY_KEY[activeKey] || SLIDE_MS;
    const id = setTimeout(() => setActive((a) => (a + 1) % COUNT), ms);
    return () => clearTimeout(id);
  }, [active, running, COUNT, activeKey]);

  // al cambiar de diapositiva, el pase vuelve a avanzar solo
  useEffect(() => setHold(false), [active]);

  const startX = useRef(null);
  const onTouchStart = (e) => (startX.current = e.touches[0].clientX);
  const onTouchEnd = (e) => {
    if (startX.current == null) return;
    const dx = e.changedTouches[0].clientX - startX.current;
    if (Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1));
    startX.current = null;
  };

  const { Mock, key } = slides[Math.min(active, COUNT - 1)];
  const n = active + 1;

  return (
    <div
      ref={rootRef}
      className={`relative select-none ${compact ? "w-full md:w-[400px] lg:w-[540px]" : ""}`}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Barras de progreso tipo stories */}
      <div className={`flex gap-1.5 ${compact ? "mb-4" : "mb-6"}`}>
        {Array.from({ length: COUNT }).map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => go(i)}
            aria-label={`Slide ${i + 1}`}
            className={`h-1 flex-1 overflow-hidden ${compact ? "bg-white/25" : "bg-gray-200 dark:bg-gray-700"}`}
          >
            <span
              className={`block h-full ${compact ? "bg-white" : "bg-[#BD0E0D]"}`}
              style={{
                width: i < active ? "100%" : "0%",
                animation:
                  i === active && running
                    ? `dabar ${SLIDE_MS_BY_KEY[activeKey] || SLIDE_MS}ms linear forwards`
                    : "none",
              }}
            />
          </button>
        ))}
      </div>

      <style jsx>{`
        @keyframes dabar {
          from {
            width: 0%;
          }
          to {
            width: 100%;
          }
        }
        .da-anim {
          animation: daslide 0.55s cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        @keyframes daslide {
          from {
            opacity: 0;
            transform: translateY(16px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes dasparkle {
          0%,
          100% {
            opacity: 0.25;
            transform: scale(0.8);
          }
          50% {
            opacity: 1;
            transform: scale(1.15);
          }
        }
      `}</style>

      {compact ? (
        // Versión hero (/order/abo con el Digital-Abo elegido): la escena
        // arriba, entera (sin recortes), y debajo la franja verde claro con
        // número, título, texto y flechas. Mismas escenas y mismo avance que
        // el pase grande.
        <div className="overflow-hidden shadow-[0_18px_40px_-16px_rgba(0,0,0,0.6)] ring-1 ring-white/10">
          <div
            className={`relative flex ${key === "4" ? "h-[480px]" : "h-[330px]"} items-center justify-center overflow-hidden md:h-[300px] lg:h-[350px]`}
            style={{
              background: "linear-gradient(135deg, #2f4a29 0%, #1f3119 100%)",
            }}
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.08]"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(-55deg, #fff 0px, #fff 1px, transparent 1px, transparent 22px)",
              }}
            />
            {key === "4" ? (
              <div key={`v-${active}`} className="da-anim absolute inset-0">
                <GlobilaDemo onInteract={() => setHold(true)} />
              </div>
            ) : (
              // escala en un div aparte: la animación de entrada (da-anim)
              // usa transform y pisaría la escala
              <div key={`v-${active}`} className="da-anim flex w-[125%] shrink-0 justify-center">
                <div className="relative flex w-full origin-center scale-[0.7] items-center justify-center drop-shadow-xl sm:scale-[0.85] lg:scale-100">
                  <Mock covers={covers} issue={issue} />
                </div>
              </div>
            )}
          </div>
          <div className="relative overflow-hidden bg-[#89B881] py-4 pl-6 pr-4 text-white">
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1 bg-[#BD0E0D]"
            />
            <div key={`t-${active}`} className="da-anim relative flex items-start gap-3">
              <span
                className="text-[30px] font-bold leading-none"
                style={{ fontFamily: "var(--font-futura), sans-serif" }}
              >
                {String(n).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-oswald text-[19px] font-semibold leading-tight text-balance">
                  {key === "4" ? (
                    <>
                      GLOB<span className="text-[#BD0E0D]">ila</span>
                      {t("feature4Title").replace(/^GlobIla/i, "")}
                    </>
                  ) : (
                    t(`feature${key}Title`)
                  )}
                </span>
                <span className="mt-1 line-clamp-3 block text-[13px] leading-snug text-white/90">
                  {t(`feature${key}Desc`)}
                </span>
              </span>
              <span className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => go(active - 1)}
                  aria-label={t("slidePrev")}
                  className="flex h-8 w-8 items-center justify-center bg-white/90 text-gray-800 transition-colors hover:bg-white"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => go(active + 1)}
                  aria-label={t("slideNext")}
                  className="flex h-8 w-8 items-center justify-center bg-white/90 text-gray-800 transition-colors hover:bg-white"
                >
                  ›
                </button>
              </span>
            </div>
          </div>
        </div>
      ) : (
      <>
      {/* Slide */}
      <div className="relative overflow-hidden rounded-sm shadow-2xl ring-1 ring-black/5">
        <div className="grid md:grid-cols-5 min-h-[460px] md:h-[500px]">
          {/* Visual */}
          <div
            className={`relative order-2 md:order-1 md:col-span-3 flex items-center justify-center p-8 md:p-10 overflow-hidden ${
              key === "4" ? "min-h-[480px] md:min-h-0" : ""
            }`}
            style={{
              background: "linear-gradient(135deg, #46663f 0%, #2c4327 100%)",
            }}
          >
            {/* trama diagonal */}
            <div
              className="absolute inset-0 opacity-[0.08] pointer-events-none"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(-55deg, #fff 0px, #fff 1px, transparent 1px, transparent 22px)",
              }}
            />
            {/* spotlight claro de foco */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "radial-gradient(circle at 50% 42%, rgba(255,255,255,0.12), transparent 60%)",
              }}
            />
            {/* viñeta para profundidad */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ boxShadow: "inset 0 0 130px rgba(0,0,0,0.35)" }}
            />
            {key === "4" ? (
              // GLOBila en vivo: ocupa todo el lado visual
              <div key={`v-${active}`} className="da-anim absolute inset-0">
                <GlobilaDemo onInteract={() => setHold(true)} />
              </div>
            ) : (
              <div
                key={`v-${active}`}
                className="da-anim relative drop-shadow-xl w-full flex items-center justify-center max-h-full"
              >
                <Mock covers={covers} issue={issue} />
              </div>
            )}
          </div>

          {/* Texto */}
          <div className="relative order-1 md:order-2 md:col-span-2 flex flex-col justify-center p-8 md:p-10 md:pr-16 bg-[#89B881] text-white overflow-hidden">
            {/* barra de acento */}
            <span className="absolute left-0 top-0 h-full w-1 bg-[#BD0E0D] md:block hidden z-10" />
            {/* mapa de Latinoamérica como decoración de fondo (completo, sin recortes) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo/Lateinamerika_ohne_Grenzen_weiss.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 w-full h-full object-contain object-center opacity-[0.16] p-6"
            />
            <div key={`t-${active}`} className="da-anim relative z-10">
              <div
                className="flex items-baseline gap-2 mb-4"
                style={{ fontFamily: "var(--font-futura), sans-serif" }}
              >
                <span className="text-white text-6xl md:text-7xl leading-none font-bold drop-shadow-sm">
                  {String(n).padStart(2, "0")}
                </span>
                <span className="text-white/50 text-xl md:text-2xl font-bold">
                  / {String(COUNT).padStart(2, "0")}
                </span>
              </div>
              <h3
                className="font-oswald text-[28px] md:text-3xl 2xl:text-4xl font-semibold leading-[1.12] text-white mb-3 text-balance break-words"
              >
                {key === "4" ? (
                  <>
                    <span className="text-white">GLOB</span>
                    <span className="text-[#BD0E0D]">ila</span>
                    {t("feature4Title").replace(/^GlobIla/i, "")}
                  </>
                ) : (
                  t(`feature${key}Title`)
                )}
              </h3>
              <p className="text-[15px] md:text-base text-white/90 leading-relaxed">
                {t(`feature${key}Desc`)}
              </p>
            </div>
          </div>
        </div>

        {/* Flechas */}
        <button
          type="button"
          onClick={() => go(active - 1)}
          aria-label={t("slidePrev")}
          className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full hidden md:flex items-center justify-center bg-white text-gray-800 shadow-lg hover:bg-[#BD0E0D] hover:text-white transition-colors"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={() => go(active + 1)}
          aria-label={t("slideNext")}
          className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full hidden md:flex items-center justify-center bg-white text-gray-800 shadow-lg hover:bg-[#BD0E0D] hover:text-white transition-colors"
        >
          ›
        </button>
      </div>
      </>
      )}
    </div>
  );
}
