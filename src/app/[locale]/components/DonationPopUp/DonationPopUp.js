"use client";

import { useState, useEffect } from "react";
import { Dialog } from "@headlessui/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { FaHeart, FaTimes } from "react-icons/fa";

// Ventana de Spenden en los artículos. Estética de la web nueva: rectángulos,
// rojo de marca #BD0E0D, títulos en Oswald, sin fondo de tapas (eran 20
// portadas que bajaban solo para esto), sin ondas ni esquinas redondeadas.
// En el móvil sale abajo, como hoja; en la computadora, centrada.
// Cuándo aparece (a los 3 s, una vez por artículo y sesión) no se tocó:
// cambiarlo está pendiente de hablarlo con el equipo.
export default function DonationPopup({ articleId }) {
  const [isOpen, setIsOpen] = useState(false);
  const t = useTranslations("donationPopup");

  useEffect(() => {
    if (!articleId) return;

    const seenArticles =
      JSON.parse(sessionStorage.getItem("seenArticles")) || [];

    if (!seenArticles.includes(articleId)) {
      const timer = setTimeout(() => {
        setIsOpen(true);
        seenArticles.push(articleId);
        sessionStorage.setItem("seenArticles", JSON.stringify(seenArticles));
      }, 3000);

      return () => clearTimeout(timer);
    }
  }, [articleId]);

  const close = () => setIsOpen(false);

  const stats = [
    ["50", t("years")],
    ["10×", t("yearly")],
    ["100 %", t("independent")],
  ];

  return (
    <Dialog
      open={isOpen}
      onClose={close}
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
    >
      <div
        className="fixed inset-0 bg-black/50 motion-safe:animate-fadeIn"
        aria-hidden="true"
      />

      <Dialog.Panel className="relative w-full max-w-[440px] bg-white shadow-2xl motion-safe:animate-scaleIn dark:bg-gray-900">
        {/* Cabecera roja, plana */}
        <div className="relative bg-[#BD0E0D] px-6 pb-6 pt-5 text-white">
          <div className="flex items-start justify-between gap-4">
            <span
              aria-hidden="true"
              className="inline-flex h-11 w-11 items-center justify-center bg-white text-[26px] font-bold leading-none text-[#BD0E0D]"
              style={{
                fontFamily:
                  "var(--font-futura), 'Futura PT', Futura, sans-serif",
              }}
            >
              ila
            </span>
            <button
              type="button"
              onClick={close}
              aria-label={t("close")}
              className="-mr-2 -mt-1 flex h-10 w-10 items-center justify-center text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <FaTimes aria-hidden="true" size={16} />
            </button>
          </div>
          <Dialog.Title className="mt-4 font-oswald text-[28px] font-semibold leading-[1.1] text-balance">
            {t("title")}
          </Dialog.Title>
          <p className="mt-1 text-[15px] italic text-white/85">
            {t("subtitle")}
          </p>
        </div>

        <div className="px-6 pb-6 pt-5">
          {/* Tres datos, en fila */}
          <dl className="grid grid-cols-3 border-y border-gray-200 dark:border-gray-700">
            {stats.map(([num, label], i) => (
              <div
                key={label}
                className={`flex flex-col items-center py-3 ${i > 0 ? "border-l border-gray-200 dark:border-gray-700" : ""}`}
              >
                <dt className="sr-only">{label}</dt>
                <dd className="font-oswald text-[24px] font-semibold leading-none text-[#BD0E0D] dark:text-[#e2554f]">
                  {num}
                </dd>
                <dd
                  aria-hidden="true"
                  className="mt-1 text-[11px] font-bold uppercase tracking-[0.1em] text-gray-500 dark:text-gray-400"
                >
                  {label}
                </dd>
              </div>
            ))}
          </dl>

          <p className="mt-5 text-lg font-bold leading-snug text-gray-900 dark:text-gray-100">
            {t("description")}
          </p>

          <Link
            href="/support/donations"
            onClick={close}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2.5 bg-[#BD0E0D] px-5 text-base font-bold text-white transition-colors hover:bg-[#a50c0b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BD0E0D]"
          >
            <FaHeart aria-hidden="true" className="h-4 w-4" />
            {t("donateButton")}
          </Link>

          <p className="mt-3 text-center text-[12px] leading-snug text-gray-500 dark:text-gray-400">
            {t("trustMessage")}
          </p>
        </div>
      </Dialog.Panel>
    </Dialog>
  );
}
