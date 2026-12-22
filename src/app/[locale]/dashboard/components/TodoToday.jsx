"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { FaChevronRight } from "react-icons/fa";
import useAdminCounts from "./useAdminCounts";

const ROWS = [
  ["orders", "todoOrders", "/dashboard/orders"],
  ["abos", "todoAbos", "/dashboard/subscriptions"],
  ["reviews", "todoReviews", "/dashboard/reviewer/review"],
];

/** Inicio del panel en el móvil: lo que espera respuesta, a un toque. */
export default function TodoToday() {
  const t = useTranslations("stats");
  const locale = useLocale();
  const counts = useAdminCounts();

  return (
    <section className="text-left md:hidden">
      <h1 className="mb-2 text-[20px] font-bold text-gray-900 dark:text-gray-100">
        {t("todoTitle")}
      </h1>
      <ul className="divide-y divide-gray-200 border border-gray-200 bg-white dark:divide-gray-700 dark:border-gray-700 dark:bg-gray-800">
        {ROWS.map(([key, label, href]) => {
          const n = counts[key];
          return (
            <li key={key}>
              <Link
                href={`/${locale}${href}`}
                className="flex min-h-[56px] items-center gap-3 px-4 active:bg-gray-100 dark:active:bg-gray-700"
              >
                <span
                  className={`min-w-[34px] text-[24px] font-bold tabular-nums ${
                    n > 0 ? "text-[#BD0E0D]" : "text-gray-400"
                  }`}
                >
                  {counts.ready ? n : "–"}
                </span>
                <span className="flex-1 text-[15px] font-semibold leading-tight text-gray-800 dark:text-gray-100">
                  {t(label)}
                </span>
                <FaChevronRight
                  size={12}
                  className="text-gray-400"
                  aria-hidden
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
