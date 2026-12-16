import { NextResponse } from "next/server";
import { auth } from "@/app/auth";
import { prisma } from "@/lib/prisma";

// Recorrido hacia el Digital-Abo (eventos de components/MatomoAnalytics/aboFunnel.js)
// más los pedidos reales de la base, que no dependen de las cookies.
const MATOMO_BASE = "https://matomo.ila-web.de";
const CACHE_TTL = 5 * 60 * 1000;
const PERIODS = [7, 30, 90, 365];
const STEPS = { Gesehen: "seen", Klick: "click", Bestellt: "order" };
const PLACES = {
  "Favoriten-Fenster": "favorites",
  Artikelende: "articleEnd",
  Startseite: "home",
  "Dossier-Modul": "dossier",
  "Lese-Werkzeuge": "tools",
  "Heft-Inhalt": "heftInhalt",
  Empfehlung: "recommend",
  "Andere Wege": "other",
};
const cache = new Map();

async function matomo(params) {
  const res = await fetch(`${MATOMO_BASE}/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      module: "API",
      idSite: "1",
      format: "JSON",
      token_auth: process.env.MATOMO_TOKEN,
      ...params,
    }),
  });
  if (!res.ok) throw new Error(`Matomo ${res.status}`);
  const json = await res.json();
  // Matomo responde 200 también cuando falla
  if (json?.result === "error") throw new Error(json.message || "Matomo");
  return json;
}

// Por paso y lugar. Sólo la categoría DIGIabo: hay otras (p. ej. "Heft").
async function loadEvents(days) {
  const rows = await matomo({
    method: "Events.getAction",
    secondaryDimension: "eventName",
    expanded: "1",
    period: "range",
    date: `last${days}`,
    filter_limit: "-1",
    segment: "eventCategory==DIGIabo",
  });
  if (!Array.isArray(rows)) throw new Error("Matomo");
  return rows;
}

// Total por paso en visitas únicas. Sumar los lugares contaría dos veces a quien
// vio la oferta en dos sitios en la misma visita (y bajaría el % de clics).
async function loadTotals(days) {
  const entries = await Promise.all(
    Object.entries(STEPS).map(async ([action, step]) => {
      const json = await matomo({
        method: "VisitsSummary.getVisits",
        period: "range",
        date: `last${days}`,
        segment: `eventCategory==DIGIabo;eventAction==${action}`,
      });
      return [step, Number(json?.value) || 0];
    }),
  );
  return Object.fromEntries(entries);
}

export async function GET(req) {
  try {
    const session = await auth();
    if (session?.user?.role !== "admin") {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const asked = Number(new URL(req.url).searchParams.get("days"));
    const days = PERIODS.includes(asked) ? asked : 30;
    const cached = cache.get(days);
    if (cached && Date.now() - cached.ts < CACHE_TTL) {
      return NextResponse.json(cached.data);
    }

    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const [rows, total, realOrders] = await Promise.all([
      loadEvents(days),
      loadTotals(days),
      prisma.subscription.count({
        where: { format: "PDF", createdAt: { gte: since } },
      }),
    ]);

    // Visitas y no eventos: quien ve la oferta en cinco artículos cuenta una vez
    const empty = () => ({ seen: 0, click: 0, order: 0 });
    const places = Object.fromEntries(
      Object.values(PLACES).map((place) => [place, empty()]),
    );
    let freeAccount = 0;
    for (const row of rows) {
      if (row.label === "Gratis-Konto") freeAccount = row.nb_visits || 0;
      const step = STEPS[row.label];
      if (!step) continue;
      for (const sub of row.subtable || []) {
        const place = PLACES[sub.label];
        if (place) places[place][step] = sub.nb_visits || 0;
      }
    }

    const data = { days, total, places, freeAccount, realOrders };
    cache.set(days, { data, ts: Date.now() });
    return NextResponse.json(data);
  } catch (error) {
    console.error("❌ Error en /api/analytics/digiabo:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
