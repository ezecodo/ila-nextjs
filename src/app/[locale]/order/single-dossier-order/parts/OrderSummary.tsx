"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import QtyStepper from "./QtyStepper";
import {
  formatEuro,
  normalPrice,
  OFFER_MIN,
  titleOf,
  type EditionWithQty,
  type Estimate,
  type HeftType,
} from "./pricing";

// "Ihre Bestellung": columna fija en escritorio y hoja que sube en el móvil.
export default function OrderSummary({
  normal,
  offers,
  sums,
  onChange,
  onContinue,
  atForm = false,
}: {
  normal: EditionWithQty[];
  offers: EditionWithQty[];
  sums: Estimate;
  onChange: (type: HeftType, id: number, delta: number) => void;
  onContinue: () => void;
  atForm?: boolean; // ya se está en los datos: el botón no lleva a nada
}) {
  const t = useTranslations("heftOrder");
  const locale = useLocale();

  if (sums.count === 0) {
    return (
      <div className="px-5 py-8 text-center">
        <p className="font-oswald text-lg font-semibold text-gray-900 dark:text-gray-100">
          {t("emptyTitle")}
        </p>
        <p className="mt-1 text-sm leading-snug text-gray-500 dark:text-gray-400">
          {t("emptyText")}
        </p>
      </div>
    );
  }

  const row = (item: EditionWithQty, type: HeftType) => {
    const price = type === "normal" ? normalPrice(item) : null;
    return (
      <li key={`${type}-${item.id}`} className="flex items-center gap-3 py-3">
        <span className="relative h-[59px] w-[42px] shrink-0 bg-gray-100 dark:bg-gray-800">
          {item.coverImage && (
            <Image
              src={item.coverImage}
              alt=""
              fill
              sizes="42px"
              className="object-contain"
            />
          )}
        </span>
        <span className="min-w-0 flex-1 leading-snug">
          <span className="block text-sm font-bold text-gray-900 dark:text-gray-100">
            ila {item.number}
          </span>
          <span className="line-clamp-1 text-[13px] text-gray-500 dark:text-gray-400">
            {titleOf(item, locale)}
          </span>
          {price?.sure && (
            <span className="block text-[13px] font-semibold tabular-nums text-gray-700 dark:text-gray-300">
              {formatEuro(price.cents * item.qty, locale)}
            </span>
          )}
        </span>
        <QtyStepper
          compact
          qty={item.qty}
          number={item.number}
          onChange={(delta) => onChange(type, item.id, delta)}
        />
      </li>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {normal.map((item) => row(item, "normal"))}
        </ul>
        {offers.length > 0 && (
          <div
            className={
              normal.length > 0
                ? "border-t border-gray-200 dark:border-gray-700"
                : ""
            }
          >
            <p className="flex items-baseline justify-between gap-3 pt-3 text-[13px] font-bold text-[#BD0E0D] dark:text-red-400">
              <span>{t("offerCount", { count: sums.offerQty })}</span>
              {sums.offerSum !== null && (
                <span className="tabular-nums">
                  {formatEuro(sums.offerSum, locale)}
                </span>
              )}
            </p>
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {offers.map((item) => row(item, "offer"))}
            </ul>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-gray-200 px-5 pb-5 pt-4 dark:border-gray-700">
        {sums.offerMissing > 0 && (
          <div className="mb-4 border-l-[3px] border-[#BD0E0D] bg-red-50 px-3 py-2.5 dark:bg-gray-800">
            <p className="text-sm font-bold leading-snug text-gray-900 dark:text-gray-100">
              {t("offerMissing", { count: sums.offerMissing })}
            </p>
            <span aria-hidden="true" className="mt-2 flex gap-1">
              {Array.from({ length: OFFER_MIN }, (_, i) => (
                <span
                  key={i}
                  className={`h-1.5 flex-1 ${
                    i < sums.offerQty
                      ? "bg-[#BD0E0D]"
                      : "bg-gray-300 dark:bg-gray-600"
                  }`}
                />
              ))}
            </span>
          </div>
        )}
        {sums.offerQty === 4 && (
          <p className="mb-3 text-[13px] font-semibold leading-snug text-gray-700 dark:text-gray-300">
            {t("offerFive")}
          </p>
        )}
        <dl className="text-sm text-gray-600 dark:text-gray-400">
          <div className="flex justify-between gap-3">
            <dt>{t("shipping")}</dt>
            <dd className="text-right font-semibold tabular-nums">
              {sums.shipping === null
                ? t("shippingOpen")
                : sums.shipping === 0
                  ? t("shippingFree")
                  : formatEuro(sums.shipping, locale)}
            </dd>
          </div>
          {sums.total !== null && (
            <div className="mt-2 flex items-baseline justify-between gap-3 text-gray-900 dark:text-gray-100">
              <dt className="text-base font-bold">{t("total")}</dt>
              <dd className="font-oswald text-[28px] font-semibold leading-none tabular-nums">
                {formatEuro(sums.total, locale)}
              </dd>
            </div>
          )}
        </dl>
        {sums.shipping === 50 && (
          <p className="mt-2 text-[13px] font-semibold text-gray-700 dark:text-gray-300">
            {t("shippingHint")}
          </p>
        )}
        <p className="mt-2 text-xs leading-snug text-gray-500 dark:text-gray-400">
          {sums.offerMissing > 0
            ? null
            : sums.total === null
              ? t("totalOpen")
              : t("totalNote")}
        </p>
        {!atForm && (
          <button
            type="button"
            onClick={onContinue}
            disabled={sums.offerMissing > 0}
            className="mt-4 h-12 w-full bg-[#BD0E0D] text-[15px] font-bold text-white transition-colors hover:bg-[#9d0b0a] disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500 dark:disabled:bg-gray-700 dark:disabled:text-gray-400"
          >
            {t("continue")}
          </button>
        )}
      </div>
    </div>
  );
}
