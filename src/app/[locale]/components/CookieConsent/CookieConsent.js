"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { onCookieSettingsOpen, readChoice, saveChoice } from "./cookieChoice";

// Barra al pie que no bloquea la lectura. Los dos botones pesan lo mismo a
// propósito: rechazar tiene que ser tan fácil como aceptar.
export default function CookieConsent() {
  const t = useTranslations("cookie");
  const [isOpen, setIsOpen] = useState(false);
  const barRef = useRef(null);

  useEffect(() => {
    // ?preview=1 = vista previa dentro del panel (módulo de links): sin aviso.
    const preview =
      new URLSearchParams(window.location.search).get("preview") === "1";
    if (!readChoice() && !preview) setIsOpen(true);
    return onCookieSettingsOpen(() => {
      setIsOpen(true);
      // Abierta desde el pie: llevar el foco a la barra
      requestAnimationFrame(() => barRef.current?.focus());
    });
  }, []);

  // Deja lugar al final de la página, para que la barra no tape el pie
  useEffect(() => {
    const bar = barRef.current;
    if (!isOpen || !bar) return;
    const observer = new ResizeObserver(() => {
      document.body.style.paddingBottom = `${bar.offsetHeight}px`;
    });
    observer.observe(bar);
    return () => {
      observer.disconnect();
      document.body.style.paddingBottom = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const choose = (accepted) => {
    setIsOpen(false);
    saveChoice(accepted);
  };
  const button =
    "min-h-12 flex-1 px-2 text-[14px] font-bold leading-tight min-[400px]:px-4 min-[400px]:text-[15px] text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BD0E0D] sm:px-6 lg:flex-none lg:min-w-[190px]";

  return (
    <section
      ref={barRef}
      tabIndex={-1}
      aria-labelledby="cookie-title"
      className="fixed inset-x-0 bottom-0 z-[75] border-t-2 border-[#BD0E0D] bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(0,0,0,0.18)] outline-none motion-safe:animate-[cookie-in_350ms_ease-out] dark:bg-gray-900"
    >
      <div className="mx-auto flex max-w-[1800px] flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10 lg:px-8 lg:py-5">
        <div className="max-w-3xl">
          <h2
            id="cookie-title"
            className="text-[17px] font-bold leading-snug text-gray-900 dark:text-gray-100"
          >
            {t("title")}
          </h2>
          <p className="mt-1 text-[14px] leading-relaxed text-gray-700 dark:text-gray-300">
            {t("message")}{" "}
            <Link
              href="/about/privacy"
              className="whitespace-nowrap font-semibold text-[#BD0E0D] underline underline-offset-2 hover:text-[#8f0a09] dark:text-white dark:hover:text-gray-300"
            >
              {t("moreInfo")}
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 gap-3">
          <button
            type="button"
            onClick={() => choose(false)}
            className={`${button} bg-gray-900 hover:bg-black dark:bg-gray-700 dark:hover:bg-gray-600`}
          >
            {t("reject")}
          </button>
          <button
            type="button"
            onClick={() => choose(true)}
            className={`${button} bg-[#BD0E0D] hover:bg-[#a50c0b]`}
          >
            {t("accept")}
          </button>
        </div>
      </div>
    </section>
  );
}
