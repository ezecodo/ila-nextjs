"use client";

import { useEffect, useState } from "react";
import {
  FaWhatsapp,
  FaTelegramPlane,
  FaEnvelope,
  FaLink,
  FaPrint,
  FaEdit,
  FaHeadphones,
  FaPause,
  FaBookOpen,
  FaLock,
} from "react-icons/fa";
import LockedFeaturePrompt from "../DigiAboOffer/LockedFeaturePrompt";
import FavoriteButton from "../FavoriteButton/FavoriteButton";
import { useArticleListen } from "../ArticleListen/ArticleListenProvider";
import { useTranslations, useLocale } from "next-intl";
import { useSession } from "next-auth/react";
import Link from "next/link";

// Escritorio: un bloque rectangular continuo, celdas cuadradas pegadas con una
// línea fina entre medio (sin círculos ni espacios). Verde = Digital-Abo
// (escuchar, modo lectura), rojo de marca = compartir y demás.
const CELL =
  "flex h-11 w-11 items-center justify-center text-white transition-colors cursor-pointer";
const CELL_TONE = {
  red: "bg-[#BD0E0D] group-hover:bg-[#a50c0b]",
  green: "bg-[#557a4c] group-hover:bg-[#46663f]",
};
const TIP =
  "pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2 whitespace-nowrap text-white text-xs font-bold px-3 py-1.5 opacity-0 group-hover:opacity-100 transition-opacity shadow-md z-50";
const TIP_TONE = { red: "bg-[#BD0E0D]", green: "bg-[#46663f]" };

// Candadito de las herramientas del Digital-Abo para quien no lo tiene
function LockBadge({ className = "" }) {
  return (
    <FaLock
      aria-hidden="true"
      size={8}
      className={`absolute bottom-0.5 right-0.5 opacity-80 ${className}`}
    />
  );
}

/** Celda con tooltip (solo desktop). tone: "red" (compartir) | "green" (lectura/escucha) */
function ShareItem({ children, label, title, tone = "red", locked = false }) {
  return (
    <div className="relative group hidden md:block">
      <div
        className={`relative ${CELL} ${CELL_TONE[tone]}`}
        title={title}
        aria-label={label}
      >
        {children}
        {locked && <LockBadge />}
      </div>
      <span className={`${TIP} ${TIP_TONE[tone]}`} role="tooltip">
        {label}
      </span>
    </div>
  );
}

export default function ShareBar({
  title,
  stickyTop = 120,
  contentMaxWidth = 1024,
  gapFromContent = 16,
  anchorSelector,
  articleId,
  align = "center",
  className = "",
  onReadingMode,
  showReadingMode = false,
  readingModeLocked = false,
  readingModeLabel = "",
}) {
  const t = useTranslations("ShareBar");
  const tLocked = useTranslations("lockedFeature");
  const locale = useLocale();
  const listen = useArticleListen();
  const listenLabel = listen?.isPlaying
    ? listen.isDE
      ? "Pause"
      : "Pausa"
    : listen?.isPaused
      ? listen.isDE
        ? "Weiter"
        : "Seguir"
      : listen?.isDE
        ? "Anhören"
        : "Escuchar";
  // Herramientas verdes (Digital-Abo): se muestran también a quien no lo tiene;
  // al tocarlas sale la oferta. Escuchar solo si el abo realmente lo incluye.
  const [lockedPrompt, setLockedPrompt] = useState(null); // "listen" | "reading"
  const showListen = listen?.canListen || listen?.aboCanListen;
  const listenLocked = !listen?.canListen;
  const onListen = () =>
    listenLocked ? setLockedPrompt("listen") : listen.toggle();
  const onReading = () =>
    readingModeLocked ? setLockedPrompt("reading") : onReadingMode();
  const lockedSuffix = ` · ${tLocked("locked")}`;
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [left, setLeft] = useState("8px");
  const [computedTop, setComputedTop] = useState(stickyTop);
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";
  // El editor v2 (publilab) está restringido a Eze mientras se termina; el resto
  // de admins van al clásico (la página edit-v2 igual redirige si no coincide).
  const editBase =
    session?.user?.email === "e.zeangeloni@gmail.com" ? "edit-v2" : "edit";
  // En la versión ES del artículo, "editar" abre el editor de traducción; en la
  // versión DE (default) abre el editor del artículo original.
  const editHref =
    locale === "es"
      ? `/dashboard/articles/translate/${articleId}`
      : `/dashboard/articles/${editBase}/${articleId}`;
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") setUrl(window.location.href);
  }, []);

  useEffect(() => {
    const footer = document.querySelector("footer");
    if (!footer) return;
    const observer = new IntersectionObserver(
      ([entry]) => setFooterVisible(entry.isIntersecting),
      { threshold: 0.05 },
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const computeLeft = () => {
      const barWidth = 44;
      if (align === "rightOuter") {
        // Contenedor centrado pero la barra va en el margen DERECHO (el margen
        // izquierdo está ocupado por otro contenido, p. ej. portadas de dossiers).
        const rightEdge = (window.innerWidth + contentMaxWidth) / 2;
        const desired = Math.min(
          window.innerWidth - barWidth - 8,
          rightEdge + gapFromContent,
        );
        setLeft(`${desired}px`);
        return;
      }
      // Si el bloque está pegado a la derecha, todo el gutter queda a la izquierda;
      // si está centrado, el gutter se reparte en dos.
      const gutter =
        align === "right"
          ? window.innerWidth - contentMaxWidth
          : (window.innerWidth - contentMaxWidth) / 2;
      const desired = Math.max(8, gutter - (gapFromContent + barWidth));
      setLeft(`${desired}px`);
    };
    computeLeft();
    window.addEventListener("resize", computeLeft);
    return () => window.removeEventListener("resize", computeLeft);
  }, [contentMaxWidth, gapFromContent, align]);

  useEffect(() => {
    if (!anchorSelector) return;
    const el = document.querySelector(anchorSelector);
    if (!el) return;
    const updateTop = () => {
      const rect = el.getBoundingClientRect();
      const scrollTop =
        window.pageYOffset || document.documentElement.scrollTop || 0;
      setComputedTop(rect.top + scrollTop);
    };
    updateTop();
    window.addEventListener("resize", updateTop);
    window.addEventListener("load", updateTop);
    setTimeout(updateTop, 0);
    return () => {
      window.removeEventListener("resize", updateTop);
      window.removeEventListener("load", updateTop);
    };
  }, [anchorSelector]);

  const encodedTitle = encodeURIComponent(title || t("defaultShareTitle"));
  const encodedURL = encodeURIComponent(url);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      alert(t("copyError"));
    }
  };

  const handlePrint = () => {
    if (typeof window !== "undefined") window.print();
  };

  return (
    <>
      {/* Desktop */}
      <div
        className={`hidden md:flex fixed z-40 flex-col divide-y divide-white/20 shadow-md print:hidden transition-opacity duration-300 ${footerVisible ? "opacity-0 pointer-events-none" : "opacity-100"} ${className}`}
        style={{ top: computedTop, left }}
        aria-label={t("ariaShare")}
      >
        {/* Escuchar (TTS) — destacado en verde. Al activar la escucha, el hover
            sobre el ícono abre el reproductor (velocidad, voz, progreso). */}
        {showListen && (
          <div className="relative group hidden md:block">
            <button
              onClick={onListen}
              data-tour="listen"
              className={`relative ${CELL} ${CELL_TONE.green}`}
              title={listenLocked ? listenLabel + lockedSuffix : listenLabel}
              aria-label={listenLocked ? listenLabel + lockedSuffix : listenLabel}
            >
              {listenLocked && <LockBadge />}
              {listen.isPlaying ? (
                <FaPause size={16} />
              ) : (
                <FaHeadphones size={18} />
              )}
            </button>

            {/* Tooltip (cuando la escucha no está activa) */}
            {!listen.active && (
              <span className={`${TIP} ${TIP_TONE.green}`} role="tooltip">
                {listenLocked ? listenLabel + lockedSuffix : listenLabel}
              </span>
            )}

            {/* Reproductor (hover, escucha activa) */}
            {listen.active && listen.controls && (
              <div className="absolute left-full top-1/2 -translate-y-1/2 pl-2 z-50 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                <div className="w-80 border border-gray-200 dark:border-gray-700 bg-white/95 dark:bg-gray-900/95 backdrop-blur shadow-xl rounded-none px-4 py-3">
                  {listen.controls}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Modo lectura — destacado en verde */}
        {showReadingMode && onReadingMode && (
          <button
            onClick={onReading}
            data-tour="reader"
            className="hidden md:block"
          >
            <ShareItem
              tone="green"
              locked={readingModeLocked}
              label={
                readingModeLocked
                  ? readingModeLabel + lockedSuffix
                  : readingModeLabel
              }
              title={readingModeLabel}
            >
              <FaBookOpen size={18} />
            </ShareItem>
          </button>
        )}

        {/* Favorito */}
        {articleId != null && (
          <ShareItem label={t("favorite")} title={t("favorite")}>
            <FavoriteButton articleId={articleId} variant="icon" />
          </ShareItem>
        )}

        {/* WhatsApp */}
        <a
          href={`https://wa.me/?text=${encodedTitle}%20${encodedURL}`}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden md:block"
        >
          <ShareItem label={t("whatsapp")} title={t("whatsapp")}>
            <FaWhatsapp size={18} />
          </ShareItem>
        </a>

        {/* Telegram */}
        <a
          href={`https://t.me/share/url?url=${encodedURL}&text=${encodedTitle}`}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden md:block"
        >
          <ShareItem label={t("telegram")} title={t("telegram")}>
            <FaTelegramPlane size={18} />
          </ShareItem>
        </a>

        {/* Email */}
        <a
          href={`mailto:?subject=${encodedTitle}&body=${encodedURL}`}
          className="hidden md:block"
        >
          <ShareItem label={t("email")} title={t("email")}>
            <FaEnvelope size={18} />
          </ShareItem>
        </a>

        {/* Copiar enlace */}
        <button onClick={handleCopy} className="hidden md:block">
          <ShareItem
            label={copied ? t("copied") : t("copyLink")}
            title={t("copyLink")}
          >
            <FaLink size={18} />
          </ShareItem>
        </button>

        {/* Imprimir */}
        <button onClick={handlePrint} className="hidden md:block">
          <ShareItem label={t("print")} title={t("printTooltip")}>
            <FaPrint size={18} />
          </ShareItem>
        </button>

        {/* Editar artículo (solo admin) */}
        {isAdmin && articleId != null && (
          <Link
            href={editHref}
            className="hidden md:block"
          >
            <ShareItem label={t("editLink")} title="Editar artículo">
              <FaEdit size={18} />
            </ShareItem>
          </Link>
        )}
      </div>

      {/* Aviso “copiado” (desktop) */}
      <div
        className={`hidden md:block fixed z-50 text-xs text-white font-bold bg-[#BD0E0D] px-3 py-1.5 shadow-lg transition-opacity print:hidden ${
          copied
            ? "opacity-100 scale-100"
            : "opacity-0 scale-90 pointer-events-none"
        }`}
        style={{ top: computedTop, left: `calc(${left} + 52px)` }} // al lado del bloque
        aria-live="polite"
      >
        {t("copied")}
      </div>

      {/* Mobile */}
      <div className="fixed bottom-0 left-0 right-0 w-screen overflow-x-hidden bg-[#BD0E0D] text-white z-50 md:hidden print:hidden">
        <div className="flex justify-around items-center py-2">
          {showListen && (
            <button
              onClick={onListen}
              data-tour="listen"
              className="relative bg-[#557a4c] p-1.5 transition-colors"
              title={listenLabel}
              aria-label={listenLocked ? listenLabel + lockedSuffix : listenLabel}
            >
              {listenLocked && <LockBadge />}
              {listen.isPlaying ? (
                <FaPause size={18} />
              ) : (
                <FaHeadphones size={18} />
              )}
            </button>
          )}

          {showReadingMode && onReadingMode && (
            <button
              onClick={onReading}
              data-tour="reader"
              className="relative bg-[#557a4c] p-1.5 transition-colors"
              title={readingModeLabel}
              aria-label={
                readingModeLocked
                  ? readingModeLabel + lockedSuffix
                  : readingModeLabel
              }
            >
              {readingModeLocked && (
                <LockBadge />
              )}
              <FaBookOpen size={18} />
            </button>
          )}

          {articleId != null && (
            <div className="hover:bg-white/10 p-1.5 transition-colors cursor-pointer">
              <FavoriteButton articleId={articleId} variant="icon" />
            </div>
          )}

          <a
            href={`https://wa.me/?text=${encodedTitle}%20${encodedURL}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:bg-white/10 p-1.5 transition-colors"
            title={t("whatsapp")}
            aria-label={t("whatsapp")}
          >
            <FaWhatsapp size={18} />
          </a>

          <a
            href={`https://t.me/share/url?url=${encodedURL}&text=${encodedTitle}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:bg-white/10 p-1.5 transition-colors"
            title={t("telegram")}
            aria-label={t("telegram")}
          >
            <FaTelegramPlane size={18} />
          </a>

          <a
            href={`mailto:?subject=${encodedTitle}&body=${encodedURL}`}
            className="hover:bg-white/10 p-1.5 transition-colors"
            title={t("email")}
            aria-label={t("email")}
          >
            <FaEnvelope size={18} />
          </a>

          <button
            onClick={handleCopy}
            className="hover:bg-white/10 p-1.5 transition-colors relative"
            title={t("copyLink")}
            aria-label={t("copyLink")}
          >
            <FaLink size={18} />
            {copied && (
              <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[10px] font-bold bg-white text-red-600 px-2 py-0.5 rounded shadow">
                OK
              </span>
            )}
          </button>

          <button
            onClick={handlePrint}
            className="hover:bg-white/10 p-1.5 transition-colors"
            title={t("printTooltip")}
            aria-label={t("printAria")}
          >
            <FaPrint size={18} />
          </button>

          {isAdmin && articleId != null && (
            <Link
              href={editHref}
              className="hover:bg-white/10 p-1.5 transition-colors"
              title="Editar artículo"
              aria-label="Editar artículo"
            >
              <FaEdit size={18} />
            </Link>
          )}
        </div>
      </div>

      {lockedPrompt && (
        <LockedFeaturePrompt
          feature={lockedPrompt}
          onClose={() => setLockedPrompt(null)}
        />
      )}
    </>
  );
}
