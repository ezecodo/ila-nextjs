"use client";

import { useTranslations } from "next-intl";
import { FaMinus, FaPlus } from "react-icons/fa";

// "− 1 +" de la tarjeta (ancho completo) y del resumen (compacto)
export default function QtyStepper({
  qty,
  number,
  onChange,
  compact = false,
  lessDisabled = false,
  moreDisabled = false,
}: {
  qty: number;
  number: number;
  onChange: (delta: number) => void;
  compact?: boolean;
  lessDisabled?: boolean;
  moreDisabled?: boolean;
}) {
  const t = useTranslations("heftOrder");
  const button = compact
    ? "h-9 w-9 text-[#BD0E0D] hover:bg-red-50 dark:text-red-400 dark:hover:bg-gray-800"
    : "h-11 w-11 bg-[#BD0E0D] text-white hover:bg-[#9d0b0a]";
  return (
    <div
      className={`flex items-center justify-between border ${
        compact
          ? "border-gray-300 dark:border-gray-600"
          : "border-[#BD0E0D] bg-white dark:bg-gray-900"
      }`}
    >
      <button
        type="button"
        disabled={lessDisabled}
        onClick={() => onChange(-1)}
        aria-label={t("less", { number })}
        className={`flex shrink-0 items-center justify-center transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${button}`}
      >
        <FaMinus size={11} aria-hidden="true" />
      </button>
      <span
        aria-live="polite"
        className="min-w-[28px] text-center text-[15px] font-bold tabular-nums text-gray-900 dark:text-gray-100"
      >
        {qty}
      </span>
      <button
        type="button"
        disabled={moreDisabled}
        onClick={() => onChange(1)}
        aria-label={t("more", { number })}
        className={`flex shrink-0 items-center justify-center transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${button}`}
      >
        <FaPlus size={11} aria-hidden="true" />
      </button>
    </div>
  );
}
