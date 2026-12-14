"use client";

import Link from "next/link";
import { Dialog } from "@headlessui/react";
import { useLocale, useTranslations } from "next-intl";
import { FaTimes } from "react-icons/fa";
import { DigiAboMark } from "../../order/digital-abo/Wordmark";
import DigiAboPitch from "../DigiAboOffer/DigiAboPitch";
import { ABO_PLACES, trackFreeAccountClick } from "../MatomoAnalytics/aboFunnel";
import { rememberFavorite } from "./pendingFavorite";

// Lo que ve quien quiere guardar un artículo sin tener la sesión abierta:
// primero el Digital-Abo, y al lado la cuenta gratis, que alcanza para guardar.
export default function FavoritePrompt({ articleId, onClose, onLogin }) {
  const t = useTranslations("favorites");
  const locale = useLocale();

  return (
    // El botón vive dentro de tarjetas que son enlaces: los clics de acá no
    // deben llegarles (React los propaga aunque la ventana esté en un portal).
    <div onClick={(e) => e.stopPropagation()}>
      <Dialog
        open
        onClose={onClose}
        className="fixed inset-0 z-[9999] overflow-y-auto bg-black/60"
      >
        <div className="flex min-h-full items-center justify-center p-3">
          <Dialog.Panel className="w-full max-w-md bg-white shadow-2xl dark:bg-gray-900">
            <div className="bg-[#edf4ec] p-5 dark:bg-[#1e2a1c] sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <DigiAboMark glow={false} />
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t("promptClose")}
                  className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center text-gray-600 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                >
                  <FaTimes aria-hidden="true" size={18} />
                </button>
              </div>
              <Dialog.Title className="mt-4 font-oswald text-[26px] font-semibold leading-[1.15] text-[#2c4327] text-balance dark:text-[#a9d0a2] sm:text-[30px]">
                {t("promptTitle")}
              </Dialog.Title>
              <DigiAboPitch place={ABO_PLACES.favorites} onNavigate={onClose} />
            </div>

            <div className="p-5 sm:px-7">
              <p className="text-center text-[15px] text-gray-700 dark:text-gray-300">
                {t("promptFreeText")}
              </p>
              <Link
                href={`/${locale}/auth/signup`}
                onClick={() => {
                  rememberFavorite(articleId);
                  trackFreeAccountClick();
                  onClose();
                }}
                className="mt-3 flex min-h-12 items-center justify-center border border-gray-400 px-5 text-base font-bold text-gray-900 transition-colors hover:border-gray-900 hover:bg-gray-50 dark:border-gray-500 dark:text-gray-100 dark:hover:border-gray-200 dark:hover:bg-gray-800"
              >
                {t("registerButton")}
              </Link>
              <p className="mt-2 text-center text-[15px] text-gray-700 dark:text-gray-300">
                {t("promptHaveAccount")}{" "}
                <button
                  type="button"
                  onClick={() => {
                    rememberFavorite(articleId);
                    onLogin();
                  }}
                  className="min-h-11 px-1 font-bold underline underline-offset-4 hover:text-[#BD0E0D]"
                >
                  {t("promptLogin")}
                </button>
              </p>
            </div>
          </Dialog.Panel>
        </div>
      </Dialog>
    </div>
  );
}
