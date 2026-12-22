"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FaTimes } from "react-icons/fa";

// Recorrido corto por controles REALES de una pantalla (primeros pasos del
// DIGIabo): modo lectura, PDF-Archiv, lector de PDF. Se muestra una vez por
// equipo (`seenKey`). Cada paso señala el elemento con `[attr="<paso>"]`
// dentro de `rootRef`; un paso cuyo elemento no está a la vista no existe
// (p. ej. el ancho del texto en el teléfono). Avanza cuando la persona USA
// ese control, o con "Weiter".
// El avance se guarda en sessionStorage al instante: si el control cambia de
// pantalla (abrir un Heft en el lector), al volver el recorrido sigue en el
// paso siguiente.
const BUBBLE_W = 250;

export default function StepTour({
  rootRef,
  attr,
  order,
  seenKey,
  titleKey,
  textPrefix,
  ready = true,
  // Altura del cartel. En una pantalla normal va por debajo del menú del móvil (z 70).
  layer = "z-[10000]",
}) {
  const t = useTranslations("firstSteps");
  const [steps, setSteps] = useState(null);
  const [idx, setIdx] = useState(0);
  const [pos, setPos] = useState(null); // { x, top, bottom }
  const atKey = `${seenKey}-at`;

  const finish = () => {
    try {
      localStorage.setItem(seenKey, "1");
      sessionStorage.removeItem(atKey);
    } catch {
      /* noop */
    }
    setSteps([]);
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  const goTo = (next, total) => {
    if (next >= total) return finishRef.current();
    try {
      sessionStorage.setItem(atKey, String(next));
    } catch {
      /* noop */
    }
    setIdx(next);
  };

  // ¿Ya lo vio? Si no, armar los pasos con lo que está a la vista (después de
  // un instante, para que la pantalla esté pintada).
  useEffect(() => {
    if (!ready) return;
    let seen = false;
    let at = 0;
    try {
      seen = localStorage.getItem(seenKey) === "1";
      at = Number(sessionStorage.getItem(atKey)) || 0;
    } catch {
      seen = true; // sin almacenamiento: no molestar en cada visita
    }
    if (seen) return;
    const id = setTimeout(() => {
      const root = rootRef.current;
      if (!root) return;
      const visible = (n) => n && n.getClientRects().length > 0;
      const found = order.filter((k) =>
        visible(root.querySelector(`[${attr}="${k}"]`)),
      );
      setSteps(found);
      setIdx(Math.min(at, Math.max(0, found.length - 1)));
    }, 700);
    return () => clearTimeout(id);
  }, [ready, rootRef, attr, order, seenKey, atKey]);

  const key = steps?.[idx];

  // resaltar el control del paso actual y seguir su posición
  useEffect(() => {
    if (!key) return;
    const el = rootRef.current?.querySelector(`[${attr}="${key}"]`);
    if (!el) return;
    el.classList.add("ila-tour-target");
    const r0 = el.getBoundingClientRect();
    if (r0.top < 0 || r0.bottom > window.innerHeight)
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    let raf = 0;
    const loop = () => {
      const r = el.getBoundingClientRect();
      const next = { x: r.left + r.width / 2, top: r.top, bottom: r.bottom };
      setPos((p) =>
        p && p.x === next.x && p.top === next.top && p.bottom === next.bottom
          ? p
          : next,
      );
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // usarlo de verdad = siguiente paso. Se guarda YA (el clic puede cambiar
    // de pantalla); en pantalla se avanza un momento después, para que se vea
    // el efecto (la letra crece, cambia el color…)
    const total = steps.length;
    const onUse = () => {
      try {
        if (idx + 1 >= total) localStorage.setItem(seenKey, "1");
        else sessionStorage.setItem(atKey, String(idx + 1));
      } catch {
        /* noop */
      }
      setTimeout(() => goTo(idx + 1, total), 450);
    };
    el.addEventListener("click", onUse);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("click", onUse);
      el.classList.remove("ila-tour-target");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, steps, idx, rootRef, attr]);

  if (!key || !pos) return null;

  const last = idx === steps.length - 1;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const left = Math.min(Math.max(10, pos.x - BUBBLE_W / 2), vw - BUBBLE_W - 10);
  const arrowX = Math.min(Math.max(14, pos.x - left), BUBBLE_W - 14);
  // debajo del control; arriba si no queda lugar abajo
  const above = pos.bottom > vh - 190;
  const placement = above
    ? { top: pos.top - 14, transform: "translateY(-100%)" }
    : { top: pos.bottom + 14 };

  return (
    <>
      <style>{`
        .ila-tour-target {
          outline: 2px solid #89B881;
          outline-offset: 3px;
          animation: ilaStepPulse 1.6s ease-out infinite;
        }
        @keyframes ilaStepPulse {
          0% { box-shadow: 0 0 0 0 rgba(137,184,129,0.75); }
          100% { box-shadow: 0 0 0 14px rgba(137,184,129,0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .ila-tour-target { animation: none; }
        }
      `}</style>
      <div
        role="dialog"
        aria-live="polite"
        className={`fixed ${layer} border-t-[3px] border-[#89B881] bg-gray-900 p-3.5 text-left text-white shadow-2xl`}
        style={{ left, width: BUBBLE_W, ...placement }}
      >
        <span
          aria-hidden
          className={`absolute h-3 w-3 rotate-45 bg-gray-900 ${
            above ? "-bottom-1.5" : "-top-1.5"
          }`}
          style={{ left: arrowX - 6 }}
        />
        <button
          type="button"
          onClick={finish}
          aria-label={t("reader_tour_skip")}
          title={t("reader_tour_skip")}
          className="absolute right-1.5 top-1.5 p-1 text-white/50 hover:text-white"
        >
          <FaTimes size={11} />
        </button>
        <p className="text-[10px] font-bold uppercase tracking-wider text-[#89B881]">
          {t(titleKey)} · {idx + 1}/{steps.length}
        </p>
        <p className="mt-1 pr-3 text-[13px] leading-snug">
          {t(`${textPrefix}${key}`)}
        </p>
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => goTo(idx + 1, steps.length)}
            className="bg-[#89B881] px-3 py-1 text-xs font-bold text-[#1f3a1a] hover:bg-[#9cc595]"
          >
            {last ? t("reader_tour_done") : t("reader_tour_next")}
          </button>
          {!last && (
            <button
              type="button"
              onClick={finish}
              className="text-xs text-white/60 hover:text-white"
            >
              {t("reader_tour_skip")}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
