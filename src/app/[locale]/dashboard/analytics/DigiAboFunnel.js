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
const STEPS = ["seen", "click", "order"];
const PLACES = [
  "favorites",
  "articleEnd",
  "tools",
  "dossier",
  "heftInhalt",
  "home",
  "recommend",
  "other",
];

// Cuánta gente ve la oferta del Digital-Abo, hace clic y lo pide.
export default function DigiAboFunnel() {
  const t = useTranslations("digiAboStats");
  const locale = useLocale();
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setData(null);
    setFailed(false);
    fetch(`/api/analytics/digiabo?days=${days}`)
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

  const fmt = (n) => n.toLocaleString(locale === "es" ? "es-ES" : "de-DE");
  const share = (part, whole) =>
    (whole ? part / whole : 0).toLocaleString(
      locale === "es" ? "es-ES" : "de-DE",
      { style: "percent", maximumFractionDigits: 1 },
    );

  // De los otros caminos solo se conoce el pedido
  const figure = (place, step) =>
    place === "other" && step !== "order"
      ? "–"
      : fmt(data.places[place][step]);

  return (
    <section
      aria-labelledby="digiabo-stats"
      className="bg-white rounded-xl border border-gray-100 shadow-sm p-4"
    >
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <h2 id="digiabo-stats" className="text-sm font-bold text-gray-700">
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
                  ? "bg-[#46663f] text-white"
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
        <p className="py-10 text-center text-sm text-gray-500">
          {t("loading")}
        </p>
      )}
      {data && (
        <>
          <dl className="grid gap-2 md:gap-3 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <div
                key={step}
                className={`border border-gray-200 p-4 ${MOBILE_FIGURE}`}
              >
                <dt className="text-sm text-gray-600">{t(step)}</dt>
                <dd className="mt-1 text-3xl font-bold text-gray-900">
                  {fmt(data.total[step])}
                </dd>
                {i > 0 && (
                  <dd className="mt-1 text-sm text-gray-600 max-md:w-full">
                    {t(`${step}Share`, {
                      share: share(data.total[step], data.total[STEPS[i - 1]]),
                    })}
                  </dd>
                )}
              </div>
            ))}
          </dl>

          <div className="mt-4 overflow-x-auto">
            <MobileFigures
              rows={PLACES.map((place) => ({
                key: place,
                name: (
                  <span className="font-semibold text-gray-900">
                    {t(`places.${place}`)}
                  </span>
                ),
                figures: STEPS.map((step) => [
                  t(`${step}Short`),
                  figure(place, step),
                ]),
              }))}
            />
            <table className="hidden md:table w-full min-w-[420px] text-sm text-gray-800">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-600">
                  <th scope="col" className="py-2 pr-3 font-medium">
                    {t("place")}
                  </th>
                  {STEPS.map((step) => (
                    <th
                      key={step}
                      scope="col"
                      className="py-2 pl-3 text-right font-medium"
                    >
                      {t(`${step}Short`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PLACES.map((place) => (
                  <tr key={place} className="border-b border-gray-100">
                    <th scope="row" className="py-2 pr-3 text-left font-medium">
                      {t(`places.${place}`)}
                    </th>
                    {STEPS.map((step) => (
                      <td
                        key={step}
                        className="py-2 pl-3 text-right tabular-nums"
                      >
                        {figure(place, step)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-4 text-sm text-gray-800">
            {t("freeAccount", { count: data.freeAccount })}
          </p>
          <p className="mt-1 text-sm font-bold text-gray-900">
            {t("realOrders", { count: data.realOrders })}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-gray-600">
            {t("note")}
          </p>
        </>
      )}
    </section>
  );
}
