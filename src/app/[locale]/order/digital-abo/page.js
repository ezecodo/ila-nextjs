"use client";

import { useTranslations } from "next-intl";
import AboForm from "../abo/components/AboForm/AboForm";
import DigitalAboShowcase from "./DigitalAboShowcase";
import { DigiAboMark } from "./Wordmark";
import OrderHero from "../OrderHero";
import { useRecommendArrival } from "../../components/MatomoAnalytics/aboFunnel";

export default function DigitalAboPage() {
  const t = useTranslations("digitalAbo");
  // llegada por un link de recomendación (?ref=empfehlung)
  useRecommendArrival();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      {/* ── Hero: bloque recto en verde, texto a la izquierda, la marca ── */}
      <OrderHero
        tone="green"
        title={
          <>
            {t("heroTitle")
                  .split(/(\bila\b)/i)
                  .map((part, i) =>
                    /^ila$/i.test(part) ? (
                      <span
                        key={i}
                        className="lowercase inline-block"
                        style={{
                          fontFamily:
                            "'Futura PT', Futura, 'Jost', var(--font-futura), sans-serif",
                          fontWeight: 600,
                          letterSpacing: "-0.03em",
                          fontSize: "1.5em",
                          lineHeight: 0,
                          verticalAlign: "baseline",
                        }}
                      >
                        ila
                      </span>
                    ) : (
                      part
                    ),
                  )}
          </>
        }
        subtitle={t("heroSubtitle")}
        product={<DigiAboMark glow={false} size="lg" />}
      />

      {/* ── Features ── */}
      <section className="max-w-5xl mx-auto px-4 pt-10 md:pt-14">
        <div className="text-center mb-8">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            {t("featuresTitle")}
          </h2>
          <p className="mt-2 text-gray-500 dark:text-gray-400 text-sm md:text-base max-w-2xl mx-auto">
            {t("featuresSubtitle")}
          </p>
        </div>
        <DigitalAboShowcase />

        {/* ── CTA + precio ── */}
        <div className="mt-10 flex flex-col items-center">
          <a
            href="#form"
            className="inline-block shadow-lg transition-transform duration-200 hover:-translate-y-0.5 no-underline"
          >
            <DigiAboMark glow={false} prefix={t("heroCta")} />
          </a>
          <p className="mt-4 text-gray-700 dark:text-gray-200 font-semibold text-sm md:text-base">
            {t("heroPrice")}
          </p>
        </div>
      </section>

      {/* ── Form ── */}
      <section id="form" className="max-w-4xl mx-auto px-3 md:px-4 pt-12 pb-16 scroll-mt-20">
        <div className="text-center mb-2">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            {t("formTitle")}
          </h2>
          <p className="mt-2 text-gray-500 dark:text-gray-400 text-sm md:text-base">
            {t("formSubtitle")}
          </p>
        </div>
        <AboForm gifts={[]} digital />
      </section>
    </div>
  );
}
