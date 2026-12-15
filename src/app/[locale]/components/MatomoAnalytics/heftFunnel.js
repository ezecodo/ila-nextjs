"use client";

import { hasConsent, trackEvent } from "./aboFunnel";

// Recorrido hacia la compra de un Heft, en eventos de Matomo: categoría "Heft",
// nombre = "ila N". Sólo de quienes aceptaron las cookies.
// - "Heft in den Warenkorb": clic en "Heft bestellen" del módulo del dossier.
// - "Heft bestellt": al cerrar el pedido, uno por cada Heft que entró al carrito
//   desde ese módulo; el valor es la cantidad de ejemplares.
// Las acciones no se llaman "Bestellt" a secas para no mezclarse con las del
// DIGIabo. /api/analytics/hefte lee estos textos: si cambian acá, cambiar allá.
// Los pedidos reales (con y sin cookies) salen de la base, no de acá.
const CATEGORY = "Heft";
export const HEFT_ACTIONS = {
  cart: "Heft in den Warenkorb",
  order: "Heft bestellt",
};

// El carrito vive en localStorage y puede quedar abierto días: el origen
// también se guarda ahí (por id de edición), y caduca a los 30 días.
const SOURCE_KEY = "ila-heft-source";
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;

const heftName = (number) => `ila ${number}`;

function readSources() {
  try {
    const all = JSON.parse(localStorage.getItem(SOURCE_KEY) || "{}");
    const now = Date.now();
    return Object.fromEntries(
      Object.entries(all).filter(([, at]) => now - at < MAX_AGE),
    );
  } catch {
    return {};
  }
}

function writeSources(sources) {
  try {
    if (Object.keys(sources).length) {
      localStorage.setItem(SOURCE_KEY, JSON.stringify(sources));
    } else {
      localStorage.removeItem(SOURCE_KEY);
    }
  } catch {
    // sin almacenamiento: el pedido no se atribuye al módulo
  }
}

export function trackHeftAdd(edition) {
  if (!edition || !hasConsent()) return;
  writeSources({ ...readSources(), [edition.id]: Date.now() });
  trackEvent(CATEGORY, HEFT_ACTIONS.cart, heftName(edition.number));
}

// `items`: [{ id, number, qty }] del pedido recién enviado. El mismo Heft puede
// venir dos veces (precio normal y oferta): se suma en un solo evento.
export function trackHeftOrder(items) {
  const sources = readSources();
  const ordered = new Map();
  for (const item of items) {
    if (!sources[item.id]) continue;
    const prev = ordered.get(item.id);
    ordered.set(item.id, {
      number: item.number,
      qty: (prev?.qty || 0) + (Number(item.qty) || 0),
    });
  }
  for (const [id, { number, qty }] of ordered) {
    delete sources[id];
    trackEvent(CATEGORY, HEFT_ACTIONS.order, heftName(number), qty);
  }
  writeSources(sources);
}
