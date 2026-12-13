// Elección sobre las cookies opcionales (sólo Matomo). MatomoAnalytics escucha
// "cookieConsentChanged" y lee la misma clave.
const KEY = "cookiesAccepted";
const OPEN_EVENT = "cookieSettingsOpen";

export const readChoice = () => localStorage.getItem(KEY); // "true" | "false" | null

export function saveChoice(accepted) {
  const withdrawn = !accepted && readChoice() === "true";
  localStorage.setItem(KEY, String(accepted));
  window.dispatchEvent(new Event("cookieConsentChanged"));

  // Si retira el permiso: borrar las cookies de Matomo y recargar, porque el
  // script ya cargado seguiría midiendo.
  if (withdrawn) {
    const root = window.location.hostname.replace(/^www\./, "");
    document.cookie.split("; ").forEach((cookie) => {
      const name = cookie.split("=")[0];
      if (!name.startsWith("_pk_")) return;
      ["", `; domain=.${root}`].forEach((domain) => {
        document.cookie = `${name}=; path=/; max-age=0${domain}`;
      });
    });
    window.location.reload();
  }
}

export const openCookieSettings = () =>
  window.dispatchEvent(new Event(OPEN_EVENT));

export function onCookieSettingsOpen(listener) {
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}
