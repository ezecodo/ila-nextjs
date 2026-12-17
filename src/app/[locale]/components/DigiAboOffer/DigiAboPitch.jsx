"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { FaCheck } from "react-icons/fa";
import { trackAboClick, useAboSeen } from "../MatomoAnalytics/aboFunnel";
import useAboListenOn from "./useAboListenOn";

// Ventajas, precio y botón del Digital-Abo. Lo comparten la ventana de favoritos
// y el final de los artículos. `place` (ABO_PLACES) es el lugar que se cuenta en Matomo.
export default function DigiAboPitch({ place, onNavigate }) {
  const t = useTranslations("favorites");
  const tAbo = useTranslations("digitalAbo");
  const locale = useLocale();
  const seenRef = useAboSeen(place);
  // "Anhören" solo si está encendido para el Digital-Abo (Cuarto)
  const listenOn = useAboListenOn();
  const benefits = [
    "promptBenefit1",
    "promptBenefit2",
    "promptBenefit3",
    ...(listenOn ? ["promptBenefitListen"] : []),
  ];

  return (
    <>
      <ul className="mt-4 space-y-2.5 text-base leading-snug text-gray-800 dark:text-gray-200">
        {benefits.map((key) => (
          <li key={key} className="flex items-start gap-2.5">
            <FaCheck
              aria-hidden="true"
              className="mt-1 h-3.5 w-3.5 shrink-0 text-[#557a4c] dark:text-[#89B881]"
            />
            {t(key)}
          </li>
        ))}
      </ul>
      <p className="mt-5 flex items-center gap-3">
        <span className="whitespace-nowrap font-futura text-[44px] font-bold leading-none text-[#2c4327] dark:text-white">
          52 €
        </span>
        <span className="flex flex-col leading-snug">
          <span className="font-bold text-gray-900 dark:text-gray-100">
            {tAbo("bandPerYear")}
          </span>
          <span className="text-[15px] text-gray-600 dark:text-gray-300">
            {tAbo("bandPerIssue")}
          </span>
        </span>
      </p>
      <Link
        href={`/${locale}/order/digital-abo`}
        ref={seenRef}
        onClick={() => {
          trackAboClick(place);
          onNavigate?.();
        }}
        className="group/cta mt-5 flex min-h-12 items-center justify-center gap-3 bg-gradient-to-r from-[#557a4c] to-[#46663f] px-5 text-lg font-bold text-white shadow-md transition hover:from-[#46663f] hover:to-[#2c4327] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#46663f]"
      >
        {t("promptAboCta")}
        <span
          aria-hidden="true"
          className="transition-transform group-hover/cta:translate-x-1"
        >
          →
        </span>
      </Link>
    </>
  );
}
