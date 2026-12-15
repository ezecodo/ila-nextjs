"use client";

import { useState } from "react";
import { Dialog } from "@headlessui/react";
import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { FaTimes } from "react-icons/fa";
import { DigiAboMark } from "../../order/digital-abo/Wordmark";
import DigiAboPitch from "./DigiAboPitch";
import LoginModal from "../LoginModal/LoginModal";
import { ABO_PLACES } from "../MatomoAnalytics/aboFunnel";

// Lo que ve quien toca una herramienta del Digital-Abo (los botones verdes de la
// ShareBar: escuchar, modo lectura) sin tenerlo: la misma oferta que la ventana
// de favoritos (DigiAboPitch) y, sin sesión, la opción de entrar por si ya lo
// tiene. `feature`: "listen" | "reading".
export default function LockedFeaturePrompt({ feature, onClose }) {
  const t = useTranslations("lockedFeature");
  const { status } = useSession();
  const [showLogin, setShowLogin] = useState(false);

  if (showLogin) {
    return <LoginModal open onClose={onClose} />;
  }

  return (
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
                aria-label={t("close")}
                className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center text-gray-600 transition-colors hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
              >
                <FaTimes aria-hidden="true" size={18} />
              </button>
            </div>
            <Dialog.Title className="mt-4 font-oswald text-[26px] font-semibold leading-[1.15] text-[#2c4327] text-balance dark:text-[#a9d0a2] sm:text-[30px]">
              {t(feature === "listen" ? "titleListen" : "titleReading")}
            </Dialog.Title>
            <p className="mt-2 text-base leading-snug text-gray-800 dark:text-gray-200">
              {t(feature === "listen" ? "textListen" : "textReading")}
            </p>
            <DigiAboPitch place={ABO_PLACES.tools} onNavigate={onClose} />
          </div>

          {status !== "authenticated" && (
            <p className="p-5 text-center text-[15px] text-gray-700 dark:text-gray-300 sm:px-7">
              {t("haveAbo")}{" "}
              <button
                type="button"
                onClick={() => setShowLogin(true)}
                className="min-h-11 px-1 font-bold underline underline-offset-4 hover:text-[#BD0E0D]"
              >
                {t("login")}
              </button>
            </p>
          )}
        </Dialog.Panel>
      </div>
    </Dialog>
  );
}
