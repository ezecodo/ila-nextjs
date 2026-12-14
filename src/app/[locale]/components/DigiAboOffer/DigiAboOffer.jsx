"use client";

import { useTranslations } from "next-intl";
import { DigiAboMark } from "../../order/digital-abo/Wordmark";
import { ABO_PLACES } from "../MatomoAnalytics/aboFunnel";
import DigiAboPitch from "./DigiAboPitch";
import useHasPdfAbo from "./useHasPdfAbo";

// Recuadro verde del Digital-Abo. Quien ya lo tiene no lo ve.
export default function DigiAboOffer({ className = "" }) {
  const t = useTranslations("articleDossierCta");
  const hasAbo = useHasPdfAbo();
  if (hasAbo !== false) return null;

  return (
    <div className={`bg-[#edf4ec] p-5 dark:bg-[#1e2a1c] sm:p-7 ${className}`}>
      <DigiAboMark glow={false} />
      <p className="mt-4 font-oswald text-[24px] font-semibold leading-[1.15] text-[#2c4327] text-balance dark:text-[#a9d0a2] sm:text-[26px]">
        {t("offerAboTitle")}
      </p>
      <DigiAboPitch place={ABO_PLACES.articleEnd} />
    </div>
  );
}
