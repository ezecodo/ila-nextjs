"use client";

import { useEffect, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { FaChevronUp, FaTimes } from "react-icons/fa";
import { formatEuro, type Estimate } from "./pricing";

// Móvil y tablet: barra con cantidad y total; al tocarla sube el pedido.
export default function MobileOrderBar({
  sums,
  open,
  setOpen,
  onContinue,
  atForm,
  children,
}: {
  sums: Estimate;
  open: boolean;
  setOpen: (open: boolean) => void;
  onContinue: () => void;
  atForm: boolean; // con el formulario a la vista, "Weiter" ya no lleva a nada
  children: ReactNode;
}) {
  const t = useTranslations("heftOrder");
  const locale = useLocale();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  if (sums.count === 0 && !open) return null;

  return (
    <div className="lg:hidden">
      {open && (
        <div
          className="fixed inset-0 z-[80] flex flex-col justify-end bg-black/50"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("summaryTitle")}
            onClick={(e) => e.stopPropagation()}
            className="mx-auto flex max-h-[85dvh] w-full max-w-xl flex-col bg-white pb-[env(safe-area-inset-bottom)] duration-200 animate-in slide-in-from-bottom dark:bg-gray-900"
          >
            <div className="flex shrink-0 items-center justify-between border-t-4 border-[#BD0E0D] pl-5 pr-2">
              <h2 className="font-oswald text-xl font-semibold text-gray-900 dark:text-gray-100">
                {t("summaryTitle")}
              </h2>
              <button
                type="button"
                autoFocus
                onClick={() => setOpen(false)}
                aria-label={t("close")}
                className="flex h-12 w-12 items-center justify-center text-gray-500 dark:text-gray-300"
              >
                <FaTimes size={18} aria-hidden="true" />
              </button>
            </div>
            {children}
          </div>
        </div>
      )}
      <div className="fixed inset-x-0 bottom-0 z-50 bg-[#BD0E0D] pb-[env(safe-area-inset-bottom)] text-white shadow-[0_-4px_16px_rgba(0,0,0,0.25)]">
        <div className="mx-auto flex max-w-3xl items-center gap-3 py-2 pl-4 pr-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-expanded={open}
            className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left"
          >
            <FaChevronUp size={13} aria-hidden="true" className="shrink-0" />
            <span className="min-w-0 leading-tight">
              <span className="block text-[15px] font-bold tabular-nums">
                {t("count", { count: sums.count })}
                {sums.total !== null && ` · ${formatEuro(sums.total, locale)}`}
              </span>
              <span className="block truncate text-xs text-white/85">
                {sums.offerMissing > 0
                  ? t("offerMissingShort", { count: sums.offerMissing })
                  : t("showOrder")}
              </span>
            </span>
          </button>
          {!atForm && sums.offerMissing === 0 && (
            <button
              type="button"
              onClick={onContinue}
              className="h-12 shrink-0 bg-white px-5 text-[15px] font-bold text-[#BD0E0D]"
            >
              {t("continueShort")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
