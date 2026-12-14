"use client";

import { useEffect, useRef } from "react";
import { readChoice } from "../CookieConsent/cookieChoice";

// Recorrido hacia el Digital-Abo, en eventos de Matomo: categoría "DIGIabo",
// acción = paso, nombre = lugar de la web. Sólo de quienes aceptaron las cookies.
// /api/analytics/digiabo lee estos mismos textos: si cambian acá, cambiar allá
// (y los números ya guardados en Matomo quedan con el texto viejo).
export const ABO_PLACES = {
  favorites: "Favoriten-Fenster",
  articleEnd: "Artikelende",
  home: "Startseite",
};
const OTHER_PLACE = "Andere Wege";
const SOURCE_KEY = "ila-abo-source"; // último lugar donde se hizo clic, hasta cerrar la pestaña

const hasConsent = () => {
  try {
    return readChoice() === "true";
  } catch {
    return false;
  }
};

function track(step, place) {
  if (!hasConsent()) return;
  const host = window.location.hostname;
  if (host !== "www.ila-web.de" && host !== "ila-web.de") {
    console.debug("[matomo]", "DIGIabo", step, place);
    return;
  }
  window._paq = window._paq || [];
  window._paq.push(["trackEvent", "DIGIabo", step, place]);
}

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

// Cuenta la oferta como vista cuando su botón entra en pantalla, una vez.
export function useAboSeen(place) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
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
    return () => observer.disconnect();
  }, [place]);
  return ref;
}
