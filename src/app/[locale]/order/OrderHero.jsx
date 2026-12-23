"use client";

import { useEffect, useState } from "react";
import MagazineMockup from "../components/Editions/MagazineMockup.jsx";
import LatamMap from "../components/DigiAboOffer/LatamMap";

// Hero de las páginas de pedido (Abo, Einzelhefte, Digital-Abo), con la línea
// de la portada: bloque recto (sin onda), texto a la izquierda en Oswald,
// beneficios como lista con cuadradito (no pastillas) y el producto a la
// derecha. `tone`: "red" (marca madre: impreso) o "green" (Digital-Abo).
// Verde (Digital-Abo): capa encima del rojo que aparece con un fundido, así
// el hero puede pasar de un color al otro (página del Abo, según el tipo).
const GREEN = "linear-gradient(135deg, #46663f 0%, #2c4327 100%)";
const COVER_RATIO = 538 / 756; // ancho/alto de la tapa (como MagazineMockup)

/**
 * @param {{
 *   tone?: "red" | "green",
 *   kicker?: import("react").ReactNode,
 *   title: import("react").ReactNode,
 *   subtitle?: import("react").ReactNode,
 *   points?: string[],
 *   product?: import("react").ReactNode,
 *   stableHeight?: boolean,
 *   top?: import("react").ReactNode,
 *   cta?: import("react").ReactNode,
 *   panel?: boolean,
 *   compact?: boolean,
 * }} props
 */
export default function OrderHero({
  tone = "red",
  kicker,
  title,
  subtitle,
  points = [],
  product = null,
  // Alto mínimo fijo en escritorio: en la página del Abo el hero cambia de
  // contenido según el tipo elegido y, sin esto, las tarjetas de abajo se
  // moverían justo al hacer clic
  stableHeight = false,
  // Arriba de todo, dentro del bloque (selector de tipos en /order/abo): queda
  // fijo aunque el contenido de abajo cambie
  top = null,
  // Debajo de los beneficios (botón que lleva al formulario)
  cta = null,
  // Solo verde: el producto va en una tarjeta verde claro con el mapa y el
  // filete rojo (como el panel de texto del pase del Digital-Abo)
  panel = false,
  // Más bajo y, en el móvil, sin el producto (Einzelhefte: las tapas para
  // elegir están justo debajo)
  compact = false,
}) {
  const split = panel && tone === "green";
  return (
    // márgenes negativos: a todo el ancho, rompiendo el relleno de LayoutShell
    <div className="relative -mx-2 bg-[#BD0E0D] text-white sm:-mx-3 md:-mx-4 lg:-mx-6">
      <div
        aria-hidden="true"
        className={`absolute inset-0 overflow-hidden transition-opacity duration-300 ${tone === "green" ? "opacity-100" : "opacity-0"}`}
        style={{ background: GREEN }}
      >
        {/* la impronta del pase del Digital-Abo: trama diagonal, foco y viñeta */}
        <div
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(-55deg, #fff 0px, #fff 1px, transparent 1px, transparent 22px)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 30% 40%, rgba(255,255,255,0.12), transparent 60%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{ boxShadow: "inset 0 0 130px rgba(0,0,0,0.35)" }}
        />
      </div>
      {top && (
        <div className="relative mx-auto max-w-6xl px-5 pt-6 md:px-8 md:pt-8">
          {top}
        </div>
      )}
      <div
        className={`relative mx-auto flex max-w-6xl ${stableHeight ? "md:min-h-[420px]" : ""} flex-col gap-8 px-5 ${compact ? "py-6 md:py-8" : "py-10"} md:flex-row md:items-center md:justify-between md:gap-12 md:px-8 ${split ? "md:py-10" : compact ? "" : "md:py-14"}`}
      >
        <div className="min-w-0 max-w-2xl">
          {kicker && (
            <p className="mb-3 text-[13px] font-bold uppercase tracking-[0.14em] text-white/80">
              {kicker}
            </p>
          )}
          <h1
            className={`font-oswald text-[34px] font-semibold leading-[1.05] text-balance ${compact ? "md:text-[44px]" : "md:text-[54px]"}`}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="mt-3 max-w-xl text-base leading-snug text-white/85 md:text-lg">
              {subtitle}
            </p>
          )}
          {points.length > 0 && (
            <ul className="mt-6 space-y-2 border-t border-white/25 pt-5">
              {points.map((point) => (
                <li
                  key={point}
                  className="flex items-baseline gap-3 text-[15px] font-medium leading-snug md:text-base"
                >
                  <span
                    aria-hidden="true"
                    className="inline-block h-2 w-2 shrink-0 translate-y-[-1px] bg-white"
                  />
                  {point}
                </li>
              ))}
            </ul>
          )}
          {cta && <div className="mt-7">{cta}</div>}
        </div>
        {product && !split && (
          <div
            className={`shrink-0 justify-center md:justify-end ${compact ? "hidden md:flex" : "flex"}`}
          >
            {product}
          </div>
        )}
        {product && split && (
          // tarjeta verde claro del pase: mapa y filete rojo, contenida en la
          // columna (sin cortes a sangre)
          // tamaño mínimo: con un producto chico (la marca) no queda en un recorte
          <div className="relative flex shrink-0 items-center justify-center self-center overflow-hidden bg-[#89B881] p-5 shadow-[0_14px_36px_-14px_rgba(0,0,0,0.5)] sm:p-6 md:min-h-[240px] md:min-w-[340px]">
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1 bg-[#BD0E0D]"
            />
            <LatamMap />
            <div className="relative flex justify-center">{product}</div>
          </div>
        )}
      </div>
    </div>
  );
}

// Entrada de las tapas (HeroCovers con `animate`)
function CoverInStyle() {
  return (
    <style>{`
          .hero-cover-in {
            animation: heroCoverIn 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
          }
          @keyframes heroCoverIn {
            from {
              opacity: 0;
              transform: translateX(90px) rotate(4deg);
            }
            to {
              opacity: 1;
              transform: none;
            }
          }
          @media (prefers-reduced-motion: reduce) {
            .hero-cover-in {
              animation: none;
            }
          }
        `}</style>
  );
}

// Tapas como revistas físicas: una sola (Abo), o varias superpuestas en
// abanico, la más reciente adelante (Einzelhefte: 3; Normalabo: las 10 que
// llegan en un año). El abanico se aprieta para no pasar de `maxWidth`
// (`maxWidthMobile` en pantallas chicas).
/**
 * @param {{
 *   covers?: { src: string, issue?: string, alt?: string }[],
 *   width?: number,
 *   max?: number,
 *   maxWidth?: number,
 *   maxWidthMobile?: number,
 *   spread?: number,
 *   wideFrom?: number,
 *   animate?: boolean,
 * }} props
 */
export function HeroCovers({
  covers = [],
  width = 190,
  max = 3,
  maxWidth = 330,
  // en el móvil el abanico va debajo del texto: más apretado, para que entre
  maxWidthMobile = 330,
  // cuánto asoma cada tapa, en proporción al ancho (pocas tapas: más abierto)
  spread = 0.42,
  // desde qué ancho de pantalla vale `maxWidth` (antes, `maxWidthMobile`)
  wideFrom = 768,
  // las tapas entran de a una desde la derecha y se apilan (de atrás hacia
  // adelante). Para repetirla al cambiar de Abo, el padre cambia la `key`.
  animate = false,
}) {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${wideFrom}px)`);
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [wideFrom]);
  const limit = wide ? maxWidth : Math.min(maxWidth, maxWidthMobile);
  const shown = covers.filter((c) => c?.src).slice(0, max);
  if (shown.length === 0) return null;
  if (shown.length === 1) {
    return (
      <div className={animate ? "hero-cover-in" : undefined}>
        <MagazineMockup
          cover={shown[0].src}
          issue={shown[0].issue}
          alt={shown[0].alt}
          width={width}
        />
        {animate && <CoverInStyle />}
      </div>
    );
  }
  const n = shown.length;
  const height = Math.round(width / COVER_RATIO);
  const step = Math.round(Math.min(width * spread, (limit - width) / (n - 1)));
  // las de atrás, apenas más abajo (muchas tapas: casi sin escalón)
  const drop = n > 3 ? 3 : 10;
  // ~60 ms entre tapas: las 10 del Abo entran en menos de un segundo
  const stagger = Math.min(90, Math.round(560 / n));
  return (
    <div
      className="relative"
      style={{
        width: width + step * (n - 1),
        height: height + drop * (n - 1),
      }}
    >
      {[...shown].reverse().map((c, i) => {
        const fromFront = n - 1 - i; // 0 = la más reciente (adelante)
        return (
          <div
            key={c.src}
            className={`absolute ${animate ? "hero-cover-in" : ""}`}
            style={{
              left: step * i,
              top: fromFront * drop,
              zIndex: i,
              ...(animate ? { animationDelay: `${i * stagger}ms` } : {}),
            }}
          >
            <MagazineMockup
              cover={c.src}
              issue={c.issue}
              alt={c.alt}
              width={width}
              shadow={fromFront === 0}
            />
          </div>
        );
      })}
      {animate && <CoverInStyle />}
    </div>
  );
}
