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
import { DigiAboMark } from "../../order/digital-abo/Wordmark";
import RecommendBand from "./RecommendBand";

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
  const [hasAbo, setHasAbo] = useState(null); // null = todavía no se sabe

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
      <div className="grid gap-8 bg-[#edf4ec] p-5 dark:bg-[#1e2a1c] sm:p-8 xl:grid-cols-[340px_minmax(0,1fr)] xl:items-center xl:gap-10 xl:p-10">
        <div className="grid gap-6 md:grid-cols-2 md:items-center md:gap-10 xl:grid-cols-1 xl:gap-7">
          <div>
            <DigiAboMark glow={false} />
            <h2
              id="digital-abo-band"
              className="mt-4 font-oswald text-[32px] font-semibold leading-[1.12] text-[#2c4327] text-balance dark:text-[#a9d0a2] xl:text-[40px]"
            >
              {t("heroTitle")}
            </h2>
            <ul className="mt-4 space-y-2.5 text-base leading-snug text-gray-800 dark:text-gray-200">
              {["bandBenefit1", "bandBenefit2", "bandBenefit3"].map((key) => (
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

          {/* Precio y botón, juntos: es lo que hay que ver de un vistazo */}
          <div className="border-t-2 border-[#89B881] pt-5 md:border-t-0 md:pt-0 xl:border-t-2 xl:pt-5">
            <p className="flex items-center gap-4">
              <span className="whitespace-nowrap font-futura text-[64px] font-bold leading-none text-[#2c4327] dark:text-white">
                52 €
              </span>
              <span className="flex flex-col leading-snug">
                <span className="text-lg font-bold text-gray-900 dark:text-gray-100">
                  {t("bandPerYear")}
                </span>
                <span className="text-[15px] text-gray-600 dark:text-gray-300">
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
        {/* Alto reservado: el pase llega después */}
        <div className="min-w-0 min-h-[490px]">
          {isNear && hasAbo === false && <DigitalAboShowcase />}
        </div>
      </div>
    </section>
  );
}
