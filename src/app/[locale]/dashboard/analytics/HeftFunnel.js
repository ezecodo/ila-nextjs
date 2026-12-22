"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import MobileFigures from "../components/MobileFigures";
import {
  MOBILE_FIGURE,
  MOBILE_SEGMENT,
  MOBILE_SEGMENT_BUTTON,
} from "../components/mobileNumbers";

const PERIODS = [7, 30, 90, 365];
const SHOWN = 12;
const SHOWN_MOBILE = 5;

// Hefte: clics en "Heft bestellen" del módulo del dossier en la portada,
// cuántos terminaron en pedido y los pedidos reales de la base por Heft.
export default function HeftFunnel() {
  const t = useTranslations("heftStats");
  const locale = useLocale();
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let alive = true;
    setData(null);
    setFailed(false);
    setShowAll(false);
    fetch(`/api/analytics/hefte?days=${days}`)
      .then((res) => {
        if (!res.ok) throw new Error(res.status);
        return res.json();
      })
      .then((json) => alive && setData(json))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [days]);

  const numberLocale = locale === "es" ? "es-ES" : "de-DE";
  const fmt = (n) => n.toLocaleString(numberLocale);
  const share = (part, whole) =>
    (whole ? part / whole : 0).toLocaleString(numberLocale, {
      style: "percent",
      maximumFractionDigits: 1,
    });

  const rows = data ? (showAll ? data.hefte : data.hefte.slice(0, SHOWN)) : [];

  return (
    <section
      aria-labelledby="heft-stats"
      className="bg-white rounded-xl border border-gray-100 shadow-sm p-4"
    >
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <h2 id="heft-stats" className="text-sm font-bold text-gray-700">
          {t("title")}
        </h2>
        <div className={`flex gap-1.5 ${MOBILE_SEGMENT}`}>
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setDays(p)}
              aria-pressed={days === p}
              className={`${MOBILE_SEGMENT_BUTTON} px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                days === p
                  ? "bg-[#BD0E0D] text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {t("days", { days: p })}
            </button>
          ))}
        </div>
      </div>

      {failed && <p className="text-sm text-red-700">{t("error")}</p>}
      {!failed && !data && (
        <p className="py-10 text-center text-sm text-gray-500">{t("loading")}</p>
      )}
      {data && (
        <>
          <dl className="grid gap-2 md:gap-3 sm:grid-cols-3">
            <div className={`border border-gray-200 p-4 ${MOBILE_FIGURE}`}>
              <dt className="text-sm text-gray-600">{t("cart")}</dt>
              <dd className="mt-1 text-3xl font-bold text-gray-900">
                {fmt(data.total.cart)}
              </dd>
            </div>
            <div className={`border border-gray-200 p-4 ${MOBILE_FIGURE}`}>
              <dt className="text-sm text-gray-600">{t("moduleOrders")}</dt>
              <dd className="mt-1 text-3xl font-bold text-gray-900">
                {fmt(data.total.moduleOrders)}
              </dd>
              <dd className="mt-1 text-sm text-gray-600 max-md:w-full">
                {t("moduleOrdersShare", {
                  share: share(data.total.moduleOrders, data.total.cart),
                })}
              </dd>
            </div>
            <div className={`border border-gray-200 p-4 ${MOBILE_FIGURE}`}>
              <dt className="text-sm text-gray-600">{t("orders")}</dt>
              <dd className="mt-1 text-3xl font-bold text-gray-900">
                {fmt(data.total.orders)}
              </dd>
              <dd className="mt-1 text-sm text-gray-600 max-md:w-full">
                {t("copies", { count: data.total.copies })}
              </dd>
            </div>
          </dl>

          {data.hefte.length === 0 ? (
            <p className="mt-4 text-sm text-gray-600">{t("empty")}</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              {/* Móvil: el título en su renglón y las cuatro cifras debajo */}
              <MobileFigures
                rows={(showAll ? data.hefte : rows.slice(0, SHOWN_MOBILE)).map(
                  (h) => ({
                    key: h.number,
                    name: (
                      <>
                        <span className="font-bold text-[#BD0E0D]">
                          ila {h.number}
                        </span>{" "}
                        {h.title}
                      </>
                    ),
                    figures: [
                      [t("cartShort"), fmt(h.cart)],
                      [t("moduleOrdersShort"), fmt(h.moduleOrders)],
                      [t("ordersShort"), fmt(h.orders)],
                      [t("copiesShort"), fmt(h.copies)],
                    ],
                  }),
                )}
              />
              <table className="hidden md:table w-full min-w-[520px] text-sm text-gray-800">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-600">
                    <th scope="col" className="py-2 pr-3 font-medium">
                      {t("heft")}
                    </th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">
                      {t("cartShort")}
                    </th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">
                      {t("moduleOrdersShort")}
                    </th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">
                      {t("ordersShort")}
                    </th>
                    <th scope="col" className="py-2 pl-3 text-right font-medium">
                      {t("copiesShort")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((h) => (
                    <tr key={h.number} className="border-b border-gray-100">
                      <th scope="row" className="py-2 pr-3 text-left font-medium">
                        <span className="font-bold text-[#BD0E0D]">
                          ila {h.number}
                        </span>{" "}
                        <span className="font-normal text-gray-700">
                          {h.title}
                        </span>
                      </th>
                      <td className="py-2 pl-3 text-right tabular-nums">
                        {fmt(h.cart)}
                      </td>
                      <td className="py-2 pl-3 text-right tabular-nums">
                        {fmt(h.moduleOrders)}
                      </td>
                      <td className="py-2 pl-3 text-right tabular-nums">
                        {fmt(h.orders)}
                      </td>
                      <td className="py-2 pl-3 text-right tabular-nums">
                        {fmt(h.copies)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {data.hefte.length > SHOWN_MOBILE && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className={`mt-2 max-md:min-h-[44px] text-sm font-bold text-[#BD0E0D] hover:underline ${
                    data.hefte.length > SHOWN ? "" : "md:hidden"
                  }`}
                >
                  {showAll
                    ? t("showLess")
                    : t("showAll", { count: data.hefte.length })}
                </button>
              )}
            </div>
          )}

          <p className="mt-3 text-xs leading-relaxed text-gray-600">
            {t("note")}
          </p>
        </>
      )}
    </section>
  );
}
