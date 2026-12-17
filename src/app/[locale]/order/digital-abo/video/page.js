"use client";

// Video de Instagram del DIGIabo: las mismas escenas animadas del pase de
// /order/digital-abo (favoritos, paquete PDF, acceso anticipado, GLOBila vivo,
// descarga, modo lectura, escuchar), una por diapositiva, con portada y cierre.
//
//   /de/order/digital-abo/video?format=reel   → 9:16 (Reel / historia)
//   /de/order/digital-abo/video?format=post   → 4:5 (post del feed)
//
// El cuadro mide 540 px de ancho y se graba al doble (1080 px). Arranca solo;
// con ?wait=1 espera a window.__startVideo() (la grabación lo llama cuando ya
// está escuchando) y al terminar deja window.__videoDone = true.

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { VIDEO_SLIDES } from "../DigitalAboShowcase";
import { DigiAboMark } from "../Wordmark";
import GlobilaDemo from "../../../components/GlobilaDemo/GlobilaDemo";
import { loadEditions } from "../../../components/Editions/dossierData";

const FORMATS = {
  reel: { w: 540, h: 960 },
  post: { w: 540, h: 675 },
};
// portada roja (marca madre) → aparece el DIGIabo → barrido al verde
const INTRO_MS = 4900;
const SWEEP_AT = 3.4; // s
const LOGO_SRC = "/logo/ila-Schriftzug_weiss.png"; // logo normal (punto redondo)
// cierre: verde (Hol dir dein DIGIabo + precio) → barrido de vuelta al rojo
// con el logo y la dirección
const OUTRO_MS = 8000;
const BRIDGE = -0.5; // paso entre la portada y la 01
const BRIDGE_MS = 2800;
const BACK_AT = 3.6; // s
// cuánto dura cada escena: lo que tarda en contarse sola
const MS_BY_KEY = {
  1: 6500,
  2: 9500,
  3: 7500,
  4: 12500,
  5: 5000,
  6: 8500,
  Listen: 10000,
};

// Agranda la escena lo más que entra en su lugar (ancho y alto), centrada.
// Se mide una vez al aparecer, con la escena en su tamaño natural.
function FitScene({ children }) {
  const boxRef = useRef(null);
  const innerRef = useRef(null);
  const [k, setK] = useState(null);
  useEffect(() => {
    const id = setTimeout(() => {
      const box = boxRef.current;
      const el = innerRef.current?.firstElementChild;
      if (!box || !el) return;
      const bw = box.clientWidth - 28;
      const bh = box.clientHeight - 16;
      const ew = el.offsetWidth;
      // la escena puede crecer mientras se anima (p. ej. la lista que suma un
      // artículo): margen de un 12 % en el alto
      const eh = el.offsetHeight * 1.12;
      setK(Math.min(bw / ew, bh / eh, 1.45));
    }, 60);
    return () => clearTimeout(id);
  }, []);
  return (
    <div ref={boxRef} className="absolute inset-0 flex items-center justify-center">
      <div
        ref={innerRef}
        className="flex w-[452px] shrink-0 items-center justify-center drop-shadow-xl"
        style={{ transform: `scale(${k ?? 1})`, opacity: k == null ? 0 : 1 }}
      >
        {children}
      </div>
    </div>
  );
}

export default function DigiAboVideo() {
  const t = useTranslations("digitalAbo");
  const params = useSearchParams();
  const format = params.get("format") === "post" ? "post" : "reel";
  const { w, h } = FORMATS[format];
  const reel = format === "reel";
  const wait = params.get("wait") === "1";

  // -1 portada · 0..6 escenas · 7 cierre
  const [step, setStep] = useState(-2); // -2 = sin empezar
  const [covers, setCovers] = useState([]);
  const [issue, setIssue] = useState(null);
  const startedRef = useRef(false);
  const n = VIDEO_SLIDES.length;

  // siempre en claro, como la web por defecto (el Header lo cambia según el
  // sistema de quien graba)
  useEffect(() => {
    const html = document.documentElement;
    const light = () => html.classList.contains("dark") && html.classList.remove("dark");
    light();
    const obs = new MutationObserver(light);
    obs.observe(html, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    loadEditions()
      .then((eds) => {
        setIssue(eds[0]?.number ?? null);
        setCovers(eds.slice(0, 12).map((d) => d.coverImage).filter(Boolean));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const start = () => {
      if (startedRef.current) return;
      startedRef.current = true;
      setStep(-1);
    };
    window.__startVideo = start;
    window.__videoDone = false;
    if (!wait) {
      const id = setTimeout(start, 1200);
      return () => clearTimeout(id);
    }
  }, [wait]);

  const ms = useMemo(() => {
    if (step === -1) return INTRO_MS;
    if (step === BRIDGE) return BRIDGE_MS;
    if (step === n) return OUTRO_MS;
    if (step >= 0) return MS_BY_KEY[VIDEO_SLIDES[step].key] || 7000;
    return null;
  }, [step, n]);

  useEffect(() => {
    if (ms == null) return;
    const id = setTimeout(() => {
      if (step === n) window.__videoDone = true;
      else
        setStep((s) => (s === -1 ? BRIDGE : s === BRIDGE ? 0 : s + 1));
    }, ms);
    return () => clearTimeout(id);
  }, [step, ms, n]);

  const slide = step >= 0 && step < n ? VIDEO_SLIDES[step] : null;
  const title = (key) =>
    key === "4" ? (
      <>
        GLOB<span className="text-[#89B881]">ila</span>
        {t("feature4Title").replace(/^GlobIla/i, "")}
      </>
    ) : (
      t(`feature${key}Title`)
    );

  return (
    <div className="fixed inset-0 z-[10000] bg-black">
      <style>{`
        nextjs-portal { display: none !important; }
        html, body { overflow: hidden !important; }
        .vid-in { animation: vidIn .6s cubic-bezier(.16,1,.3,1) both; }
        .vid-in2 { animation: vidIn .6s .15s cubic-bezier(.16,1,.3,1) both; }
        .vid-in3 { animation: vidIn .6s .3s cubic-bezier(.16,1,.3,1) both; }
        @keyframes vidIn { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
        @keyframes vidBar { from { width: 0%; } to { width: 100%; } }
        .vid-logo { animation: vidLogo 1.1s cubic-bezier(.16,1,.3,1) both; }
        @keyframes vidLogo { from { opacity: 0; transform: scale(1.18); } to { opacity: 1; transform: none; } }
        .vid-late { animation: vidIn .6s 2s cubic-bezier(.16,1,.3,1) both; }
        .vid-late-fade { animation: vidIn .6s 2s cubic-bezier(.16,1,.3,1) both, vidFade .35s 4.5s ease-in forwards; }
        @keyframes vidFade { to { opacity: 0; } }
        /* el verde entra en diagonal (ángulo de la textura) y se lleva el rojo */
        .vid-sweep { animation: vidSweep 1.1s ${SWEEP_AT}s cubic-bezier(.65,0,.35,1) both; }
        /* vuelta al rojo: el mismo barrido, ahora el rojo entra */
        .vid-back { animation: vidBack 1.1s ${BACK_AT}s cubic-bezier(.65,0,.35,1) both; }
        @keyframes vidBack {
          from { clip-path: polygon(155% 0, 300% 0, 300% 100%, 100% 100%); }
          to { clip-path: polygon(0% 0, 300% 0, 300% 100%, -55% 100%); }
        }
        .vid-end { animation: vidIn .7s ${BACK_AT + 0.9}s cubic-bezier(.16,1,.3,1) both; }
        .vid-end2 { animation: vidIn .7s ${BACK_AT + 1.15}s cubic-bezier(.16,1,.3,1) both; }
        .vid-end-logo { animation: vidLogo 1.1s ${BACK_AT + 0.7}s cubic-bezier(.16,1,.3,1) both; }
        @keyframes vidSweep {
          from { clip-path: polygon(0% 0, 300% 0, 300% 100%, -55% 100%); }
          to { clip-path: polygon(155% 0, 300% 0, 300% 100%, 100% 100%); }
        }
      `}</style>
      <div
        className="relative overflow-hidden text-white"
        style={{
          width: w,
          height: h,
          background: "linear-gradient(135deg, #46663f 0%, #2c4327 100%)",
        }}
      >
        {/* textura de rayas, como el hero */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(-55deg, #fff 0px, #fff 1px, transparent 1px, transparent 22px)",
          }}
        />
        {/* filete rojo de la marca */}
        <span className="absolute inset-y-0 left-0 w-[5px] bg-[#BD0E0D]" />

        {/* antes de empezar, ya rojo: que no asome el verde del fondo */}
        {step === -2 && <div className="absolute inset-0 z-10 bg-[#BD0E0D]" />}

        {/* ── portada: todo rojo con el logo; sube el DIGIabo; barrido al verde ── */}
        {step === -1 && (
          <>
            <div className="vid-sweep absolute inset-0 z-10 bg-[#BD0E0D]">
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.06]"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(-55deg, #fff 0px, #fff 1px, transparent 1px, transparent 22px)",
                }}
              />
              <div
                className="absolute inset-x-0 flex flex-col items-center"
                style={{ top: reel ? 250 : 120 }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={LOGO_SRC}
                  alt="ila"
                  className="vid-logo block"
                  style={{ width: reel ? 300 : 250 }}
                />
                <p
                  className="vid-in3 mt-4 text-center font-semibold tracking-wide text-white/90"
                  style={{ fontSize: reel ? 19 : 16 }}
                >
                  {t("videoTagline")}
                </p>
                <p
                  className="vid-in3 mt-2 font-bold tracking-wide text-white"
                  style={{
                    fontFamily: "var(--font-futura), sans-serif",
                    fontSize: reel ? 22 : 18,
                  }}
                >
                  www.ila-web.de
                </p>
              </div>
            </div>
            {/* el DIGIabo, encima del rojo y del verde: el hilo entre los dos */}
            <div
              className="vid-late-fade absolute inset-x-0 z-20 flex flex-col items-center"
              style={{ top: reel ? 600 : 440 }}
            >
              <DigiAboMark glow={false} size="lg" />
              <p
                className="mt-4 text-center font-oswald font-semibold leading-tight"
                style={{ fontSize: reel ? 26 : 22 }}
              >
                {t("videoIntroLine")}
              </p>
            </div>
          </>
        )}

        {/* firma: ila y DIGIabo juntos, mientras pasan el puente y las escenas */}
        {(slide || step === BRIDGE) && (
          <div
            className={`vid-in absolute inset-x-6 flex items-center gap-3 ${reel ? "top-[64px]" : "top-[30px]"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={LOGO_SRC} alt="ila" style={{ height: reel ? 32 : 26 }} />
            <DigiAboMark glow={false} />
          </div>
        )}

        {/* ── puente: el precio y "todo esto está incluido" ── */}
        {step === BRIDGE && (
          <div
            className={`absolute inset-x-0 flex flex-col justify-center ${reel ? "px-10" : "px-9"}`}
            style={{ top: reel ? 140 : 90, bottom: reel ? 200 : 60 }}
          >
            <p
              className="vid-in2 font-oswald font-semibold leading-none"
              style={{ fontSize: reel ? 76 : 62 }}
            >
              {t("videoBridgePrice")}
            </p>
            <p
              className="vid-in3 mt-4 font-oswald font-semibold leading-tight text-[#89B881]"
              style={{ fontSize: reel ? 40 : 32 }}
            >
              {t("videoBridgeLine")}
            </p>
          </div>
        )}

        {/* ── escenas ── */}
        {slide && (
          <>
            {/* avance tipo historias */}
            <div
              className={`absolute inset-x-6 flex gap-1.5 ${reel ? "top-[46px]" : "top-[18px]"}`}
            >
              {VIDEO_SLIDES.map((s, i) => (
                <span key={s.key} className="h-[3px] flex-1 overflow-hidden bg-white/25">
                  <span
                    className="block h-full bg-white"
                    style={{
                      width: i < step ? "100%" : "0%",
                      animation:
                        i === step ? `vidBar ${ms}ms linear forwards` : "none",
                    }}
                  />
                </span>
              ))}
            </div>


            {/* número, título y texto arriba; la escena llena el resto hasta el pie */}
            <div
              className="absolute inset-x-0 flex flex-col"
              style={reel ? { top: 122, bottom: 128 } : { top: 76, bottom: 40 }}
            >
              <div key={`t-${step}`} className="shrink-0 px-7">
                <div className="vid-in flex items-baseline gap-3">
                  <span
                    className="font-bold leading-none"
                    style={{
                      fontFamily: "var(--font-futura), sans-serif",
                      fontSize: reel ? 40 : 30,
                    }}
                  >
                    {String(step + 1).padStart(2, "0")}
                  </span>
                  <span className="text-lg font-bold text-white/50">
                    / {String(n).padStart(2, "0")}
                  </span>
                </div>
                <h2
                  className="vid-in2 mt-2 font-oswald font-semibold leading-[1.08] text-balance"
                  style={{ fontSize: reel ? 46 : 30 }}
                >
                  {title(slide.key)}
                </h2>
                <p
                  className={`vid-in3 mt-2 leading-snug text-white/90 ${reel ? "line-clamp-5" : "line-clamp-3"}`}
                  style={{ fontSize: reel ? 24 : 15 }}
                >
                  {t(`feature${slide.key}Desc`)}
                </p>
              </div>
              <div key={`v-${step}`} className="vid-in relative mt-4 min-h-0 flex-1">
                {slide.key === "4" ? (
                  <GlobilaDemo showHint={false} fit />
                ) : (
                  <FitScene>
                    <slide.Mock covers={covers} issue={issue} />
                  </FitScene>
                )}
              </div>
            </div>

            {/* pie: precio y dirección (reel: por encima de la zona que tapa Instagram) */}
            <div
              className={`absolute inset-x-7 flex items-center justify-between text-white/90 ${reel ? "top-[846px]" : "bottom-[14px]"}`}
              style={{ fontSize: reel ? 15 : 13 }}
            >
              <span className="font-semibold">{t("videoPrice")}</span>
              <span
                className="font-bold tracking-wide"
                style={{ fontFamily: "var(--font-futura), sans-serif" }}
              >
                {t("videoUrl")}
              </span>
            </div>
          </>
        )}

        {/* ── cierre: el DIGIabo en verde; después vuelve el rojo con el logo y
            la dirección corta (ila-web.de/abo → /order/abo) ── */}
        {step === n && (
          <>
            <div
              className={`absolute inset-x-0 top-0 flex flex-col justify-center ${reel ? "px-10" : "px-9"}`}
              style={{ height: reel ? 760 : 620 }}
            >
              <h2
                className="vid-in font-oswald font-semibold leading-[1.04] text-balance"
                style={{ fontSize: reel ? 46 : 38 }}
              >
                {t("videoIntroLine")}
              </h2>
              <div className="vid-in2 mt-7">
                <DigiAboMark glow={false} size="lg" prefix={t("heroCta")} />
              </div>
              <p
                className="vid-in3 mt-5 font-semibold leading-snug"
                style={{ fontSize: reel ? 20 : 17 }}
              >
                {t("videoOutroPrice")}
              </p>
            </div>
            <div className="vid-back absolute inset-0 z-10 bg-[#BD0E0D]">
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.06]"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(-55deg, #fff 0px, #fff 1px, transparent 1px, transparent 22px)",
                }}
              />
              <div
                className="absolute inset-x-0 flex flex-col items-center px-8 text-center"
                style={{ top: reel ? 230 : 110 }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={LOGO_SRC}
                  alt="ila"
                  className="vid-end-logo block"
                  style={{ width: reel ? 260 : 220 }}
                />
                <p
                  className="vid-end mt-10 font-semibold text-white/90"
                  style={{ fontSize: reel ? 20 : 17 }}
                >
                  {t("videoUrlLabel")}
                </p>
                <p
                  className="vid-end mt-1 font-bold tracking-wide"
                  style={{
                    fontFamily: "var(--font-futura), sans-serif",
                    fontSize: reel ? 38 : 32,
                  }}
                >
                  {t("videoUrl")}
                </p>
                <p
                  className="vid-end2 mt-5 inline-block border-2 border-white px-4 py-1.5 font-bold uppercase tracking-[0.14em]"
                  style={{ fontSize: reel ? 15 : 13 }}
                >
                  {t("videoLinkInBio")}
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
