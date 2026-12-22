"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { FaFileDownload } from "react-icons/fa";
import MobileFigures from "../components/MobileFigures";
import { MOBILE_TEXT } from "../components/mobileNumbers";

// Auswertung: lo vendido por la web por año (Hefte + Abos), comparado con el
// año anterior. Solo unidades — ver la nota en /api/analytics/sales.

const KINDS = ["print", "digital", "gift", "trial", "supporter", "reduced"];
const HEFTE_SHOWN = 10;
const HEFTE_SHOWN_MOBILE = 5;
const RED = "#BD0E0D";
const DARK = "#1f2937";
const GREEN = "#557a4c";

function Card({ title, children, className = "" }) {
  return (
    <section
      className={`bg-white border border-gray-200 p-4 ${className}`}
      aria-label={title}
    >
      <h2 className="mb-3 text-sm font-bold text-gray-700">{title}</h2>
      {children}
    </section>
  );
}

// Barra horizontal simple para listas (Abos por tipo, países, Prämien).
function BarList({ rows, color = DARK, fmt }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.key} className="text-sm">
          <div className="flex justify-between gap-3 text-gray-800">
            <span className="min-w-0 truncate">{r.label}</span>
            <span className="shrink-0 font-semibold tabular-nums">
              {fmt(r.value)}
            </span>
          </div>
          <div className="mt-1 h-1.5 bg-gray-100">
            <div
              className="h-full"
              style={{
                width: `${(r.value / max) * 100}%`,
                backgroundColor: r.color || color,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function SalesPage() {
  const { status } = useSession();
  const router = useRouter();
  const t = useTranslations("salesStats");
  const locale = useLocale();
  const [year, setYear] = useState(null);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [showAllHefte, setShowAllHefte] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    setShowAllHefte(false);
    fetch(`/api/analytics/sales${year ? `?year=${year}` : ""}`)
      .then((res) => {
        if (!res.ok) throw new Error(res.status);
        return res.json();
      })
      .then((json) => alive && setData(json))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [year]);

  const numberLocale = locale === "es" ? "es-ES" : "de-DE";
  const fmt = (n) => (n ?? 0).toLocaleString(numberLocale);
  const euro = (n) =>
    (n ?? 0).toLocaleString(numberLocale, { style: "currency", currency: "EUR" });
  const monthName = useMemo(() => {
    const f = new Intl.DateTimeFormat(numberLocale, { month: "short" });
    return (m) => f.format(new Date(2026, m, 15));
  }, [numberLocale]);

  // Comparación: el año en curso contra el mismo tramo del año anterior.
  const prev = data?.previous;
  const prevBase = prev ? (data.isCurrentYear ? prev.toDate : prev.totals) : null;
  const compare = (cur, before) => {
    if (!prevBase || before == null) return null;
    if (!before) return cur ? t("compareNew", { year: prev.year }) : null;
    const pct = Math.round(((cur - before) / before) * 100);
    const sign = pct > 0 ? "+" : pct < 0 ? "−" : "±";
    return t(data.isCurrentYear ? "compareToDate" : "compareYear", {
      pct: `${sign}${Math.abs(pct)} %`,
      before: fmt(before),
      year: prev.year,
    });
  };

  // Los formularios nuevos arrancaron a mitad de año: ese año está incompleto.
  const since = data?.since ? new Date(data.since) : null;
  const sinceLabel = since
    ? since.toLocaleDateString(numberLocale, { month: "long", year: "numeric" })
    : "";
  const sinceYear = since?.getFullYear();
  const partial = since && (since.getMonth() > 0 || since.getDate() > 1);
  const sinceNote = !partial
    ? null
    : data.year === sinceYear
      ? t("partialYear", { since: sinceLabel })
      : prev?.year === sinceYear
        ? t("partialPrevious", { year: prev.year, since: sinceLabel })
        : null;

  const exportCsv = () => {
    if (!data) return;
    const sep = ";";
    const esc = (v) => {
      const s = String(v ?? "");
      return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [];
    const row = (...cells) => lines.push(cells.map(esc).join(sep));
    row(t("csv.title", { year: data.year }));
    row(t("unitsNote"));
    if (sinceNote) row(sinceNote);
    row();
    row(t("csv.summary"), data.year, prev ? prev.year : "");
    const pt = prev?.totals;
    row(t("kpi.orders"), data.totals.orders, pt?.orders ?? "");
    row(t("kpi.copies"), data.totals.copies, pt?.copies ?? "");
    row(t("kpi.abos"), data.totals.abos, pt?.abos ?? "");
    KINDS.forEach((k) =>
      row(`  ${t(`kinds.${k}`)}`, data.totals.abosByKind[k], pt?.abosByKind[k] ?? ""),
    );
    row(t("kpi.digital"), data.totals.digitalInvitesRedeemed, pt?.digitalInvitesRedeemed ?? "");
    row(t("donations"), data.totals.donations, pt?.donations ?? "");
    row(t("csv.donationSum"), String(data.totals.donationSum).replace(".", ","), pt ? String(pt.donationSum).replace(".", ",") : "");
    row();
    row(t("csv.month"), t("chart.copies"), t("chart.orders"), t("chart.abos"));
    data.months.forEach((m) => row(monthName(m.month), m.copies, m.orders, m.abos));
    row();
    row(t("csv.heft"), t("csv.heftTitle"), t("chart.copies"), t("chart.orders"));
    data.hefte.forEach((h) => row(`ila ${h.number}`, h.title, h.copies, h.orders));
    row();
    row(t("premiums"), t("csv.count"));
    data.premiums.forEach((p) => row(p.name, p.count));
    row();
    row(t("countries"), t("csv.count"));
    data.countries.forEach((c) => row(c.name, c.count));

    const blob = new Blob(["﻿" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ila-jahresbilanz-web-${data.year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const chartData = data
    ? data.months.map((m) => ({
        name: monthName(m.month),
        copies: m.copies,
        abos: m.abos,
      }))
    : [];

  const hefteRows = data
    ? showAllHefte
      ? data.hefte
      : data.hefte.slice(0, HEFTE_SHOWN)
    : [];

  const kpis = data
    ? [
        { key: "orders", value: data.totals.orders, before: prevBase?.orders },
        { key: "copies", value: data.totals.copies, before: prevBase?.copies },
        { key: "abos", value: data.totals.abos, before: prevBase?.abos },
        {
          key: "digital",
          value: data.totals.digitalInvitesRedeemed,
          before: data.isCurrentYear ? null : prev?.totals.digitalInvitesRedeemed,
          green: true,
        },
      ]
    : [];

  return (
    <div
      className={`mx-auto max-w-6xl px-3 py-4 md:px-4 md:py-6 text-gray-900 ${MOBILE_TEXT}`}
    >
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {data?.years.map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => setYear(y)}
              aria-pressed={data.year === y}
              className={`px-3 py-1.5 max-md:min-h-[42px] max-md:min-w-[64px] text-sm font-bold transition-colors ${
                data.year === y
                  ? "bg-[#BD0E0D] text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {y}
            </button>
          ))}
          <button
            type="button"
            onClick={exportCsv}
            disabled={!data}
            className="hidden md:inline-flex items-center gap-2 border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <FaFileDownload aria-hidden="true" /> {t("export")}
          </button>
        </div>
      </div>
      <p className="mb-6 max-w-3xl text-sm text-gray-600">{t("unitsNote")}</p>

      {failed && <p className="text-sm text-red-700">{t("error")}</p>}
      {!failed && !data && (
        <p className="py-16 text-center text-sm text-gray-500">{t("loading")}</p>
      )}

      {data && (
        <div className="space-y-4">
          {data.isCurrentYear && prev && (
            <p className="text-xs text-gray-500">
              {t("toDateNote", { year: prev.year })}
            </p>
          )}
          {sinceNote && (
            <p className="border-l-2 border-amber-400 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {sinceNote}
            </p>
          )}

          <dl className="grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-4">
            {kpis.map((k) => (
              <div
                key={k.key}
                className="min-w-0 border border-gray-200 bg-white p-3 md:p-4 max-md:hyphens-auto max-md:[overflow-wrap:anywhere]"
                style={{ borderTop: `3px solid ${k.green ? GREEN : RED}` }}
              >
                <dt className="text-sm text-gray-600">{t(`kpi.${k.key}`)}</dt>
                <dd className="mt-1 text-3xl font-bold tabular-nums">
                  {fmt(k.value)}
                </dd>
                {compare(k.value, k.before) && (
                  <dd className="mt-1 text-xs text-gray-500">
                    {compare(k.value, k.before)}
                  </dd>
                )}
                {k.key === "orders" && data.totals.giftOrders > 0 && (
                  <dd className="mt-1 text-xs text-gray-500">
                    {t("giftOrders", { count: data.totals.giftOrders })}
                  </dd>
                )}
                {k.key === "digital" && (
                  <dd className="mt-1 text-xs text-gray-500">
                    {t("digitalNote", {
                      redeemed: fmt(data.digitalInvites.redeemed),
                      total: fmt(data.digitalInvites.total),
                    })}
                  </dd>
                )}
              </div>
            ))}
          </dl>

          <Card title={t("chart.title", { year: data.year })}>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="copies" name={t("chart.copies")} fill={RED} />
                  <Bar dataKey="abos" name={t("chart.abos")} fill={DARK} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title={t("abosByKind")}>
              {data.totals.abos === 0 ? (
                <p className="text-sm text-gray-600">{t("empty")}</p>
              ) : (
                <BarList
                  fmt={fmt}
                  rows={KINDS.filter((k) => data.totals.abosByKind[k] > 0)
                    .sort((a, b) => data.totals.abosByKind[b] - data.totals.abosByKind[a])
                    .map((k) => ({
                      key: k,
                      label: t(`kinds.${k}`),
                      value: data.totals.abosByKind[k],
                      color: k === "digital" ? GREEN : DARK,
                    }))}
                />
              )}
              {data.totals.donations > 0 && (
                <p className="mt-4 border-t border-gray-100 pt-3 text-sm text-gray-700">
                  {t("donationsLine", {
                    count: data.totals.donations,
                    sum: euro(data.totals.donationSum),
                  })}
                </p>
              )}
            </Card>

            <Card title={t("topHefte")}>
              {data.hefte.length === 0 ? (
                <p className="text-sm text-gray-600">{t("empty")}</p>
              ) : (
                <>
                  <MobileFigures
                    rows={(showAllHefte
                      ? data.hefte
                      : hefteRows.slice(0, HEFTE_SHOWN_MOBILE)
                    ).map((h) => ({
                      key: h.number,
                      name: (
                        <>
                          <span className="font-bold text-gray-900">
                            ila {h.number}
                          </span>{" "}
                          {h.title}
                        </>
                      ),
                      figures: [
                        [t("chart.copies"), fmt(h.copies)],
                        [t("chart.orders"), fmt(h.orders)],
                      ],
                    }))}
                  />
                  <table className="hidden md:table w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 text-left text-gray-600">
                        <th scope="col" className="py-1.5 pr-2 font-medium">{t("csv.heft")}</th>
                        <th scope="col" className="py-1.5 pl-2 text-right font-medium">{t("chart.copies")}</th>
                        <th scope="col" className="py-1.5 pl-2 text-right font-medium">{t("chart.orders")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hefteRows.map((h) => (
                        <tr key={h.number} className="border-b border-gray-100">
                          <td className="py-1.5 pr-2">
                            <span className="font-semibold">ila {h.number}</span>{" "}
                            <span className="text-gray-600">{h.title}</span>
                          </td>
                          <td className="py-1.5 pl-2 text-right font-semibold tabular-nums">{fmt(h.copies)}</td>
                          <td className="py-1.5 pl-2 text-right tabular-nums text-gray-600">{fmt(h.orders)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {data.hefte.length > HEFTE_SHOWN_MOBILE && (
                    <button
                      type="button"
                      onClick={() => setShowAllHefte((v) => !v)}
                      className={`mt-3 max-md:min-h-[44px] text-sm font-semibold text-[#BD0E0D] hover:underline ${
                        data.hefte.length > HEFTE_SHOWN ? "" : "md:hidden"
                      }`}
                    >
                      {showAllHefte
                        ? t("showLess")
                        : t("showAll", { count: data.hefte.length })}
                    </button>
                  )}
                </>
              )}
            </Card>

            <Card title={t("premiums")}>
              {data.premiums.length === 0 ? (
                <p className="text-sm text-gray-600">{t("empty")}</p>
              ) : (
                <BarList
                  fmt={fmt}
                  color={RED}
                  rows={data.premiums.map((p) => ({
                    key: p.name,
                    label: locale === "es" && p.nameES ? p.nameES : p.name,
                    value: p.count,
                  }))}
                />
              )}
            </Card>

            <Card title={t("countries")}>
              {data.countries.length === 0 ? (
                <p className="text-sm text-gray-600">{t("empty")}</p>
              ) : (
                <>
                  <BarList
                    fmt={fmt}
                    rows={data.countries.map((c) => ({
                      key: c.name,
                      label: c.name,
                      value: c.count,
                    }))}
                  />
                  <p className="mt-3 text-xs text-gray-500">{t("countriesNote")}</p>
                </>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
