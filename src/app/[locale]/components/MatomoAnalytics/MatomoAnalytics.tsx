"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { cleanPath, cleanReferrer } from "./cleanUrl";

declare global {
  interface Window {
    _paq: unknown[][];
  }
}

export default function MatomoAnalytics() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [hasConsent, setHasConsent] = useState(false);

  // Escuchar consentimiento inicial y cambios
  useEffect(() => {
    const checkConsent = () => {
      const consent = localStorage.getItem("cookiesAccepted") === "true";
      setHasConsent(consent);
    };

    checkConsent();
    window.addEventListener("cookieConsentChanged", checkConsent);

    return () => {
      window.removeEventListener("cookieConsentChanged", checkConsent);
    };
  }, []);

  // Inicializar Matomo cuando hay consentimiento Y estamos en producción
  useEffect(() => {
    const isProduction =
      typeof window !== "undefined" &&
      (window.location.hostname === "www.ila-web.de" ||
        window.location.hostname === "ila-web.de");

    if (!hasConsent || !isProduction) return;
    if (document.querySelector('script[src*="matomo.js"]')) return;

    const { pathname: path, search, origin } = window.location;
    window._paq = window._paq || [];
    // Sin esto Matomo toma la dirección completa del navegador
    window._paq.push(["setCustomUrl", cleanPath(path, search)]);
    window._paq.push([
      "setReferrerUrl",
      cleanReferrer(document.referrer, origin),
    ]);
    window._paq.push(["trackPageView"]);
    window._paq.push(["enableLinkTracking"]);

    const u = "//matomo.ila-web.de/";
    window._paq.push(["setTrackerUrl", u + "matomo.php"]);
    window._paq.push(["setSiteId", "1"]);

    const script = document.createElement("script");
    script.async = true;
    script.src = u + "matomo.js";
    document.head.appendChild(script);
  }, [hasConsent]);

  // Trackear cambios de ruta (SPA navigation)
  useEffect(() => {
    const isProduction =
      typeof window !== "undefined" &&
      (window.location.hostname === "www.ila-web.de" ||
        window.location.hostname === "ila-web.de");

    if (!hasConsent || !isProduction || !window._paq) return;

    window._paq.push([
      "setCustomUrl",
      cleanPath(pathname, searchParams.toString()),
    ]);
    window._paq.push(["trackPageView"]);
  }, [pathname, searchParams, hasConsent]);

  return null;
}
