"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FaChevronLeft, FaChevronRight } from "react-icons/fa";
import { useSwipeHint } from "@/app/[locale]/components/Editions/useSwipeHint";
import QuietSectionHeader from "@/app/[locale]/components/SectionsHeader/QuietSectionHeader";

// Marco común de las filas de la portada (artículos y libros): cabecera de
// sección (QuietSectionHeader "chip"), contador "1–4 von 23" y flechas cuadradas
// (desde md); debajo, desplazamiento horizontal nativo con encaje por tarjeta
// (trackpad, dedo, teclado). La última tarjeta visible se asoma cortada: esa
// es la señal de "hay más", sin puntitos. Cada fila decide el ancho de sus
// tarjetas con `itemClassName`.
export default function RailFrame({
  title,
  items,
  getKey = (item) => item.id,
  renderItem,
  itemClassName,
  singleClassName = "w-full max-w-[400px]",
  className = "",
}) {
  const t = useTranslations("carouselRail");
  const trackRef = useRef(null);
  const swipeHintRef = useSwipeHint("rail"); // solo teléfono: no hay flechas
  const [pos, setPos] = useState({
    from: 1,
    to: 1,
    atStart: true,
    atEnd: true,
  });

  // Ancho de un paso (tarjeta + hueco) y cuántas tarjetas enteras entran.
  const measure = useCallback(() => {
    const el = trackRef.current;
    const first = el?.firstElementChild;
    if (!el || !first) return null;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    const step = first.getBoundingClientRect().width + gap;
    const visible = Math.max(1, Math.floor((el.clientWidth + gap + 1) / step));
    return { el, step, visible };
  }, []);

  const update = useCallback(() => {
    const m = measure();
    if (!m) return;
    const { el, step, visible } = m;
    const total = el.children.length;
    const atStart = el.scrollLeft <= 2;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    const from = Math.min(total, Math.round(el.scrollLeft / step) + 1);
    const to = atEnd ? total : Math.min(total, from + visible - 1);
    setPos((p) =>
      p.from === from &&
      p.to === to &&
      p.atStart === atStart &&
      p.atEnd === atEnd
        ? p
        : { from, to, atStart, atEnd },
    );
  }, [measure]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(onScroll);
    ro.observe(el);
    update();
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", onScroll);
      ro.disconnect();
    };
  }, [items, update]);

  const go = (dir) => {
    const m = measure();
    if (!m) return;
    m.el.scrollBy({ left: dir * m.visible * m.step, behavior: "smooth" });
  };

  const single = items.length === 1;
  const scrollable = !(pos.atStart && pos.atEnd);

  return (
    <section
      ref={swipeHintRef}
      className={`relative mx-auto w-full max-w-[1800px] sm:px-6 lg:px-4 ${className}`}
    >
      {/* Misma cabecera que Aktuelles / Veranstaltungen; las flechas van debajo
          de la línea, en el renglón del título, que les deja lugar */}
      <div className="relative mb-5 md:min-h-[46px]">
        {title ? (
          <QuietSectionHeader
            variant="chip"
            title={title}
            className={scrollable ? "md:[&_h2]:max-w-[calc(100%-240px)]" : ""}
          />
        ) : (
          <span
            aria-hidden="true"
            className="block border-t-2 border-[#BD0E0D]"
          />
        )}
        {scrollable && (
          <div className="absolute right-0 top-2.5 hidden items-center gap-1.5 md:flex">
            <span
              className="mr-2 text-xs font-semibold tabular-nums text-gray-500 dark:text-gray-400"
              aria-live="polite"
            >
              {t("position", {
                from: pos.from,
                to: pos.to,
                total: items.length,
              })}
            </span>
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={pos.atStart}
              aria-label={t("prev")}
              className="flex h-9 w-9 items-center justify-center bg-[#BD0E0D] text-white transition-colors hover:bg-[#9d0b0a] disabled:cursor-default disabled:bg-gray-200 disabled:text-gray-400 dark:disabled:bg-gray-700"
            >
              <FaChevronLeft size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={pos.atEnd}
              aria-label={t("next")}
              className="flex h-9 w-9 items-center justify-center bg-[#BD0E0D] text-white transition-colors hover:bg-[#9d0b0a] disabled:cursor-default disabled:bg-gray-200 disabled:text-gray-400 dark:disabled:bg-gray-700"
            >
              <FaChevronRight size={13} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <ul
        ref={trackRef}
        className="flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label={title || undefined}
      >
        {items.map((item) => (
          <li
            key={getKey(item)}
            className={`shrink-0 snap-start ${
              single ? singleClassName : itemClassName
            }`}
          >
            {renderItem(item)}
          </li>
        ))}
      </ul>
    </section>
  );
}
