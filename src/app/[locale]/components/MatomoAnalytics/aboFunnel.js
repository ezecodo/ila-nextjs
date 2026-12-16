"use client";

import { useCallback, useEffect, useRef } from "react";
import { readChoice } from "../CookieConsent/cookieChoice";

// Recorrido hacia el Digital-Abo, en eventos de Matomo: categoría "DIGIabo",
// acción = paso, nombre = lugar de la web. Sólo de quienes aceptaron las cookies.
// /api/analytics/digiabo lee estos mismos textos: si cambian acá, cambiar allá
// (y los números ya guardados en Matomo quedan con el texto viejo).
// `home` es la franja verde de la portada; `dossier`, el botón del módulo del
// dossier actual (tapa + botones), arriba de todo en la portada; `tools`, la
// ventana que sale al tocar escuchar/modo lectura sin tener el abo.
export const ABO_PLACES = {
  favorites: "Favoriten-Fenster",
  articleEnd: "Artikelende",
  home: "Startseite",
  dossier: "Dossier-Modul",
  tools: "Lese-Werkzeuge", // botones verdes de la ShareBar sin el abo
  heftInhalt: "Heft-Inhalt", // exclusivo con candado en "Editorial und Inhalt"
  // llegó por el link que compartió alguien con el abo (?ref=empfehlung)
  recommend: "Empfehlung",
};
// Parámetro del link de recomendación (sin datos de quien lo compartió)
export const RECOMMEND_REF = "empfehlung";
const OTHER_PLACE = "Andere Wege";
const SOURCE_KEY = "ila-abo-source"; // último lugar donde se hizo clic, hasta cerrar la pestaña

export const hasConsent = () => {
  try {
    return readChoice() === "true";
  } catch {
    return false;
  }
};

// Evento de Matomo, sólo con permiso de cookies. Fuera de ila-web.de se escribe
// en la consola. También lo usa heftFunnel.js (categoría "Heft").
export function trackEvent(category, action, name, value) {
  if (!hasConsent()) return;
  const event = ["trackEvent", category, action, name];
  if (typeof value === "number") event.push(value);
  const host = window.location.hostname;
  if (host !== "www.ila-web.de" && host !== "ila-web.de") {
    console.debug("[matomo]", ...event.slice(1));
    return;
  }
  window._paq = window._paq || [];
  window._paq.push(event);
}

const track = (step, place) => trackEvent("DIGIabo", step, place);

export function trackAboClick(place) {
  if (!hasConsent()) return;
  try {
    sessionStorage.setItem(SOURCE_KEY, place);
  } catch {
    // sin almacenamiento: el pedido se cuenta como "Andere Wege"
  }
  track("Klick", place);
}

export function trackAboOrder() {
  let place = null;
  try {
    place = sessionStorage.getItem(SOURCE_KEY);
    sessionStorage.removeItem(SOURCE_KEY);
  } catch {
    // ídem
  }
  track("Bestellt", place || OTHER_PLACE);
}

// Quien en la ventana de favoritos elige la cuenta gratis
export const trackFreeAccountClick = () =>
  track("Gratis-Konto", ABO_PLACES.favorites);

// Cuenta la oferta como vista cuando su botón entra en pantalla, una vez por
// montaje. Devuelve un ref de función: así también sirve para un botón que
// aparece después (p. ej. el módulo del dossier, que espera a las ediciones).
export function useAboSeen(place) {
  const observerRef = useRef(null);
  useEffect(() => () => observerRef.current?.disconnect(), []);
  return useCallback(
    (el) => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      if (!el || !place) return;
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          observer.disconnect();
          track("Gesehen", place);
        },
        { threshold: 0.6 },
      );
      observer.observe(el);
      observerRef.current = observer;
    },
    [place],
  );
}

// Quien tiene el abo comparte el Digital-Abo (RecommendShare, en la portada y
// al final de los artículos): acción "Empfohlen", nombre = "lugar: canal"
// (p. ej. "Artikelende: WhatsApp"). No entra en el panel por lugar: se ve en
// Matomo, Ereignisse.
export const trackRecommendShare = (place, channel) =>
  trackEvent("DIGIabo", "Empfohlen", `${place}: ${channel}`);

// En la página del Digital-Abo: si se llegó por un link de recomendación, se
// cuenta como clic desde "Empfehlung" (y un pedido posterior, también)
export function useRecommendArrival() {
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("ref") === RECOMMEND_REF)
        trackAboClick(ABO_PLACES.recommend);
    } catch {
      // sin URL legible: nada que contar
    }
  }, []);
}
