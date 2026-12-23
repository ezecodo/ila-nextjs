"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { FaCheck } from "react-icons/fa";
import CoversIn from "./CoversIn";
import {
  formatEuro,
  titleOf,
  type EditionWithQty,
  type Estimate,
} from "./pricing";

export type Confirmed = {
  firstName: string;
  email: string;
  items: EditionWithQty[];
  sums: Estimate;
};

// Después de enviar: gracias, qué se pidió y qué pasa ahora
export default function OrderConfirmation({
  order,
  onAgain,
}: {
  order: Confirmed;
  onAgain: () => void;
}) {
  const t = useTranslations("heftOrder");
  const locale = useLocale();
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  const covers = order.items
    .filter((e) => e.coverImage)
    .map((e) => ({
      src: e.coverImage as string,
      issue: `ila ${e.number}`,
      alt: `ila ${e.number}`,
    }));

  return (
    <div className="bg-gray-50 pb-16 dark:bg-gray-950">
      <div className="relative -mx-2 bg-[#BD0E0D] text-white sm:-mx-3 md:-mx-4 lg:-mx-6">
        <div className="mx-auto flex max-w-4xl flex-col gap-8 px-5 py-10 md:flex-row md:items-center md:justify-between md:px-8">
          <div className="max-w-lg">
            <span className="mb-5 flex h-12 w-12 items-center justify-center bg-white text-[#BD0E0D]">
              <FaCheck size={20} aria-hidden="true" />
            </span>
            <h1
              ref={titleRef}
              tabIndex={-1}
              className="font-oswald text-[34px] font-semibold leading-[1.05] text-balance focus:outline-none md:text-[44px]"
            >
              {t("thanksTitle", { name: order.firstName })}
            </h1>
            <p className="mt-3 text-base leading-snug text-white/90 md:text-lg">
              {t("thanksText")}
            </p>
          </div>
          {covers.length > 0 && <CoversIn covers={covers} />}
        </div>
      </div>

      <div className="mx-auto max-w-4xl gap-8 px-2 pt-8 sm:px-4 md:grid md:grid-cols-2">
        <section className="border border-t-4 border-gray-200 border-t-[#BD0E0D] bg-white p-5 dark:border-gray-700 dark:border-t-[#BD0E0D] dark:bg-gray-900">
          <h2 className="font-oswald text-[22px] font-semibold">
            {t("summaryTitle")}
          </h2>
          <ul className="mt-2 divide-y divide-gray-100 dark:divide-gray-800">
            {order.items.map((item) => (
              <li
                key={`${item.isSpecialOffer}-${item.id}`}
                className="py-2.5 text-[15px] leading-snug"
              >
                <strong className="tabular-nums">
                  {item.qty} × ila {item.number}
                </strong>{" "}
                <span className="text-gray-600 dark:text-gray-400">
                  {titleOf(item, locale)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-gray-200 pt-4 dark:border-gray-700">
            {order.sums.total === null ? (
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {t("totalOpen")}
              </p>
            ) : (
              <>
                <span className="font-bold">{t("total")}</span>
                <span className="font-oswald text-[28px] font-semibold leading-none tabular-nums">
                  {formatEuro(order.sums.total, locale)}
                </span>
              </>
            )}
          </div>
        </section>

        <section className="mt-8 md:mt-0">
          <h2 className="font-oswald text-[22px] font-semibold">
            {t("nextTitle")}
          </h2>
          <ol className="mt-3 space-y-4">
            {[t("next1", { email: order.email }), t("next2"), t("next3")].map(
              (text, i) => (
                <li key={i} className="flex gap-3 text-[15px] leading-snug">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-[#BD0E0D] font-oswald text-base font-semibold text-white">
                    {i + 1}
                  </span>
                  <span className="min-w-0 break-words pt-1">{text}</span>
                </li>
              ),
            )}
          </ol>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href={`/${locale}`}
              className="flex h-12 items-center bg-[#BD0E0D] px-6 text-[15px] font-bold text-white no-underline hover:bg-[#9d0b0a]"
            >
              {t("toHome")}
            </Link>
            <button
              type="button"
              onClick={onAgain}
              className="h-12 border border-gray-300 px-6 text-[15px] font-bold hover:border-[#BD0E0D] hover:text-[#BD0E0D] dark:border-gray-600"
            >
              {t("orderMore")}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
