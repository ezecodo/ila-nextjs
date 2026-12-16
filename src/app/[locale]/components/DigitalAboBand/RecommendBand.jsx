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
import { DigiAboMark } from "../../order/digital-abo/Wordmark";
import {
  RECOMMEND_REF,
  trackRecommendShare,
} from "../MatomoAnalytics/aboFunnel";

// Portada, para quien ya tiene el Digital-Abo: en lugar de la venta (que no
// ve), una franja para recomendarlo. Dos columnas parejas: el mensaje a la
// izquierda y, a la derecha, un panel solo para compartir (baldosas iguales +
// el link a la vista con "Kopieren"). Comparte la página del Digital-Abo con un
// texto listo; el link lleva ?ref=empfehlung (sin datos de quien comparte) para
// contar en Matomo las visitas y pedidos que llegan así. Siempre visible: sin
// "no mostrar más" (decisión de Eze).
const TILE =
  "flex h-[76px] flex-col items-center justify-center gap-1.5 bg-[#557a4c] text-[12px] font-bold text-white transition-colors hover:bg-[#46663f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#46663f]";

export default function RecommendBand() {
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

  const message = t("recommendMessage");
  const text = encodeURIComponent(`${message} ${url}`);

  const copy = async () => {
    trackRecommendShare("Link");
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // sin portapapeles: el link está a la vista para copiarlo a mano
    }
  };

  const nativeShare = async () => {
    trackRecommendShare("Teilen");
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
      label: "WhatsApp",
      aria: tShare("whatsapp"),
      href: `https://wa.me/?text=${text}`,
      icon: <FaWhatsapp aria-hidden="true" size={22} />,
      external: true,
    },
    {
      key: "Telegram",
      label: "Telegram",
      aria: tShare("telegram"),
      href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(message)}`,
      icon: <FaTelegramPlane aria-hidden="true" size={20} />,
      external: true,
    },
    {
      key: "E-Mail",
      label: "E-Mail",
      aria: tShare("email"),
      href: `mailto:?subject=${encodeURIComponent(t("recommendSubject"))}&body=${text}`,
      icon: <FaEnvelope aria-hidden="true" size={19} />,
    },
  ];

  return (
    <section
      aria-labelledby="digital-abo-recommend"
      className="mx-auto w-full max-w-[1800px] pb-10 sm:px-6 lg:px-4 lg:pb-16"
    >
      <div className="relative overflow-hidden bg-[#edf4ec] px-5 py-8 dark:bg-[#1e2a1c] sm:px-8 lg:px-12 lg:py-12">
        {/* trama diagonal suave, como las piezas del Digital-Abo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(-55deg, #2c4327 0px, #2c4327 1px, transparent 1px, transparent 22px)",
          }}
        />

        <div className="relative mx-auto grid max-w-6xl gap-8 md:grid-cols-2 md:items-center lg:gap-16">
          {/* El mensaje */}
          <div>
            <DigiAboMark glow={false} />
            <p className="mt-5 text-[13px] font-bold uppercase tracking-[0.12em] text-[#557a4c] dark:text-[#89B881]">
              {t("recommendKicker")}
            </p>
            <h2
              id="digital-abo-recommend"
              className="mt-1.5 font-oswald text-[32px] font-semibold leading-[1.08] text-[#2c4327] text-balance dark:text-[#a9d0a2] lg:text-[44px]"
            >
              {t("recommendTitle")}
            </h2>
            <p className="mt-3 max-w-md text-base leading-relaxed text-gray-700 dark:text-gray-300 lg:text-[17px]">
              {t("recommendText")}
            </p>
          </div>

          {/* Compartir */}
          <div className="bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.06)] dark:bg-gray-900 sm:p-6">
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
                  onClick={() => trackRecommendShare(c.key)}
                  {...(c.external
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                  className={TILE}
                >
                  {c.icon}
                  {c.label}
                </a>
              ))}
            </div>

            {/* El link, a la vista, con su botón */}
            <div className="mt-4 flex h-12 items-stretch border border-gray-300 dark:border-gray-600">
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
        </div>
      </div>
    </section>
  );
}
