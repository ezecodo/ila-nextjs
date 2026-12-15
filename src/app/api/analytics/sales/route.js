import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/apiAuth";

// Auswertung de lo vendido por la web (Hefte + Abos) por año, con el año
// anterior para comparar. Solo unidades: los precios dependen del paquete, la
// antigüedad del Heft y el envío, y el cobro real se hace en CiviCRM — un total
// en euros calculado acá sería una estimación que se leería como contable.

const MONTHS = 12;

// Año calendario en hora de Alemania (CET en enero: UTC+1).
const yearRange = (year) => ({
  gte: new Date(`${year}-01-01T00:00:00+01:00`),
  lt: new Date(`${year + 1}-01-01T00:00:00+01:00`),
});
const monthOf = (date) =>
  Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Berlin",
      month: "numeric",
    }).format(date),
  ) - 1;

// Tipo de Abo para la Auswertung (un Abo cae en una sola categoría).
function aboKind(s) {
  if (s.type === "TRIAL") return "trial";
  if (s.isGift) return "gift";
  if (s.format === "PDF" || s.type === "NORMAL_PDF") return "digital";
  if (s.type === "SUPPORTER") return "supporter";
  if (s.type === "REDUCED") return "reduced";
  return "print";
}
const KINDS = ["print", "digital", "gift", "trial", "supporter", "reduced"];

// "DE", "deutschland" → Deutschland (el formulario viejo guardaba códigos).
const isGermany = (c) => /^(de|deu|deutschland|germany|alemania)$/i.test((c || "").trim());
const countryName = (c) => {
  const v = (c || "").trim();
  if (isGermany(v)) return "Deutschland";
  return v ? v.charAt(0).toUpperCase() + v.slice(1) : "—";
};

async function loadYear(year) {
  const createdAt = yearRange(year);
  const [orders, subs, invitesRedeemed] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt },
      select: {
        createdAt: true,
        country: true,
        recipients: { select: { id: true } },
        items: {
          select: {
            qty: true,
            edition: { select: { id: true, number: true, title: true } },
          },
        },
      },
    }),
    prisma.subscription.findMany({
      where: { createdAt },
      select: {
        createdAt: true,
        type: true,
        format: true,
        isGift: true,
        donationExtra: true,
        country: true,
        gift: { select: { name: true, nameES: true } },
      },
    }),
    prisma.pdfAboInvitation.count({
      where: { isRedeemed: true, redeemedAt: createdAt },
    }),
  ]);

  const months = Array.from({ length: MONTHS }, (_, m) => ({
    month: m,
    orders: 0,
    copies: 0,
    abos: 0,
  }));
  const hefte = new Map();
  const countries = new Map();
  const addCountry = (c) => {
    const name = countryName(c);
    countries.set(name, (countries.get(name) || 0) + 1);
  };

  let copies = 0;
  let giftOrders = 0;
  for (const o of orders) {
    const m = months[monthOf(o.createdAt)];
    m.orders += 1;
    if (o.recipients.length) giftOrders += 1;
    addCountry(o.country);
    for (const it of o.items) {
      copies += it.qty;
      m.copies += it.qty;
      const e = it.edition;
      if (!e) continue;
      const h = hefte.get(e.id) || {
        number: e.number,
        title: e.title,
        orders: 0,
        copies: 0,
      };
      h.copies += it.qty;
      h.orders += 1;
      hefte.set(e.id, h);
    }
  }

  const abosByKind = Object.fromEntries(KINDS.map((k) => [k, 0]));
  const premiums = new Map();
  let donations = 0;
  let donationSum = 0;
  for (const s of subs) {
    months[monthOf(s.createdAt)].abos += 1;
    abosByKind[aboKind(s)] += 1;
    addCountry(s.country);
    if (s.donationExtra > 0) {
      donations += 1;
      donationSum += s.donationExtra;
    }
    if (s.gift) {
      const key = s.gift.name;
      const p = premiums.get(key) || {
        name: s.gift.name,
        nameES: s.gift.nameES,
        count: 0,
      };
      p.count += 1;
      premiums.set(key, p);
    }
  }

  return {
    totals: {
      orders: orders.length,
      copies,
      giftOrders,
      abos: subs.length,
      abosByKind,
      donations,
      donationSum: Math.round(donationSum * 100) / 100,
      digitalInvitesRedeemed: invitesRedeemed,
    },
    months,
    hefte: [...hefte.values()].sort(
      (a, b) => b.copies - a.copies || b.number - a.number,
    ),
    premiums: [...premiums.values()].sort((a, b) => b.count - a.count),
    countries: [...countries.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) =>
        a.name === "Deutschland" ? -1 : b.name === "Deutschland" ? 1 : b.count - a.count,
      ),
  };
}

export async function GET(request) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const current = new Date().getFullYear();
    const asked = parseInt(new URL(request.url).searchParams.get("year"), 10);

    // Años con algo vendido (o el actual, aunque todavía no haya nada).
    const [firstOrder, firstSub] = await Promise.all([
      prisma.order.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
      prisma.subscription.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
    ]);
    const firstYear = Math.min(
      current,
      ...[firstOrder, firstSub].filter(Boolean).map((r) => r.createdAt.getFullYear()),
    );
    const years = [];
    for (let y = current; y >= firstYear; y--) years.push(y);

    const year = years.includes(asked) ? asked : current;
    const [data, previous] = await Promise.all([
      loadYear(year),
      year > firstYear ? loadYear(year - 1) : null,
    ]);

    // El año en curso se compara con el mismo tramo del anterior (hasta hoy),
    // si no diciembre siempre "pierde" contra un año completo.
    let previousToDate = null;
    if (previous && year === current) {
      const now = new Date();
      const cut = new Date(now);
      cut.setFullYear(year - 1);
      const [o, s] = await Promise.all([
        prisma.order.findMany({
          where: { createdAt: { gte: yearRange(year - 1).gte, lt: cut } },
          select: { items: { select: { qty: true } } },
        }),
        prisma.subscription.count({
          where: { createdAt: { gte: yearRange(year - 1).gte, lt: cut } },
        }),
      ]);
      previousToDate = {
        orders: o.length,
        copies: o.reduce((a, x) => a + x.items.reduce((b, i) => b + i.qty, 0), 0),
        abos: s,
      };
    }

    const [invitesTotal, invitesRedeemedTotal] = await Promise.all([
      prisma.pdfAboInvitation.count(),
      prisma.pdfAboInvitation.count({ where: { isRedeemed: true } }),
    ]);

    return NextResponse.json({
      year,
      years,
      isCurrentYear: year === current,
      ...data,
      previous: previous && {
        year: year - 1,
        totals: previous.totals,
        months: previous.months,
        toDate: previousToDate,
      },
      digitalInvites: { total: invitesTotal, redeemed: invitesRedeemedTotal },
      // Primer registro: el año en que arrancaron los formularios está
      // incompleto, y compararse contra él exagera el crecimiento.
      since: [firstOrder, firstSub]
        .filter(Boolean)
        .map((r) => r.createdAt)
        .sort((a, b) => a - b)[0]
        ?.toISOString() ?? null,
    });
  } catch (error) {
    console.error("❌ Error en /api/analytics/sales:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
