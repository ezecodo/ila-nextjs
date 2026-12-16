"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { processDescriptionLinks } from "./components/AboForm/GiftSelector";

// Las Prämien de /order/abo, entre el hero y el formulario: un estante de
// tapas (libro, película… enteras, sin recortar). Tocar una la elige y el
// padre baja al formulario (`onChosen`); "Details" abre la reseña en una
// ventana de lectura (las descripciones son reseñas largas, no entran en una
// tarjeta). La elegida viaja en el pedido vía AboForm (`selectedGiftId`).
// Solo para los tipos con Prämie (PRAEMIE_TYPES); el padre decide.
/**
 * @param {{
 *   gifts: any[],
 *   value: string | null,
 *   onChange: (id: string | null) => void,
 *   onChosen?: () => void,
 * }} props
 */
export default function PraemiePicker({ gifts, value, onChange, onChosen }) {
  const t = useTranslations("abo");
  const locale = useLocale();
  const [detailId, setDetailId] = useState(null);

  const list = (gifts || []).filter((g) => g.isActive !== false);

  const es = (g) => locale === "es" && g.isTranslatedES;
  const nameOf = (g) => (es(g) && g.nameES) || g.name;
  const subtitleOf = (g) => (es(g) && g.subtitleES) || g.subtitle;
  const descriptionOf = (g) => (es(g) && g.descriptionES) || g.description;

  const choose = (id) => {
    const picking = value !== id;
    onChange(picking ? id : null);
    setDetailId(null);
    if (picking) onChosen?.();
  };

  if (list.length === 0) return null;
  const detail = list.find((g) => g.id === detailId);

  return (
    <section
      aria-labelledby="praemie-title"
      className="relative border-b border-gray-200 bg-gray-100 dark:border-gray-800 dark:bg-gray-900"
    >
      <span className="absolute inset-x-0 top-0 h-1 bg-[#BD0E0D]" />
      <div className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-10">
        <div className="text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#BD0E0D]">
            {t("giftSectionTitle")}
          </p>
          <h2
            id="praemie-title"
            className="mt-1 font-oswald text-[26px] font-semibold leading-tight text-gray-900 dark:text-gray-100 md:text-[34px]"
          >
            {t("praemieTitle")}
          </h2>
          <p className="mx-auto mt-1.5 max-w-xl text-sm leading-relaxed text-gray-600 dark:text-gray-300">
            {t("praemieIntro")}
          </p>
        </div>

        {/* El estante: móvil, una fila que se desliza; escritorio, centrada */}
        <div
          role="radiogroup"
          aria-labelledby="praemie-title"
          className="-mx-5 mt-7 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-3 md:mx-0 md:justify-center md:gap-8 md:overflow-visible md:px-0"
        >
          {list.map((g) => {
            const active = value === g.id;
            const dimmed = value && !active;
            return (
              <div
                key={g.id}
                className={`flex w-[132px] shrink-0 snap-start flex-col items-center transition-opacity duration-300 md:w-[150px] ${
                  dimmed ? "opacity-55 hover:opacity-100" : ""
                }`}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={nameOf(g)}
                  onClick={() => choose(g.id)}
                  className="group relative flex h-[180px] w-full items-end justify-center focus:outline-none md:h-[205px]"
                >
                  {/* sombra de apoyo */}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1 left-1/2 h-3 w-4/5 -translate-x-1/2 rounded-[50%] bg-black/30 blur-md transition-all duration-300 group-hover:w-3/5 group-hover:bg-black/20"
                  />
                  {g.imageUrl && (
                    <span
                      className={`relative block h-full w-full transition-transform duration-300 group-hover:-translate-y-2 ${
                        active ? "-translate-y-2" : ""
                      }`}
                    >
                      <Image
                        src={g.imageUrl}
                        alt=""
                        fill
                        sizes="150px"
                        className="object-contain object-bottom drop-shadow-[0_6px_10px_rgba(0,0,0,0.28)]"
                      />
                    </span>
                  )}
                  {active && (
                    <span className="absolute -right-1.5 -top-0.5 flex h-7 w-7 items-center justify-center bg-[#BD0E0D] text-sm font-black text-white shadow-md">
                      ✓
                    </span>
                  )}
                </button>
                {/* la elegida: raya roja en el estante */}
                <span
                  aria-hidden="true"
                  className={`mt-2.5 h-[3px] bg-[#BD0E0D] transition-all duration-300 ${
                    active ? "w-full" : "w-0"
                  }`}
                />
                <span
                  className={`mt-2 line-clamp-2 text-center text-[13px] font-bold leading-snug ${
                    active
                      ? "text-[#BD0E0D]"
                      : "text-gray-900 dark:text-gray-100"
                  }`}
                >
                  {nameOf(g)}
                </span>
                {descriptionOf(g) && (
                  <button
                    type="button"
                    onClick={() => setDetailId(g.id)}
                    className="mt-1 text-[12px] font-semibold text-gray-500 underline-offset-2 hover:text-[#BD0E0D] hover:underline dark:text-gray-400"
                  >
                    {t("praemieDetails")}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {detail && (
        <PraemieDetail
          gift={detail}
          name={nameOf(detail)}
          subtitle={subtitleOf(detail)}
          description={descriptionOf(detail)}
          active={value === detail.id}
          onChoose={() => choose(detail.id)}
          onClose={() => setDetailId(null)}
          t={t}
        />
      )}
    </section>
  );
}

// Ventana de lectura de una Prämie: tapa, título y la reseña con tipografía
// de lectura (no la letra chica de tarjeta)
function PraemieDetail({
  gift,
  name,
  subtitle,
  description,
  active,
  onChoose,
  onClose,
  t,
}) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 p-0 md:items-center md:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="praemie-detail-title"
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[88vh] w-full max-w-2xl flex-col bg-white shadow-2xl dark:bg-gray-900"
      >
        <span className="absolute inset-x-0 top-0 h-1 bg-[#BD0E0D]" />
        <button
          type="button"
          onClick={onClose}
          aria-label={t("praemieClose")}
          className="absolute right-2 top-3 z-10 flex h-9 w-9 items-center justify-center text-xl text-gray-500 hover:text-gray-900 dark:hover:text-white"
        >
          ✕
        </button>

        <div className="flex gap-5 border-b border-gray-100 p-5 pr-12 dark:border-gray-800 md:p-7 md:pr-14">
          {gift.imageUrl && (
            <div className="relative h-[120px] w-[84px] shrink-0 md:h-[150px] md:w-[105px]">
              <Image
                src={gift.imageUrl}
                alt=""
                fill
                sizes="105px"
                className="object-contain object-top drop-shadow-[0_6px_10px_rgba(0,0,0,0.25)]"
              />
            </div>
          )}
          <div className="min-w-0 self-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#BD0E0D]">
              {t("giftSectionTitle")}
            </p>
            <h3
              id="praemie-detail-title"
              className="mt-1 font-oswald text-2xl font-semibold leading-tight text-gray-900 text-balance dark:text-gray-100 md:text-[28px]"
            >
              {name}
            </h3>
            {subtitle && (
              <p className="mt-1.5 text-sm leading-snug text-gray-600 dark:text-gray-400">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div
          className="praemie-text flex-1 overflow-y-auto px-5 py-5 text-[15px] leading-[1.7] text-gray-800 dark:text-gray-200 md:px-7"
          dangerouslySetInnerHTML={{
            __html: processDescriptionLinks(description),
          }}
        />

        <div className="flex flex-col-reverse gap-2 border-t border-gray-100 p-4 dark:border-gray-800 sm:flex-row sm:justify-end md:px-7">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 border border-gray-300 px-5 text-sm font-bold text-gray-700 hover:border-gray-500 dark:border-gray-600 dark:text-gray-200"
          >
            {t("praemieClose")}
          </button>
          <button
            type="button"
            onClick={onChoose}
            className={`min-h-11 px-5 text-sm font-bold text-white ${
              active
                ? "bg-gray-500 hover:bg-gray-600"
                : "bg-[#BD0E0D] hover:bg-[#a50c0b]"
            }`}
          >
            {active ? t("praemieRemove") : t("praemiePick")}
          </button>
        </div>

        <style jsx>{`
          .praemie-text :global(p) {
            margin: 0 0 0.9em;
          }
          .praemie-text :global(p:last-child) {
            margin-bottom: 0;
          }
          .praemie-text :global(a) {
            color: #bd0e0d;
            text-decoration: underline;
            text-underline-offset: 2px;
          }
        `}</style>
      </div>
    </div>,
    document.body,
  );
}
