// Direcciones que se mandan a Matomo. Sólo pasan los parámetros de esta lista:
// otros pueden llevar datos personales (correo y nombre en la invitación al
// Digital-Abo) o tokens (verificación de la cuenta). Uno nuevo no se guarda en
// las estadísticas hasta sumarlo acá.
const ALLOWED = new Set([
  "query",
  "lang",
  "original",
  "ref",
  "ig",
  "format",
  "edition",
  "editionId",
  "focus",
  "tab",
  "mode",
]);
const CAMPAIGN = /^(utm|mtm|pk)_/;

export function cleanPath(pathname, search) {
  const kept = new URLSearchParams();
  new URLSearchParams(search).forEach((value, key) => {
    if (ALLOWED.has(key) || CAMPAIGN.test(key)) kept.append(key, value);
  });
  const query = kept.toString();
  return pathname + (query ? `?${query}` : "");
}

// La página anterior: si es de la propia web, se limpia igual; si es externa
// (Google, Wikipedia…) queda como está.
export function cleanReferrer(referrer, origin) {
  try {
    const url = new URL(referrer);
    if (url.origin !== origin) return referrer;
    return url.origin + cleanPath(url.pathname, url.search);
  } catch {
    return "";
  }
}
