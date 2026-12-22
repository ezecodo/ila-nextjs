"use client";

import { useLayoutEffect, useRef } from "react";

// 0–9 y otra vez 0, para que el paso de 9 a 0 no tenga corte
const STRIP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Una cifra. En reposo se ve el texto normal; al cambiar, una tira de 0–9 rueda
// hasta su lugar como en un cuentakilómetros. `value` es el número entero hasta
// esa cifra (501 → 5, 50, 501): así solo ruedan las que cambian.
function RollingDigit({ value, duration, animate }) {
  const digitRef = useRef(null);
  const stripRef = useRef(null);
  const posRef = useRef(value); // por dónde va: si se interrumpe, sigue de ahí

  useLayoutEffect(() => {
    const digit = digitRef.current;
    const strip = stripRef.current;
    const settle = () => {
      posRef.current = value;
      strip.style.visibility = "hidden";
      digit.style.visibility = "";
    };

    // offsetParent null = oculto (escritorio)
    if (!animate || !digit.offsetParent || reducedMotion()) {
      settle();
      return;
    }
    let from = posRef.current;
    if (from === value) return;
    // Salto largo: como mucho una vuelta y pico, en la misma dirección
    const diff = value - from;
    if (Math.abs(diff) > 20) {
      from = value - Math.sign(diff) * (10 + (Math.abs(diff) % 10));
    }

    const draw = (pos) => {
      posRef.current = pos;
      const cell = ((pos % 10) + 10) % 10;
      strip.style.transform = `translateY(${(-cell * 100) / STRIP.length}%)`;
    };
    draw(from);
    digit.style.visibility = "hidden";
    strip.style.visibility = "visible";

    let frame;
    let last;
    let elapsed = 0;
    // Al cambiar de Heft la página trabaja mucho y puede trabarse un instante:
    // ese tiempo no se descuenta, si no la animación se saltaría entera.
    const tick = (now) => {
      elapsed += Math.min(32, now - (last ?? now));
      last = now;
      const x = Math.min(1, elapsed / duration);
      if (x === 1) return settle();
      draw(from + (value - from) * easeOut(x));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // Solo cuando cambia la cifra: `animate` y `duration` llegan con ella
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <span className="relative inline-block">
      <span ref={digitRef}>{value % 10}</span>
      <span
        ref={stripRef}
        className="invisible absolute inset-x-0 top-0 flex flex-col items-center"
      >
        {STRIP.map((n, i) => (
          <span key={i} className="h-[1em]">
            {n}
          </span>
        ))}
      </span>
    </span>
  );
}

function RollingNumber({ value, duration, animate }) {
  const length = String(value).length;
  return (
    <span
      aria-hidden="true"
      data-dossier-number
      className="inline-block h-[1em] overflow-hidden whitespace-nowrap align-top leading-none"
    >
      {Array.from({ length }, (_, i) => {
        const place = length - 1 - i;
        return (
          <RollingDigit
            key={place}
            value={Math.floor(value / 10 ** place)}
            duration={duration}
            animate={animate}
          />
        );
      })}
    </span>
  );
}

// Al vecino, corto; en un salto largo, el doble como máximo
const rollDuration = (from, to) =>
  350 + Math.min(10, Math.max(0, Math.abs(to - from) - 1)) * 35;

/** Solo el número (selector de escritorio). */
export function DossierNumber({ number, animate }) {
  const shownRef = useRef(number);
  const duration = rollDuration(shownRef.current, number);
  useLayoutEffect(() => {
    shownRef.current = number;
  }, [number]);
  return (
    <>
      <span className="sr-only">{number}</span>
      <RollingNumber value={number} duration={duration} animate={animate} />
    </>
  );
}

/**
 * Número y fecha del Heft en el selector del móvil. Al cambiar de Heft, número
 * y año ruedan hasta el nuevo y el mes entra en la misma dirección (hacia un
 * Heft más nuevo, desde abajo). `animate` = false: cambia sin moverse.
 */
export default function DossierDial({ number, date, locale, label, animate }) {
  const monthRef = useRef(null);
  const shownRef = useRef(number);
  const duration = rollDuration(shownRef.current, number);

  const published = date ? new Date(date) : null;
  // Solo el mes, con la abreviatura de la fecha completa ("Sept.", no "Sep")
  const month = published
    ?.toLocaleDateString(locale === "es" ? "es-ES" : "de-DE", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    })
    .replace(/\s*\d{4}$/, "")
    .replace(/^\w/, (c) => c.toUpperCase());

  useLayoutEffect(() => {
    const newer = number > shownRef.current;
    const changed = number !== shownRef.current;
    shownRef.current = number;
    const el = monthRef.current;
    if (!changed || !animate || !el?.offsetParent || reducedMotion()) return;
    const entering = el.animate(
      [
        { transform: `translateY(${newer ? 100 : -100}%)`, opacity: 0 },
        { transform: "translateY(0)", opacity: 1 },
      ],
      { duration, easing: EASE },
    );
    return () => entering.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [number]);

  return (
    <span className="flex min-w-0 items-center gap-1.5 min-[380px]:gap-2">
      <span className="shrink-0 font-futura text-[1.9rem] font-extrabold leading-[0.8] tabular-nums min-[380px]:text-[2.1rem]">
        <span className="sr-only">
          {label} {number}
        </span>
        <RollingNumber value={number} duration={duration} animate={animate} />
      </span>
      {published && (
        <span className="flex min-w-0 flex-col border-l border-white/40 pl-1.5 text-left leading-[1.15] min-[380px]:pl-2">
          <span className="truncate text-[11px] font-bold uppercase tracking-[0.06em] text-white min-[380px]:text-[12px]">
            <span ref={monthRef} className="inline-block">
              {month}
            </span>
          </span>
          <span className="text-[12px] font-medium text-white/80 tabular-nums min-[380px]:text-[13px]">
            <span className="sr-only">{published.getUTCFullYear()}</span>
            <RollingNumber
              value={published.getUTCFullYear()}
              duration={duration}
              animate={animate}
            />
          </span>
        </span>
      )}
    </span>
  );
}
