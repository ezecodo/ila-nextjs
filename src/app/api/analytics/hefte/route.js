import { NextResponse } from "next/server";
import { auth } from "@/app/auth";
import { prisma } from "@/lib/prisma";

// Hefte: clics en "Heft bestellen" del módulo del dossier y pedidos que salieron
// de ahí (eventos de components/MatomoAnalytics/heftFunnel.js), más los pedidos
// reales de la base por Heft, que no dependen de las cookies.
const MATOMO_BASE = "https://matomo.ila-web.de";
const CACHE_TTL = 5 * 60 * 1000;
const PERIODS = [7, 30, 90, 365];
const ACTIONS = { "Heft in den Warenkorb": "cart", "Heft bestellt": "order" };
const cache = new Map();

async function loadEvents(days) {
  const res = await fetch(`${MATOMO_BASE}/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      module: "API",
      method: "Events.getAction",
      secondaryDimension: "eventName",
      expanded: "1",
      idSite: "1",
      period: "range",
      date: `last${days}`,
      format: "JSON",
      filter_limit: "-1",
      segment: "eventCategory==Heft",
      token_auth: process.env.MATOMO_TOKEN,
    }),
  });
  if (!res.ok) throw new Error(`Matomo ${res.status}`);
  const rows = await res.json();
  // Matomo responde 200 también cuando falla
  if (!Array.isArray(rows)) throw new Error(rows?.message || "Matomo");
  return rows;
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
    const [rows, items] = await Promise.all([
      loadEvents(days),
      prisma.orderItem.findMany({
        where: { order: { createdAt: { gte: since } } },
        select: {
          orderId: true,
          qty: true,
          edition: { select: { number: true, title: true } },
        },
      }),
    ]);

    // Una fila por Heft: "ila N" → datos
    const hefte = new Map();
    const heft = (number, title) => {
      if (!hefte.has(number)) {
        hefte.set(number, {
          number,
          title: title || "",
          cart: 0,
          moduleOrders: 0,
          moduleCopies: 0,
          orders: 0,
          copies: 0,
        });
      }
      const h = hefte.get(number);
      if (title && !h.title) h.title = title;
      return h;
    };

    // Base: pedidos (distintos) y ejemplares por Heft
    const ordersByHeft = new Map();
    for (const it of items) {
      const h = heft(it.edition.number, it.edition.title);
      h.copies += it.qty;
      const set = ordersByHeft.get(h.number) || new Set();
      set.add(it.orderId);
      ordersByHeft.set(h.number, set);
    }
    for (const [number, set] of ordersByHeft) hefte.get(number).orders = set.size;

    // Matomo: visitas que lo agregaron / lo pidieron desde el módulo
    for (const row of rows) {
      const action = ACTIONS[row.label];
      if (!action) continue;
      for (const sub of row.subtable || []) {
        const number = Number(String(sub.label).replace(/^ila\s*/, ""));
        if (!Number.isFinite(number)) continue;
        const h = heft(number);
        if (action === "cart") h.cart = sub.nb_visits || 0;
        else {
          h.moduleOrders = sub.nb_visits || 0;
          h.moduleCopies = sub.sum_event_value || 0;
        }
      }
    }

    // Títulos de los Hefte que sólo aparecen en Matomo
    const missing = [...hefte.values()].filter((h) => !h.title);
    if (missing.length) {
      const eds = await prisma.edition.findMany({
        where: { number: { in: missing.map((h) => h.number) } },
        select: { number: true, title: true },
      });
      for (const ed of eds) hefte.get(ed.number).title = ed.title;
    }

    const list = [...hefte.values()].sort(
      (a, b) =>
        b.orders - a.orders || b.cart - a.cart || b.number - a.number,
    );
    const sum = (key) => list.reduce((n, h) => n + h[key], 0);
    const data = {
      days,
      hefte: list,
      total: {
        cart: sum("cart"),
        moduleOrders: sum("moduleOrders"),
        moduleCopies: sum("moduleCopies"),
        orders: new Set(items.map((it) => it.orderId)).size,
        copies: sum("copies"),
      },
    };
    cache.set(days, { data, ts: Date.now() });
    return NextResponse.json(data);
  } catch (error) {
    console.error("❌ Error en /api/analytics/hefte:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
