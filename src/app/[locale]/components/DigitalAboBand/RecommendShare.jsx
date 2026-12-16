"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  FaWhatsapp,
  FaTelegramPlane,
  FaEnvelope,
  FaShareAlt,
  FaLink,
} from "react-icons/fa";
import {
  RECOMMEND_REF,
  trackRecommendShare,
} from "../MatomoAnalytics/aboFunnel";

// Panel para recomendar el Digital-Abo (quien ya lo tiene): "Teilen" nativo en
// el móvil, baldosas iguales (WhatsApp, Telegram, E-Mail) y el link a la vista
// con "Kopieren". Lo usan la franja de la portada (RecommendBand) y el final de
// los artículos (ArticleDossierCTA). Comparte /order/digital-abo con un texto
// listo; el link lleva ?ref=empfehlung, sin datos de quien comparte.
// `place`: de dónde se compartió, para Matomo (ABO_PLACES.home / articleEnd).
const TILE =
  "flex h-[76px] flex-col items-center justify-center gap-1.5 bg-[#557a4c] text-[12px] font-bold text-white transition-colors hover:bg-[#46663f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#46663f]";

/**
 * @param {{ place: string, className?: string }} props
 */
export default function RecommendShare({ place, className = "" }) {
  const t = useTranslations("digitalAbo");
  const tShare = useTranslations("ShareBar");
  const locale = useLocale();
  const [url, setUrl] = useState("");
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setUrl(
      `${window.location.origin}/${locale}/order/digital-abo?ref=${RECOMMEND_REF}`,
    );
    // botón nativo (abre Signal, Instagram… lo que tenga el teléfono)
    setCanShare(
      typeof navigator !== "undefined" && typeof navigator.share === "function",
    );
  }, [locale]);

  const track = (channel) => trackRecommendShare(place, channel);
  const message = t("recommendMessage");
  const text = encodeURIComponent(`${message} ${url}`);

  const copy = async () => {
    track("Link");
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // sin portapapeles: el link está a la vista para copiarlo a mano
    }
  };

  const nativeShare = async () => {
    track("Teilen");
    try {
      await navigator.share({
        title: t("recommendSubject"),
        text: message,
        url,
      });
    } catch {
      // cancelado: nada que hacer
    }
  };

  const channels = [
    {
      key: "WhatsApp",
      aria: tShare("whatsapp"),
      href: `https://wa.me/?text=${text}`,
      icon: <FaWhatsapp aria-hidden="true" size={22} />,
      external: true,
    },
    {
      key: "Telegram",
      aria: tShare("telegram"),
      href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(message)}`,
      icon: <FaTelegramPlane aria-hidden="true" size={20} />,
      external: true,
    },
    {
      key: "E-Mail",
      aria: tShare("email"),
      href: `mailto:?subject=${encodeURIComponent(t("recommendSubject"))}&body=${text}`,
      icon: <FaEnvelope aria-hidden="true" size={19} />,
    },
  ];

  return (
    <div className={className}>
      {canShare && (
        <button
          type="button"
          onClick={nativeShare}
          className="mb-4 flex min-h-12 w-full items-center justify-center gap-2.5 bg-[#557a4c] text-base font-bold text-white transition-colors hover:bg-[#46663f]"
        >
          <FaShareAlt aria-hidden="true" />
          {t("recommendShare")}
        </button>
      )}

      <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-gray-500 dark:text-gray-400">
        {t("recommendShareVia")}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {channels.map((c) => (
          <a
            key={c.key}
            href={c.href}
            aria-label={c.aria}
            onClick={() => track(c.key)}
            {...(c.external
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {})}
            className={TILE}
          >
            {c.icon}
            {c.key}
          </a>
        ))}
      </div>

      {/* El link, a la vista, con su botón */}
      <div className="mt-4 flex h-12 items-stretch border border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-900">
        <span className="flex items-center pl-3 text-gray-400">
          <FaLink aria-hidden="true" size={13} />
        </span>
        <input
          readOnly
          value={url.replace(/^https?:\/\//, "")}
          onFocus={(e) => e.target.select()}
          aria-label={tShare("copyLink")}
          className="min-w-0 flex-1 bg-transparent px-2.5 text-sm text-gray-700 focus:outline-none dark:text-gray-200"
        />
        <button
          type="button"
          onClick={copy}
          aria-live="polite"
          className={`shrink-0 px-4 text-sm font-bold transition-colors ${
            copied
              ? "bg-[#edf4ec] text-[#2c4327]"
              : "bg-gray-100 text-gray-800 hover:bg-[#edf4ec] hover:text-[#2c4327] dark:bg-gray-800 dark:text-gray-100"
          }`}
        >
          {copied ? tShare("copied") : t("recommendCopy")}
        </button>
      </div>
    </div>
  );
}
