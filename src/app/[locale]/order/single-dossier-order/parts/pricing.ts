// Precios de los Hefte sueltos, en centavos. Es la única copia de las reglas
// (tarjetas, resumen del pedido y barra del móvil). El cobro lo hace la
// redacción a mano: lo que no está definido acá devuelve null y la página dice
// que el importe llega con la factura, en vez de mostrar un número inventado.
export type Edition = {
  id: number;
  number: number;
  title: string;
  titleES?: string;
  subtitle?: string;
  subtitleES?: string;
  datePublished?: string;
  coverImage?: string;
  isAvailableToOrder: boolean;
  isSpecialOffer?: boolean;
  isReprint?: boolean;
  regions?: { name?: string; nameES?: string }[];
  topics?: { name?: string; nameES?: string }[];
};
export type EditionWithQty = Edition & { qty: number };
export type HeftType = "normal" | "offer";

export const OFFER_MIN = 3;
// Solo hay precio publicado para 3 y para 5
const OFFER_PRICES: Record<number, number> = { 3: 750, 5: 1200 };
export const OFFER_FROM = 240;
const SHIPPING_ONE = 50; // un solo Heft, dentro de Alemania

export const yearOf = (e: Edition) =>
  e.datePublished ? new Date(e.datePublished).getUTCFullYear() : null;

// `sure`: hay regla publicada. Antes de 2017 se muestra 6 € como siempre, pero
// no se suma (puede ser una reimpresión de 5 €).
export function normalPrice(e: Edition) {
  if (e.isReprint) return { cents: 500, sure: true };
  const year = yearOf(e);
  if (year && year >= 2025) return { cents: 700, sure: true };
  return { cents: 600, sure: !!year && year >= 2017 };
}

export const countOf = (items: EditionWithQty[]) =>
  items.reduce((sum, item) => sum + item.qty, 0);

export function estimate(
  normal: EditionWithQty[],
  offers: EditionWithQty[],
  shippingOpen = false, // varias direcciones o fuera de Alemania
) {
  const offerQty = countOf(offers);
  const count = countOf(normal) + offerQty;

  let normalSum: number | null = 0;
  for (const item of normal) {
    const { cents, sure } = normalPrice(item);
    normalSum =
      sure && normalSum !== null ? normalSum + cents * item.qty : null;
  }
  const offerSum = offerQty === 0 ? 0 : (OFFER_PRICES[offerQty] ?? null);
  // Para esos casos no hay precio publicado
  const shipping = shippingOpen
    ? null
    : count === 1 && offerQty === 0
      ? SHIPPING_ONE
      : 0;

  return {
    count,
    offerQty,
    offerMissing: offerQty > 0 ? Math.max(0, OFFER_MIN - offerQty) : 0,
    offerSum,
    shipping,
    total:
      normalSum === null || offerSum === null || shipping === null
        ? null
        : normalSum + offerSum + shipping,
  };
}
export type Estimate = ReturnType<typeof estimate>;

export const formatEuro = (cents: number, locale: string) =>
  new Intl.NumberFormat(locale === "es" ? "es-ES" : "de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);

export const titleOf = (e: Edition, locale: string) =>
  (locale === "es" && e.titleES) || e.title;
