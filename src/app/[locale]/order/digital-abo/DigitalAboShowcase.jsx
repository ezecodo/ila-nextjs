"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { loadEditions } from "../../components/Editions/dossierData";

const GLOBILA_MAP_SRC = "/digital-abo/globila-map.png";

const SLIDE_MS = 6000;
const COUNT = 7;

/* ── Mockups CSS por feature (no screenshots: UI simulada on-brand) ── */

function MockFavorites() {
  const t = useTranslations("digitalAbo");
  const rows = [
    { t: t("mockArticle1"), tag: t("mockTag1"), on: true },
    { t: t("mockArticle2"), tag: t("mockTag2"), on: true },
    { t: t("mockArticle3"), tag: t("mockTag3"), on: false },
    { t: t("mockArticle4"), tag: t("mockTag4"), on: true },
  ];
  return (
    <div className="w-full max-w-md space-y-3">
      {rows.map((r, i) => (
        <div
          key={i}
          className="flex items-center gap-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 px-3 py-2.5 shadow-sm"
          style={{ transform: `translateX(${i % 2 ? 10 : 0}px)` }}
        >
          <svg
            viewBox="0 0 24 24"
            className={`w-4 h-4 shrink-0 ${r.on ? "text-[#BD0E0D]" : "text-gray-300 dark:text-gray-600"}`}
            fill="currentColor"
          >
            <path d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
          </svg>
          <span className="text-[12px] font-semibold text-gray-800 dark:text-gray-100 truncate flex-1">
            {r.t}
          </span>
          <span className="text-[9px] font-bold uppercase tracking-wide text-[#BD0E0D] bg-[#BD0E0D]/10 px-1.5 py-0.5 whitespace-nowrap">
            {r.tag}
          </span>
        </div>
      ))}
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

function MockPdfPackage({ covers }) {
  const t = useTranslations("digitalAbo");
  const items = [
    { c: covers[0], t: t("mockArticle1") },
    { c: covers[1], t: t("mockArticle2") },
    { c: covers[2], t: t("mockArticle3") },
  ];
  return (
    <div className="relative w-full max-w-2xl">
      <div className="grid grid-cols-3 gap-3 mb-6">
        {items.map((it, i) => (
          <Cover
            key={i}
            src={it.c}
            label={it.t}
            className="border border-white/20"
          />
        ))}
      </div>
      <div className="flex justify-center text-[#BD0E0D]">
        <svg viewBox="0 0 24 24" className="w-9 h-9" fill="currentColor">
          <path d="M12 3a1 1 0 011 1v9.6l3.3-3.3 1.4 1.4L12 17.4l-5.7-5.7 1.4-1.4L11 13.6V4a1 1 0 011-1z" />
        </svg>
      </div>
      <div className="mt-3 flex items-center justify-center gap-2.5 bg-[#BD0E0D] text-white px-4 py-3.5 shadow-lg">
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="currentColor">
          <path d="M7 3h7l5 5v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1zm6 1.5V8h3.5L13 4.5z" />
        </svg>
        <span className="text-[14px] sm:text-[15px] font-bold uppercase tracking-wide">
          {t("mockPdfName")}
        </span>
      </div>
    </div>
  );
}

function MockEarlyAccess({ covers }) {
  const t = useTranslations("digitalAbo");
  return (
    <div className="w-full max-w-[15rem] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-xl">
      <div className="relative">
        <Cover src={covers[0]} className="aspect-[3/4]" />
        {/* Velo + candado */}
        <div className="absolute inset-0 bg-black/45 backdrop-blur-[1px] flex items-center justify-center">
          <div className="w-12 h-12 rounded-full bg-white/95 flex items-center justify-center shadow-lg">
            <svg viewBox="0 0 24 24" className="w-6 h-6 text-[#BD0E0D]" fill="currentColor">
              <path d="M12 1a5 5 0 00-5 5v3H6a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2v-8a2 2 0 00-2-2h-1V6a5 5 0 00-5-5zm3 8H9V6a3 3 0 016 0v3z" />
            </svg>
          </div>
        </div>
        <span className="absolute top-2 left-2 bg-[#BD0E0D] text-white text-[9px] font-black uppercase tracking-[0.15em] px-2 py-1 shadow">
          {t("mockEarlyBadge")}
        </span>
      </div>
      <div className="p-3.5">
        <h4 className="text-[13px] font-bold leading-snug text-gray-900 dark:text-gray-100">
          {t("mockEarlyTitle")}
        </h4>
        <p className="mt-1.5 text-[11px] text-gray-500 dark:text-gray-400 leading-snug">
          {t("mockEarlyText")}
        </p>
      </div>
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

function MockReader() {
  const t = useTranslations("digitalAbo");
  return (
    <div className="w-full max-w-md bg-white border border-gray-200 ring-1 ring-black/5 shadow-2xl p-8 sm:p-9">
      <div className="flex items-center justify-between mb-5">
        <span className="text-[10px] uppercase tracking-[0.2em] text-gray-400">
          {t("mockReader")}
        </span>
        <div className="flex gap-1.5">
          <span className="w-2 h-2 rounded-full bg-gray-300" />
          <span className="w-2 h-2 rounded-full bg-gray-300" />
          <span className="w-2 h-2 rounded-full bg-[#BD0E0D]" />
        </div>
      </div>
      <h4
        className="font-oswald text-gray-900 text-xl sm:text-2xl font-semibold leading-snug mb-5"
      >
        {t("mockEarlyTitle")}
      </h4>
      <div className="space-y-3">
        <div className="h-2.5 w-full bg-gray-200" />
        <div className="h-2.5 w-full bg-gray-200" />
        <div className="h-2.5 w-5/6 bg-gray-200" />
        <div className="h-2.5 w-full bg-gray-200" />
        <div className="h-2.5 w-11/12 bg-gray-200" />
        <div className="h-2.5 w-full bg-gray-200" />
        <div className="h-2.5 w-2/3 bg-gray-200" />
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

const MOCKS = [
  MockFavorites,
  MockPdfPackage,
  MockEarlyAccess,
  MockGlobe,
  MockDownload,
  MockReader,
  MockSurprise,
];

// compact: versión para la derecha del hero de /order/abo (Digital-Abo elegido),
// sobre el verde: una columna — número y título arriba y, debajo, la
// imagen de la función. Mismas piezas y mismo avance que el pase grande.
export default function DigitalAboShowcase({ compact = false }) {
  const t = useTranslations("digitalAbo");
  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);
  const [covers, setCovers] = useState([]);
  const rootRef = useRef(null);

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

  const go = useCallback((i) => setActive(((i % COUNT) + COUNT) % COUNT), []);

  const running = inView;

  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => setActive((a) => (a + 1) % COUNT), SLIDE_MS);
    return () => clearTimeout(id);
  }, [active, running]);

  const startX = useRef(null);
  const onTouchStart = (e) => (startX.current = e.touches[0].clientX);
  const onTouchEnd = (e) => {
    if (startX.current == null) return;
    const dx = e.changedTouches[0].clientX - startX.current;
    if (Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1));
    startX.current = null;
  };

  const Mock = MOCKS[active];
  const n = active + 1;

  return (
    <div
      ref={rootRef}
      className="relative select-none"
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
                    ? `dabar ${SLIDE_MS}ms linear forwards`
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
        // número y título arriba de la imagen
        <div className="flex flex-col">
          <div className="relative flex h-[290px] items-center justify-center overflow-hidden bg-black/15 p-6 ring-1 ring-white/15">
            <div
              key={`v-${active}`}
              className="da-anim relative flex max-h-full w-full items-center justify-center drop-shadow-xl"
            >
              <Mock covers={covers} />
            </div>
          </div>
          <div
            key={`t-${active}`}
            className="da-anim order-first mb-4 flex min-h-[56px] items-center gap-3"
          >
            <span
              className="text-3xl font-bold leading-none text-white"
              style={{ fontFamily: "var(--font-futura), sans-serif" }}
            >
              {String(n).padStart(2, "0")}
            </span>
            <span className="font-oswald text-xl font-semibold leading-tight text-white text-balance">
              {n === 4 ? (
                <>
                  GLOB<span className="lowercase">ila</span>
                  {t("feature4Title").replace(/^GlobIla/i, "")}
                </>
              ) : (
                t(`feature${n}Title`)
              )}
            </span>
          </div>
        </div>
      ) : (
      <>
      {/* Slide */}
      <div className="relative overflow-hidden rounded-sm shadow-2xl ring-1 ring-black/5">
        <div className="grid md:grid-cols-5 min-h-[460px] md:h-[500px]">
          {/* Visual */}
          <div
            className="relative order-2 md:order-1 md:col-span-3 flex items-center justify-center p-8 md:p-10 overflow-hidden"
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
            <div
              key={`v-${active}`}
              className="da-anim relative drop-shadow-xl w-full flex items-center justify-center max-h-full"
            >
              <Mock covers={covers} />
            </div>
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
                {n === 4 ? (
                  <>
                    <span className="text-white">GLOB</span>
                    <span className="text-[#BD0E0D]">ila</span>
                    {t("feature4Title").replace(/^GlobIla/i, "")}
                  </>
                ) : (
                  t(`feature${n}Title`)
                )}
              </h3>
              <p className="text-[15px] md:text-base text-white/90 leading-relaxed">
                {t(`feature${n}Desc`)}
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
