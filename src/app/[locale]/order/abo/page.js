"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import AboForm, {
  ABO_PLANS,
  PRAEMIE_TYPES,
} from "./components/AboForm/AboForm";
import OrderHero, { HeroCovers } from "../OrderHero";
import PraemiePicker from "./PraemiePicker";
import dynamic from "next/dynamic";
import { DigiAboMark } from "../digital-abo/Wordmark";
import { useStickUnderHeader } from "../../components/SectionsHeader/useStickUnderHeader";
import { compactHeader } from "../../components/compactHeader";

// La vitrina del Digital-Abo (compacta), a la derecha del hero en escritorio:
// se baja recién cuando se elige el Digital-Abo
const DigitalAboShowcase = dynamic(
  () => import("../digital-abo/DigitalAboShowcase"),
  { ssr: false },
);

// Nombre, precio y descripción de cada tipo (mismas claves que el formulario)
const PLAN_KEYS = {
  NORMAL: "normal",
  NORMAL_PDF: "normalPdf",
  SUPPORTER: "supporter",
  REDUCED: "reduced",
  TRIAL: "trial",
};
// Cuántos Hefte muestra el hero: los que llegan con ese Abo
const COVERS_FOR = { TRIAL: 3 };
const COVERS_DEFAULT = 10;

// Selector de tipos dentro del hero: rectángulos sobre el color del hero; el
// elegido, en blanco. "Beliebt" (Digital-Abo) en verde.
function AboTypeTabs({ value, onChange, t }) {
  return (
    <div role="radiogroup" aria-label={t("type")}>
      <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-white/70">
        {t("type")}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {ABO_PLANS.map((plan) => {
          const active = value === plan.type;
          const digi = plan.type === "NORMAL_PDF";
          const accent = digi ? "text-[#46663f]" : "text-[#BD0E0D]";
          return (
            <button
              key={plan.type}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(plan.type)}
              className={`relative flex flex-col items-start border px-3 pb-2.5 pt-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                active
                  ? `border-white bg-white ${accent}`
                  : "border-white/35 text-white hover:border-white hover:bg-white/10"
              }`}
            >
              {plan.popular && (
                <span className="absolute -top-2 right-2 bg-[#557a4c] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-white">
                  {t("popularLabel")}
                </span>
              )}
              <span className="text-[11px] font-black uppercase leading-tight tracking-wide">
                {t(plan.nameKey)}
              </span>
              <span className="mt-1 font-oswald text-lg font-semibold leading-none">
                {t(plan.priceKey)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function AboPage() {
  const t = useTranslations("abo");
  const tDigital = useTranslations("digitalAbo");
  const locale = useLocale();
  // Tipo de Abo: se elige en el hero y el formulario lo sigue. Arranca en el
  // Digital-Abo (el que más queremos vender); el Normalabo, al lado.
  const [aboType, setAboType] = useState("NORMAL_PDF");
  const [gifts, setGifts] = useState([]);
  // Prämie elegida arriba del formulario. Se guarda aunque se cambie a un tipo
  // sin Prämie (vuelve si se vuelve), pero solo viaja con los que la llevan.
  const [giftId, setGiftId] = useState(null);
  const withPraemie = PRAEMIE_TYPES.includes(aboType);
  const chosenGift = withPraemie ? gifts.find((g) => g.id === giftId) : null;
  const giftName = (g) =>
    (locale === "es" && g.isTranslatedES && g.nameES) || g.name;
  // Las tapas de los últimos Hefte, para el hero
  const [covers, setCovers] = useState([]);
  const formRef = useRef(null);
  const fieldsRef = useRef(null);
  const heroRef = useRef(null);
  // Móvil: el tipo elegido queda a la vista al bajar al formulario
  const stickyRef = useRef(null);
  useStickUnderHeader(stickyRef);

  useEffect(() => {
    fetch("/api/editions?fields=card&published=true")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!Array.isArray(data)) return;
        setCovers(
          data
            .filter((e) => e.coverImage)
            .slice(0, COVERS_DEFAULT)
            .map((e) => ({
              src: e.coverImage,
              issue: `ila ${e.number}`,
              alt: `ila ${e.number}`,
            })),
        );
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    async function loadGifts() {
      try {
        const res = await fetch("/api/gifts");
        const data = await res.json();
        setGifts(data);
      } catch (err) {
        console.error("Error cargando premios:", err);
      }
    }
    loadGifts();
  }, []);

  const plan = PLAN_KEYS[aboType] || PLAN_KEYS.NORMAL;
  const digital = aboType === "NORMAL_PDF";
  const goToTypes = () =>
    heroRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  // Baja a un elemento dejándolo entero a la vista: descuenta el header y, en
  // el móvil, la barra del tipo pegada debajo. El header grande de escritorio
  // se compacta al bajar y la página sube 128 px: se compacta primero y se mide
  // recién con el header ya chico (si no, se pasa de largo).
  const scrollToEl = (getEl, delay = 0) => {
    const scroll = () => {
      const el = getEl();
      if (!el) return;
      const header = document.querySelector("header");
      const sticky = stickyRef.current;
      const covered =
        (header?.getBoundingClientRect().height || 0) +
        (sticky && sticky.offsetParent ? sticky.offsetHeight : 0);
      const y = el.getBoundingClientRect().top + window.scrollY - covered - 16;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    };
    const header = document.querySelector("header");
    if ((header?.getBoundingClientRect().height || 0) > 100) {
      compactHeader();
      setTimeout(scroll, Math.max(delay, 350)); // lo que tarda en achicarse
    } else {
      setTimeout(scroll, delay);
    }
  };
  // Botón del hero: a la Prämie (o al formulario, si el tipo no tiene)
  const goToForm = () => scrollToEl(() => formRef.current);
  // Prämie elegida: al formulario (un respiro para ver la marca de elegida)
  const goToFormFields = () => scrollToEl(() => fieldsRef.current, 450);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      {/* ── Hero: selector de tipos arriba y, debajo, el tipo elegido. Digital-
          Abo: verde, su marca y lo que trae; los impresos: los Hefte que
          llegan (10 al año; Probeabo: 3) ── */}
      <div ref={heroRef} className="scroll-mt-16">
        <OrderHero
          stableHeight
          tone={digital ? "green" : "red"}
          top={<AboTypeTabs value={aboType} onChange={setAboType} t={t} />}
          kicker={`${t(`${plan}Name`)} · ${t(`${plan}Price`)}`}
          title={
            digital
              ? tDigital("heroTitle")
              : // el Abo elegido, no un "Abonnement abschließen" genérico
                t("heroTitleFor", { name: t(`${plan}Name`) })
          }
          subtitle={
            aboType === "NORMAL"
              ? t("heroSubtitle")
              : aboType === "SUPPORTER"
                ? // lo que lo distingue del Normalabo: los 10 € extra de apoyo
                  t("details.supporter.intro")
                : t(`${plan}Desc`)
          }
          points={
            digital
              ? t.raw("details.normal_pdf.benefits").slice(0, 4)
              : aboType === "TRIAL"
                ? // 3 Hefte y sin Prämie: no "10 Ausgaben" ni "Prämie"
                  [t("trialPoint"), t("benefit2")]
                : [t("benefit1"), t("benefit2")]
          }
          cta={
            <>
              <button
                type="button"
                onClick={goToForm}
                className={`inline-flex min-h-12 items-center gap-2.5 bg-white px-6 text-base font-bold transition-colors hover:bg-white/90 ${
                  digital ? "text-[#46663f]" : "text-[#BD0E0D]"
                }`}
              >
                {t("heroCta")}
                <span aria-hidden="true">↓</span>
              </button>
            </>
          }
          product={
            digital ? (
              <>
                {/* escritorio: la vitrina de funciones; móvil: la marca */}
                <div className="hidden w-[420px] md:block">
                  <DigitalAboShowcase compact />
                </div>
                <div className="md:hidden">
                  <DigiAboMark glow={false} size="lg" />
                </div>
              </>
            ) : (
              // caja de ancho fijo (escritorio) y tapas centradas: las 3 del Probeabo quedan al
              // medio (no pegadas a la derecha) y el hero no salta al cambiar
              <div className="flex w-full justify-center lg:w-[560px]">
                <HeroCovers
                  covers={covers}
                  max={COVERS_FOR[aboType] || COVERS_DEFAULT}
                  width={140}
                  // escritorio: las 10 más abiertas; tablet y móvil, al lado o
                  // debajo del texto, más apretadas para que entren
                  maxWidth={560}
                  maxWidthMobile={360}
                  wideFrom={1024}
                  spread={aboType === "TRIAL" ? 0.8 : 0.42}
                />
              </div>
            )
          }
        />
      </div>

      {/* ── Móvil: el tipo elegido, pegado bajo el header mientras se llena el
          formulario; "Ändern" vuelve al selector del hero ── */}
      <div
        ref={stickyRef}
        className={`sticky z-30 -mx-2 flex items-center justify-between gap-3 px-4 py-2.5 text-white sm:-mx-3 md:hidden ${
          digital ? "bg-[#46663f]" : "bg-[#BD0E0D]"
        }`}
        style={{ top: 55 }}
      >
        <span className="min-w-0 truncate text-sm font-bold">
          {t(`${plan}Name`)}
          <span className="font-normal text-white/80">
            {" "}
            · {t(`${plan}Price`)}
          </span>
        </span>
        <button
          type="button"
          onClick={goToTypes}
          className="shrink-0 border border-white/60 px-2.5 py-1 text-xs font-bold"
        >
          {t("heroChange")} <span aria-hidden="true">↑</span>
        </button>
      </div>

      {/* ── Prämie (tipos que la llevan) y formulario; el botón del hero lleva acá ── */}
      <div ref={formRef}>
        {withPraemie && (
          <PraemiePicker
            gifts={gifts}
            value={giftId}
            onChange={setGiftId}
            onChosen={goToFormFields}
          />
        )}
      </div>
      <div
        ref={fieldsRef}
        className="mx-auto max-w-4xl px-3 pb-14 pt-8 md:px-4"
      >
        {/* La Prämie elegida, al empezar el formulario: confirma y permite cambiarla */}
        {chosenGift && (
          <div className="mb-5 flex items-center gap-3 border-l-[3px] border-[#BD0E0D] bg-white py-2.5 pl-3 pr-3 shadow-sm dark:bg-gray-900">
            {chosenGift.imageUrl && (
              <span className="relative h-12 w-9 shrink-0">
                <Image
                  src={chosenGift.imageUrl}
                  alt=""
                  fill
                  sizes="36px"
                  className="object-contain"
                />
              </span>
            )}
            <span className="min-w-0 flex-1 text-sm leading-snug">
              <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[#BD0E0D]">
                {t("praemieYours")}
              </span>
              <span className="block truncate font-bold text-gray-900 dark:text-gray-100">
                {giftName(chosenGift)}
              </span>
            </span>
            <button
              type="button"
              onClick={goToForm}
              className="shrink-0 border border-gray-300 px-2.5 py-1 text-xs font-bold text-gray-700 hover:border-[#BD0E0D] hover:text-[#BD0E0D] dark:border-gray-600 dark:text-gray-200"
            >
              {t("heroChange")} <span aria-hidden="true">↑</span>
            </button>
          </div>
        )}
        <AboForm
          gifts={gifts}
          onTypeChange={setAboType}
          selectedType={aboType}
          selectedGiftId={withPraemie ? giftId : null}
          typeInHero
        />
      </div>
    </div>
  );
}
