"use client";

import { useTranslations } from "next-intl";
import DigiAboChip from "./DigiAboChip";
import { ABO_PLACES } from "../MatomoAnalytics/aboFunnel";
import RecommendShare from "./RecommendShare";
import LatamMap from "../DigiAboOffer/LatamMap";

// Portada, para quien ya tiene el Digital-Abo: en lugar de la venta (que no
// ve), una franja para recomendarlo. Dos columnas parejas: el mensaje a la
// izquierda y, a la derecha, el panel de compartir (RecommendShare, el mismo
// del final de los artículos). Siempre visible: sin "no mostrar más"
// (decisión de Eze).
export default function RecommendBand() {
  const t = useTranslations("digitalAbo");

  return (
    <section
      aria-labelledby="digital-abo-recommend"
      className="mx-auto w-full max-w-[1800px] pb-10 sm:px-6 lg:px-4 lg:pb-16"
    >
      <div className="relative -mx-2 overflow-hidden bg-[#edf4ec] px-6 py-8 dark:bg-[#1e2a1c] sm:mx-0 sm:px-8 lg:px-12 lg:py-12">
        {/* trama diagonal suave, como las piezas del Digital-Abo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(-55deg, #2c4327 0px, #2c4327 1px, transparent 1px, transparent 22px)",
          }}
        />

        <LatamMap
          color="#89B881"
          opacity={0.25}
          position="left center"
          className="inset-y-4 left-0 w-full md:w-1/2"
        />
        <div className="relative mx-auto grid max-w-6xl grid-cols-1 gap-8 md:grid-cols-2 md:items-center lg:gap-16">
          {/* El mensaje */}
          <div>
            {/* teléfono: alineado con los títulos de las otras secciones */}
            <DigiAboChip className="-mx-4 sm:mx-0" />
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
            <RecommendShare place={ABO_PLACES.home} />
          </div>
        </div>
      </div>
    </section>
  );
}
