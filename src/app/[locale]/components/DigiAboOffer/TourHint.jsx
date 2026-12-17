"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { FaTimes } from "react-icons/fa";

// Resaltado de un botón real del artículo, para los "Erste Schritte" del
// DIGIabo. La Übersicht enlaza al artículo con ?tour=listen|reader|favorite;
// acá se busca el botón VISIBLE con data-tour="…" (ShareBar de escritorio o la
// barra de abajo del móvil; "Artikel merken" en la cabecera), se le pone un
// pulso verde y un globito al lado. Se va al tocar el botón o "Verstanden".
// No hace nada sin ?tour, ni si el botón no aparece (p. ej. escuchar apagado).
const TOURS = ["listen", "reader", "favorite"];
const BUBBLE_W = 260;

export default function TourHint() {
  const t = useTranslations("firstSteps");
  const [tour, setTour] = useState(null);
  const [pos, setPos] = useState(null); // { place, x, y }
  const finishRef = useRef(() => {});

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("tour");
    if (TOURS.includes(q)) setTour(q);
  }, []);

  useEffect(() => {
    if (!tour) return;
    let alive = true;
    let raf = 0;
    let el = null;
    const started = Date.now();

    const finish = () => {
      if (!alive) return;
      alive = false;
      cancelAnimationFrame(raf);
      el?.classList.remove("ila-tour-target");
      setTour(null);
      setPos(null);
      // sacar ?tour de la dirección (que no vuelva a salir al recargar)
      const url = new URL(window.location.href);
      url.searchParams.delete("tour");
      window.history.replaceState(window.history.state, "", url);
    };
    finishRef.current = finish;

    const visible = (n) =>
      n.getClientRects().length > 0 &&
      getComputedStyle(n).visibility !== "hidden";
    const find = () =>
      [...document.querySelectorAll(`[data-tour="${tour}"]`)].find(visible);

    const loop = () => {
      if (!alive) return;
      if (!el || !el.isConnected || !visible(el)) {
        el?.classList.remove("ila-tour-target");
        el = find() || null;
        if (el) {
          el.classList.add("ila-tour-target");
          el.addEventListener("click", finish, { once: true });
          const r = el.getBoundingClientRect();
          if (r.top < 0 || r.bottom > window.innerHeight)
            el.scrollIntoView({ block: "center", behavior: "smooth" });
        } else if (Date.now() - started > 12000) {
          // el botón no llegó (función apagada, sin permiso…): nada que mostrar
          return finish();
        }
      }
      if (el) {
        const r = el.getBoundingClientRect();
        const vh = window.innerHeight;
        const next =
          r.bottom > vh - 110
            ? { place: "above", x: r.left + r.width / 2, y: r.top }
            : r.left < 90
              ? { place: "right", x: r.right, y: r.top + r.height / 2 }
              : { place: "below", x: r.left + r.width / 2, y: r.bottom };
        setPos((p) =>
          p &&
          p.place === next.place &&
          Math.abs(p.x - next.x) < 0.5 &&
          Math.abs(p.y - next.y) < 0.5
            ? p
            : next,
        );
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      el?.removeEventListener("click", finish);
      el?.classList.remove("ila-tour-target");
    };
  }, [tour]);

  if (!tour || !pos || typeof document === "undefined") return null;

  // globito: al costado (barra lateral de escritorio), arriba (barra de abajo
  // del móvil) o debajo (cabecera); siempre dentro de la pantalla
  const vw = window.innerWidth;
  const GAP = 14;
  let style;
  let arrow;
  if (pos.place === "right") {
    style = { left: pos.x + GAP, top: pos.y, transform: "translateY(-50%)" };
    arrow = "left-[-6px] top-1/2 -translate-y-1/2";
  } else {
    const left = Math.min(
      Math.max(12, pos.x - BUBBLE_W / 2),
      vw - BUBBLE_W - 12,
    );
    const arrowX = Math.min(Math.max(16, pos.x - left), BUBBLE_W - 16);
    style =
      pos.place === "above"
        ? { left, top: pos.y - GAP, transform: "translateY(-100%)" }
        : { left, top: pos.y + GAP };
    arrow = `${pos.place === "above" ? "bottom-[-6px]" : "top-[-6px]"}`;
    style["--arrow-x"] = `${arrowX}px`;
  }

  return createPortal(
    <>
      <style>{`
        .ila-tour-target {
          outline: 2px solid #89B881;
          outline-offset: 3px;
          animation: ilaTourPulse 1.6s ease-out infinite;
        }
        @keyframes ilaTourPulse {
          0% { box-shadow: 0 0 0 0 rgba(137,184,129,0.75); }
          100% { box-shadow: 0 0 0 16px rgba(137,184,129,0); }
        }
        @keyframes ilaTourIn {
          from { opacity: 0; } to { opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ila-tour-target { animation: none; }
        }
      `}</style>
      <div
        role="dialog"
        aria-live="polite"
        className="fixed z-[80] border-t-[3px] border-[#89B881] bg-gray-900 p-3.5 text-white shadow-2xl"
        style={{
          ...style,
          width: BUBBLE_W,
          animation: "ilaTourIn .3s ease-out",
        }}
      >
        <span
          aria-hidden
          className={`absolute h-3 w-3 rotate-45 bg-gray-900 ${arrow}`}
          style={
            pos.place === "right"
              ? undefined
              : { left: "calc(var(--arrow-x) - 6px)" }
          }
        />
        <button
          type="button"
          onClick={() => finishRef.current()}
          aria-label={t("tour_ok")}
          className="absolute right-1.5 top-1.5 p-1 text-white/50 hover:text-white"
        >
          <FaTimes size={11} />
        </button>
        <p className="pr-4 text-[13px] leading-snug">{t(`tour_${tour}`)}</p>
        <button
          type="button"
          onClick={() => finishRef.current()}
          className="mt-2.5 bg-[#89B881] px-3 py-1 text-xs font-bold text-[#1f3a1a] hover:bg-[#9cc595]"
        >
          {t("tour_ok")}
        </button>
      </div>
    </>,
    document.body,
  );
}
