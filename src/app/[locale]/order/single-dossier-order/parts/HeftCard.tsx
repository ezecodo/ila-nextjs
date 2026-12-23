"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import QtyStepper from "./QtyStepper";
import {
  formatEuro,
  normalPrice,
  OFFER_FROM,
  titleOf,
  type Edition,
  type HeftType,
} from "./pricing";

// Un Heft para pedir: tapa entera, tema, fecha y precio. El botón pasa a ser
// el selector de cantidad en cuanto está en el pedido.
export default function HeftCard({
  edition,
  type,
  qty,
  onChange,
}: {
  edition: Edition;
  type: HeftType;
  qty: number;
  onChange: (delta: number) => void;
}) {
  const locale = useLocale();
  const t = useTranslations("heftOrder");
  const title = titleOf(edition, locale);
  const date = edition.datePublished
    ? new Date(edition.datePublished).toLocaleDateString(
        locale === "es" ? "es-ES" : "de-DE",
        { year: "numeric", month: "short", timeZone: "UTC" },
      )
    : "";
  const price =
    type === "offer"
      ? t("from", { price: formatEuro(OFFER_FROM, locale) })
      : formatEuro(normalPrice(edition).cents, locale);

  return (
    <li
      className={`flex flex-col border bg-white transition-shadow hover:shadow-md dark:bg-gray-900 ${
        qty > 0
          ? "border-[#BD0E0D] shadow-[inset_0_0_0_1px_#BD0E0D]"
          : "border-gray-200 dark:border-gray-700"
      }`}
    >
      <Link
        href={`/${locale}/editions/${edition.id}`}
        className="group flex flex-1 flex-col no-underline"
      >
        <span className="relative m-px block aspect-[538/756] overflow-hidden bg-gray-100 dark:bg-gray-800">
          <Image
            src={edition.coverImage || "/ila-logo.png"}
            alt=""
            fill
            sizes="(min-width: 1280px) 200px, (min-width: 640px) 30vw, 46vw"
            className="object-contain transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </span>
        <span className="flex flex-1 flex-col px-3 pt-3">
          <span className="text-xs font-bold text-[#BD0E0D] dark:text-red-400">
            ila {edition.number}
            <span className="font-medium text-gray-500 dark:text-gray-400">
              {date && ` · ${date}`}
            </span>
          </span>
          <span
            lang={locale === "es" && edition.titleES ? "es" : "de"}
            className="mt-1 line-clamp-3 hyphens-auto break-words font-oswald text-[17px] font-semibold leading-[1.2] text-gray-900 dark:text-gray-100"
          >
            {title}
          </span>
        </span>
      </Link>
      <div className="p-3 pt-2">
        <p className="mb-2 text-[15px] font-bold tabular-nums text-gray-900 dark:text-gray-100">
          {price}
        </p>
        {qty > 0 ? (
          <QtyStepper qty={qty} number={edition.number} onChange={onChange} />
        ) : (
          <button
            type="button"
            onClick={() => onChange(1)}
            aria-label={t("addLabel", { number: edition.number })}
            className="h-[46px] w-full border border-[#BD0E0D] text-sm font-bold text-[#BD0E0D] transition-colors hover:bg-[#BD0E0D] hover:text-white dark:border-red-400 dark:text-red-400 dark:hover:border-[#BD0E0D] dark:hover:text-white"
          >
            {t("add")}
          </button>
        )}
      </div>
    </li>
  );
}
