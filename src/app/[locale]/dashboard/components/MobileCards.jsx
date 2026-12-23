"use client";

import { useTranslations } from "next-intl";
import { FaCheck, FaChevronRight, FaEnvelope, FaPhone } from "react-icons/fa";
import { badgeDone, badgeNew } from "./dashStyles";

// Piezas de las listas del panel en el móvil (en escritorio siguen las tablas).

/** Neu (rojo lleno) o Bearbeitet (verde claro con tilde). */
export function StatusBadge({ isNew }) {
  const t = useTranslations("mobileCards");
  if (isNew) return <span className={badgeNew}>{t("new")}</span>;
  return (
    <span className={badgeDone}>
      <FaCheck aria-hidden size={10} />
      {t("done")}
    </span>
  );
}

/** Fila de una lista: se toca entera y abre el detalle. */
export function MobileCard({ title, date, isNew, busy, onOpen, children }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={busy}
      aria-busy={busy}
      className={`flex w-full items-center gap-3 border border-gray-200 bg-white p-4 text-left active:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 ${
        isNew ? "shadow-[inset_4px_0_0_#BD0E0D]" : ""
      } ${busy ? "opacity-60" : ""}`}
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 break-words text-[16px] font-bold leading-snug text-gray-900 dark:text-gray-100">
            {title}
          </span>
          <span className="shrink-0 text-[13px] text-gray-600 dark:text-gray-400">
            {date}
          </span>
        </span>
        <span className="mt-1 block text-[14px] leading-snug text-gray-700 dark:text-gray-300">
          {children}
        </span>
        {isNew !== undefined && (
          <span className="mt-2 block">
            <StatusBadge isNew={isNew} />
          </span>
        )}
      </span>
      <FaChevronRight
        aria-hidden
        size={13}
        className="shrink-0 text-gray-400"
      />
    </button>
  );
}

/** Escribir o llamar a la persona, desde el detalle. */
export function MobileContact({ email, phone }) {
  const t = useTranslations("mobileCards");
  const link =
    "flex min-h-[44px] flex-1 items-center justify-center gap-2 border border-gray-300 text-[14px] font-semibold text-gray-800 active:bg-gray-100 dark:border-gray-600 dark:text-gray-100";
  return (
    <div className="mb-5 flex gap-2 md:hidden">
      <a href={`mailto:${email}`} className={link}>
        <FaEnvelope aria-hidden size={14} />
        {t("write")}
      </a>
      {phone && (
        <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={link}>
          <FaPhone aria-hidden size={13} />
          {t("call")}
        </a>
      )}
    </div>
  );
}
