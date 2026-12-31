"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { FaCheck } from "react-icons/fa";
import {
  ABO_PLACES,
  trackAboClick,
  useAboSeen,
} from "../MatomoAnalytics/aboFunnel";
import DigiAboChip from "./DigiAboChip";
import RecommendBand from "./RecommendBand";
import useAboListenOn from "../DigiAboOffer/useAboListenOn";
import LatamMap from "../DigiAboOffer/LatamMap";
import { withIlaLogo } from "../IlaLogo/IlaInline";

// El mismo pase de la página del Digital-Abo. Se baja recién al acercarse.
const DigitalAboShowcase = dynamic(
  () => import("../../order/digital-abo/DigitalAboShowcase"),
  { ssr: false },
);

// Los títulos van en Oswald: Futura no trae acentos, ñ, ¿, ¡ ni diéresis.
// Franja de la home entre el dossier (termina en "Frühere Ausgaben") y los
// carruseles de artículos: presenta el Digital-Abo.
// Quien ya lo tiene ve en su lugar RecommendBand (recomendarlo).
export default function DigitalAboBand() {
  const t = useTranslations("digitalAbo");
  const locale = useLocale();
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const ref = useRef(null);
  const ctaRef = useAboSeen(ABO_PLACES.home);
  const [isNear, setIsNear] = useState(false);
  const [isWide, setIsWide] = useState(false); // desde md se ve el pase
  const [hasAbo, setHasAbo] = useState(null); // null = todavía no se sabe
  // "Anhören" solo si está encendido para el Digital-Abo (Cuarto)
  const listenOn = useAboListenOn();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setIsNear(true),
      { rootMargin: "800px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const update = () => setIsWide(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (status === "loading") return;
    if (!userId) {
      setHasAbo(false);
      return;
    }
    let alive = true;
    fetch("/api/user/pdf-abo")
      .then((res) => res.json())
      .then((data) => alive && setHasAbo(Boolean(data.hasPdfAbo)))
      .catch(() => alive && setHasAbo(false));
    return () => {
      alive = false;
    };
  }, [status, userId]);

  // Quien ya lo tiene no ve la venta: ve cómo recomendarlo
  if (hasAbo) return <RecommendBand />;

  return (
    <section
      ref={ref}
      aria-labelledby="digital-abo-band"
      className="mx-auto w-full max-w-[1800px] pb-10 sm:px-6 lg:px-4 lg:pb-16"
    >
      <div className="relative -mx-2 grid gap-8 overflow-hidden bg-[#edf4ec] px-6 py-8 dark:bg-[#1e2a1c] sm:mx-0 sm:p-8 xl:grid-cols-[340px_minmax(0,1fr)] xl:items-center xl:gap-10 xl:p-10">
        {/* el mapa del pase, suave, detrás del texto */}
        <LatamMap
          color="#89B881"
          opacity={0.22}
          position="left center"
          className="inset-y-4 left-0 w-full md:w-1/2 xl:w-[420px]"
        />
        <div className="relative grid gap-6 md:grid-cols-2 md:items-center md:gap-10 xl:grid-cols-1 xl:gap-7">
          <div>
            {/* teléfono: alineado con los títulos de las otras secciones */}
            <DigiAboChip className="-mx-4 sm:mx-0" />
            <h2
              id="digital-abo-band"
              className="mt-4 font-oswald text-[32px] font-semibold leading-[1.12] text-[#2c4327] text-balance dark:text-[#a9d0a2] xl:text-[40px]"
            >
              {withIlaLogo(t("heroTitle"))}
            </h2>
            <ul className="mt-4 space-y-2.5 text-base leading-snug text-gray-800 dark:text-gray-200">
              {[
                "bandBenefit1",
                "bandBenefit2",
                "bandBenefit3",
                ...(listenOn ? ["bandBenefitListen"] : []),
              ].map((key) => (
                <li key={key} className="flex items-start gap-2.5">
                  <FaCheck
                    aria-hidden="true"
                    className="mt-1 h-3.5 w-3.5 shrink-0 text-[#557a4c] dark:text-[#89B881]"
                  />
                  {t(key)}
                </li>
              ))}
            </ul>
          </div>

          {/* Precio y botón, juntos: es lo que hay que ver de un vistazo. Sobre
              el verde claro del pase, con su mapa y el filete rojo */}
          <div className="relative overflow-hidden bg-[#89B881] p-5 text-white">
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1 bg-[#BD0E0D]"
            />
            <LatamMap
              opacity={0.18}
              className="inset-2"
              position="right center"
            />
            <div className="relative">
              <p className="flex items-center gap-4">
                <span className="whitespace-nowrap font-futura text-[64px] font-bold leading-none text-white">
                  52 €
                </span>
                <span className="flex flex-col leading-snug">
                  <span className="text-lg font-bold text-white">
                    {t("bandPerYear")}
                  </span>
                  <span className="text-[15px] text-white/90">
                    {t("bandPerIssue")}
                  </span>
                </span>
              </p>
              <Link
                href={`/${locale}/order/digital-abo`}
                ref={ctaRef}
                onClick={() => trackAboClick(ABO_PLACES.home)}
                className="group/cta mt-5 flex min-h-14 items-center justify-center gap-3 bg-gradient-to-r from-[#557a4c] to-[#46663f] px-5 text-lg font-bold text-white shadow-md transition hover:from-[#46663f] hover:to-[#2c4327] hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#46663f]"
              >
                {t("bandCta")}
                <span
                  aria-hidden="true"
                  className="transition-transform group-hover/cta:translate-x-1"
                >
                  →
                </span>
              </Link>
            </div>
          </div>
        </div>
        {/* Alto reservado: el pase llega después. En el teléfono no va: la
            franja ocupaba dos pantallas y el pase ya está en su página. */}
        <div className="relative hidden min-h-[490px] min-w-0 md:block">
          {isWide && isNear && hasAbo === false && <DigitalAboShowcase />}
        </div>
      </div>
    </section>
  );
}
