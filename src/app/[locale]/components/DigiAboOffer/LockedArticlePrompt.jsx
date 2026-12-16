"use client";

import { useState } from "react";
import Image from "next/image";
import { Dialog } from "@headlessui/react";
import { useLocale, useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { FaTimes } from "react-icons/fa";
import { DigiAboMark } from "../../order/digital-abo/Wordmark";
import DigiAboPitch from "./DigiAboPitch";
import LoginModal from "../LoginModal/LoginModal";
import { ABO_PLACES } from "../MatomoAnalytics/aboFunnel";
import {
  LockIcon,
  useReleaseDate,
  useReleaseLabel,
} from "../Editions/HeroArticleCards";

const stripHTML = (html) =>
  (html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Lo que ve quien toca un artículo exclusivo que todavía no puede leer (panel
// "Editorial und Inhalt" de la portada): el artículo (foto, título, bajada,
// Vorspann), cuándo se libera para todos y la oferta del Digital-Abo. Mismo
// marco que LockedFeaturePrompt. Se mide en Matomo como "Heft-Inhalt".
export default function LockedArticlePrompt({ article, onClose }) {
  const t = useTranslations("dossiers");
  const tLocked = useTranslations("lockedFeature");
  const locale = useLocale();
  const { status } = useSession();
  const [showLogin, setShowLogin] = useState(false);
  const release = useReleaseLabel(article.publicationDate);
  const releaseDate = useReleaseDate(article.publicationDate);

  if (showLogin) {
    return <LoginModal open onClose={onClose} />;
  }

  const isES = locale === "es" && article.isTranslatedES;
  const title = (isES && article.titleES) || article.title;
  const subtitle = (isES && article.subtitleES) || article.subtitle;
  const intro = stripHTML(
    (isES && article.previewTextES) || article.previewText,
  );
  const image = article.images?.[0];
  const authors = article.authors?.map((a) => a.name).join(", ");

  return (
    <Dialog
      open
      onClose={onClose}
      className="fixed inset-0 z-[9999] overflow-y-auto bg-black/60"
    >
      <div className="flex min-h-full items-center justify-center p-3">
        <Dialog.Panel className="relative w-full max-w-lg bg-white shadow-2xl dark:bg-gray-900">
          <button
            type="button"
            onClick={onClose}
            aria-label={tLocked("close")}
            className="absolute right-1 top-1 z-10 flex h-11 w-11 items-center justify-center bg-white/80 text-gray-700 transition-colors hover:text-gray-900 dark:bg-gray-900/80 dark:text-gray-300 dark:hover:text-white"
          >
            <FaTimes aria-hidden="true" size={18} />
          </button>

          {image?.url && (
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-gray-100 dark:bg-gray-800">
              <Image
                src={image.url}
                alt=""
                fill
                sizes="(max-width: 640px) 100vw, 512px"
                className="object-cover"
              />
            </div>
          )}

          <div className="p-5 sm:p-7">
            <p className="flex items-center gap-2 text-[12px] font-semibold leading-none text-gray-500 dark:text-gray-400">
              <span className="bg-[#557a4c] px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-white">
                {t("tocExclusiveBadge")}
              </span>
              <span className="inline-flex items-center gap-1">
                <LockIcon />
                {release}
              </span>
            </p>
            <Dialog.Title
              lang={isES ? "es" : "de"}
              className="mt-3 font-oswald text-[24px] font-semibold leading-[1.15] text-[#2b2b2b] text-balance hyphens-auto dark:text-gray-100 sm:text-[28px]"
            >
              {title}
            </Dialog.Title>
            {subtitle && (
              <p className="mt-1.5 text-[15px] font-semibold leading-snug text-gray-800 dark:text-gray-200">
                {subtitle}
              </p>
            )}
            {intro && (
              <p className="mt-3 line-clamp-5 text-[15px] leading-relaxed text-gray-700 dark:text-gray-300">
                {intro}
              </p>
            )}
            {authors && (
              <p className="mt-3 text-[13px] text-gray-500 dark:text-gray-400">
                {authors}
              </p>
            )}
          </div>

          <div className="bg-[#edf4ec] p-5 dark:bg-[#1e2a1c] sm:p-7">
            <DigiAboMark glow={false} />
            <p className="mt-3 font-oswald text-[22px] font-semibold leading-[1.15] text-[#2c4327] text-balance dark:text-[#a9d0a2]">
              {t("lockedPromptTitle")}
            </p>
            <DigiAboPitch place={ABO_PLACES.heftInhalt} onNavigate={onClose} />
            <p className="mt-4 text-center text-[14px] text-gray-600 dark:text-gray-300">
              {releaseDate
                ? t("lockedPromptWait", { date: releaseDate })
                : t("lockedPromptWaitSoon")}
            </p>
          </div>

          {status !== "authenticated" && (
            <p className="p-5 text-center text-[15px] text-gray-700 dark:text-gray-300 sm:px-7">
              {tLocked("haveAbo")}{" "}
              <button
                type="button"
                onClick={() => setShowLogin(true)}
                className="min-h-11 px-1 font-bold underline underline-offset-4 hover:text-[#BD0E0D]"
              >
                {tLocked("login")}
              </button>
            </p>
          )}
        </Dialog.Panel>
      </div>
    </Dialog>
  );
}
