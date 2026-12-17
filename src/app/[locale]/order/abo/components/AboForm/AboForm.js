"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { trackAboOrder } from "../../../../components/MatomoAnalytics/aboFunnel";
import { useTranslations } from "next-intl";
import GiftSelector from "./GiftSelector";
import TermsCheckboxes from "./TermsCheckboxes";
import LatamMap from "../../../../components/DigiAboOffer/LatamMap";
import useAboListenOn from "../../../../components/DigiAboOffer/useAboListenOn";
import { BOT_TRAP_FIELD, BOT_STARTED_FIELD } from "@/lib/botGuard";
import PromoGiftForm, { PromoBanner } from "../PromoForm/PromoGiftSection";
// Estilos compartidos del formulario. El color sale de variables CSS que pone
// el <form> según el contexto (rojo impreso / verde Digital-Abo):
// --abo-accent (color), --abo-tint (fondo suave), --abo-ring (halo de foco).
const FIELD =
  "block w-full h-12 px-3.5 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-[15px] text-gray-900 dark:text-gray-100 transition-[border-color,box-shadow] hover:border-gray-400 focus:outline-none focus:border-[color:var(--abo-accent)] focus:shadow-[0_0_0_3px_var(--abo-ring)]";
const SELECT_ARROW = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%236b7280' stroke-width='1.6'/%3E%3C/svg%3E\")",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 14px center",
  backgroundSize: "12px 8px",
};
const LABEL =
  "block mb-1.5 text-[13px] font-semibold text-gray-800 dark:text-gray-200";

function InfoBox({ children }) {
  return (
    <div className="border-l-[3px] border-[color:var(--abo-accent)] bg-[color:var(--abo-tint)] px-5 py-4 text-[15px] leading-relaxed text-gray-800 dark:bg-gray-800 dark:text-gray-100 whitespace-pre-line">
      {children}
    </div>
  );
}

// Caja de beneficios del Digital-Abo con impronta ila: franja verde de marca con
// trama diagonal + encabezado, y lista en rectángulos con marcadores verdes.
function DigitalAboInfo({ lead, benefits: baseBenefits }) {
  // "Anhören" solo si está encendido para el Digital-Abo (Cuarto)
  const tAbo = useTranslations("digitalAbo");
  const listenOn = useAboListenOn();
  const benefits = listenOn
    ? [...baseBenefits, tAbo("formBenefitListen")]
    : baseBenefits;
  return (
    <div className="relative overflow-hidden border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm">
      <div className="relative bg-[#89B881] px-5 py-5 pr-[30%] overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.12] pointer-events-none"
          style={{
            backgroundImage:
              "repeating-linear-gradient(-55deg, #fff 0px, #fff 1px, transparent 1px, transparent 18px)",
          }}
        />
        {/* el mapa del pase, a la derecha */}
        <LatamMap
          opacity={0.22}
          position="right center"
          className="inset-y-1 right-3 w-1/3"
        />
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1 bg-[#BD0E0D]"
        />
        <p
          className="relative text-white text-[15px] sm:text-base leading-snug"
          dangerouslySetInnerHTML={{ __html: lead }}
        />
      </div>
      <ul className="divide-y divide-gray-100 dark:divide-gray-800">
        {benefits.map((b, i) => (
          <li key={i} className="flex items-start gap-3 px-5 py-3">
            <span className="mt-0.5 shrink-0 w-5 h-5 bg-[#89B881] flex items-center justify-center">
              <svg
                className="w-3 h-3 text-white"
                fill="none"
                viewBox="0 0 12 12"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M2 6l3 3 5-5"
                />
              </svg>
            </span>
            <span className="text-[14px] sm:text-[15px] text-gray-800 dark:text-gray-200 leading-snug">
              {b}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Bloque del formulario: hoja blanca; con `step` + `title`, cabecera con el
// número del paso en un cuadrado de color y el título en Oswald
function Card({ children, className = "", step, title }) {
  return (
    <section
      className={`bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-[0_1px_3px_rgba(0,0,0,0.05)] p-5 md:p-8 ${className}`}
    >
      {title && (
        <div className="mb-6 flex items-center gap-3">
          {step && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-[color:var(--abo-accent)] font-oswald text-lg font-semibold text-white">
              {step}
            </span>
          )}
          <h3 className="font-oswald text-[22px] font-semibold leading-tight text-gray-900 dark:text-gray-100 md:text-2xl">
            {title}
          </h3>
          <span className="ml-1 h-px flex-1 bg-gray-200 dark:bg-gray-700" />
        </div>
      )}
      {children}
    </section>
  );
}

function SelectField({ label, children, ...props }) {
  return (
    <div>
      {label && <label className={LABEL}>{label}</label>}
      <select
        {...props}
        className={`${FIELD} appearance-none pr-10 cursor-pointer`}
        style={SELECT_ARROW}
      >
        {children}
      </select>
    </div>
  );
}

// El placeholder repetía la etiqueta (aspecto de formulario viejo): no se usa
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function InputField({ label, required, error, placeholder, ...props }) {
  return (
    <div>
      <label className={LABEL}>
        {label}
        {required && (
          <span className="text-[color:var(--abo-accent)] ml-0.5">*</span>
        )}
      </label>
      <input
        {...props}
        required={required}
        className={`${FIELD} ${error ? "!border-red-500" : ""}`}
      />
      {error && (
        <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}

// Opción como baldosa: la elegida, con borde y fondo del color del contexto
function RadioButton({ label, ...props }) {
  return (
    <label className="group flex min-h-12 cursor-pointer items-center gap-3 border border-gray-300 bg-white px-4 py-3 transition-colors hover:border-gray-400 has-[:checked]:border-[color:var(--abo-accent)] has-[:checked]:bg-[color:var(--abo-tint)] has-[:focus-visible]:shadow-[0_0_0_3px_var(--abo-ring)] dark:border-gray-600 dark:bg-gray-900 dark:has-[:checked]:bg-gray-800">
      <input type="radio" {...props} className="sr-only" />
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-gray-300 transition-colors group-has-[:checked]:border-[color:var(--abo-accent)] dark:border-gray-500">
        <span className="h-2.5 w-2.5 rounded-full bg-[color:var(--abo-accent)] opacity-0 transition-opacity group-has-[:checked]:opacity-100" />
      </span>
      <span className="text-[15px] font-medium text-gray-800 dark:text-gray-200">
        {label}
      </span>
    </label>
  );
}

function buildInitialForm(digital) {
  return {
    type: digital ? "NORMAL_PDF" : "NORMAL",
    format: digital ? "PDF" : "PRINT",
    salutation: "",
    institution: "",
    addressExtra: "",
    firstName: "",
    lastName: "",
    street: "",
    zip: "",
    city: "",
    country: "Deutschland",
    phone: "",
    email: "",
    giftId: null,
    donationExtra: "",
    trialVariant: "NORMAL",
    isGift: false,
    giftRecipientName: "",
    giftRecipientEmail: "",
    giftRecipientStreet: "",
    giftRecipientZip: "",
    giftRecipientCity: "",
    giftRecipientCountry: "Deutschland",
    giftDelivery: "to_payer",
    giftSubscriptionDuration: "ONE_YEAR",
    termsAccepted: false,
    withdrawalAccepted: false,
    dataConsentAccepted: false,
    promoGiftEnabled: false,
    promoGiftRecipientName: "",
    promoGiftRecipientEmail: "",
    promoGiftRecipientStreet: "",
    promoGiftRecipientZip: "",
    promoGiftRecipientCity: "",
    promoGiftRecipientCountry: "Deutschland",
  };
}

// Tipos con Prämie: solo los Abos impresos de un año. El Probeabo y el
// Digital-Abo no llevan (vale también en el servidor: api/subscriptions).
// Montos de Förderung para elegir con un toque (mínimo 10 €)
const DONATION_PRESETS = [10, 20, 30, 50];

export const PRAEMIE_TYPES = ["NORMAL", "SUPPORTER", "REDUCED"];

// Tipos de Abo (tarjetas del formulario y selector del hero en /order/abo).
// El Digital-Abo va primero y con "Beliebt": es lo que más queremos vender
// (y no cuesta imprenta ni envío).
export const ABO_PLANS = [
  {
    type: "NORMAL_PDF",
    nameKey: "normalPdfName",
    priceKey: "normalPdfPrice",
    descKey: "normalPdfDesc",
    popular: true,
  },
  {
    type: "NORMAL",
    nameKey: "normalName",
    priceKey: "normalPrice",
    descKey: "normalDesc",
  },
  {
    type: "SUPPORTER",
    nameKey: "supporterName",
    priceKey: "supporterPrice",
    descKey: "supporterDesc",
  },
  {
    type: "REDUCED",
    nameKey: "reducedName",
    priceKey: "reducedPrice",
    descKey: "reducedDesc",
  },
  {
    type: "TRIAL",
    nameKey: "trialName",
    priceKey: "trialPrice",
    descKey: "trialDesc",
  },
];

// onTypeChange: avisa el tipo elegido (la página del Abo lo muestra en el hero).
// typeInHero: el hero elige y presenta el tipo (selector + beneficios), así
// que acá no van las tarjetas ni el recuadro de beneficios del Digital-Abo.
// selectedType: el tipo elegido en el hero.
// selectedGiftId: la Prämie elegida arriba del formulario (PraemiePicker); con
// typeInHero el selector de Prämie de abajo no se muestra.
export default function AboForm({
  gifts,
  digital = false,
  onTypeChange,
  typeInHero = false,
  selectedType,
  selectedGiftId,
}) {
  const t = useTranslations("abo");

  // Con selectedType (hero de /order/abo) el formulario arranca en ese tipo:
  // si arrancara en NORMAL, lo informaría al cargar y pisaría la elección
  const [form, setForm] = useState(() => {
    const initial = buildInitialForm(digital);
    return selectedType
      ? {
          ...initial,
          type: selectedType,
          format: selectedType === "NORMAL_PDF" ? "PDF" : "PRINT",
        }
      : initial;
  });
  const [activeBanner, setActiveBanner] = useState(null);

  // Contra bots (ver src/lib/botGuard.js): cuándo se abrió el formulario y el
  // campo trampa oculto
  const startedAtRef = useRef(0);
  const [trap, setTrap] = useState("");
  useEffect(() => {
    startedAtRef.current = Date.now();
  }, []);

  // Förderabo: monto propio (si no, uno de DONATION_PRESETS)
  const [customDonation, setCustomDonation] = useState(false);
  const [donationError, setDonationError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState(null); // "success" | "error"

  useEffect(() => {
    onTypeChange?.(form.type);
  }, [form.type, onTypeChange]);

  // Prämie elegida afuera (sección de arriba del formulario)
  useEffect(() => {
    if (selectedGiftId !== undefined && selectedGiftId !== form.giftId) {
      setForm((prev) => ({ ...prev, giftId: selectedGiftId }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGiftId]);

  // Tipo elegido afuera (selector del hero)
  useEffect(() => {
    if (selectedType && selectedType !== form.type) {
      setForm((prev) => ({ ...prev, type: selectedType }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedType]);

  const handleChange = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  useEffect(() => {
    if (form.type === "NORMAL_PDF" && form.format !== "PDF") {
      setForm((prev) => ({ ...prev, format: "PDF" }));
    } else if (form.type !== "NORMAL_PDF" && form.format !== "PRINT") {
      setForm((prev) => ({ ...prev, format: "PRINT" }));
    }
    if (form.type === "SUPPORTER" && !form.donationExtra) {
      // el precio "ab 69 €" ya cuenta 10 € de Förderung
      setForm((prev) => ({ ...prev, donationExtra: "10" }));
    }
    if (form.type !== "SUPPORTER") {
      setDonationError("");
      setCustomDonation(false);
      if (form.donationExtra) {
        setForm((prev) => ({ ...prev, donationExtra: "" }));
      }
    }
    if (!PRAEMIE_TYPES.includes(form.type) && form.giftId) {
      setForm((prev) => ({ ...prev, giftId: null }));
    }
    if (form.type !== "TRIAL" && form.trialVariant) {
      setForm((prev) => ({ ...prev, trialVariant: "NORMAL" }));
    }
  }, [form.type]);
  useEffect(() => {
    async function fetchActiveBanner() {
      try {
        const res = await fetch("/api/banners?position=top");
        const data = await res.json();
        if (data && data.length > 0) {
          setActiveBanner(data[0]);
        }
      } catch (err) {
        console.error("Error loading banner:", err);
      }
    }
    fetchActiveBanner();
  }, []);

  const onDonationChange = (val) => {
    if (val === "") {
      setDonationError("");
      handleChange("donationExtra", "");
      return;
    }
    if (!/^\d+$/.test(val)) {
      setDonationError(t("details.supporter.amountInteger"));
      handleChange("donationExtra", val);
      return;
    }
    const num = parseInt(val, 10);
    if (num < 10) {
      setDonationError(t("details.supporter.amountMinError"));
    } else {
      setDonationError("");
    }
    handleChange("donationExtra", val);
  };

  const canSubmit = useMemo(() => {
    if (form.type === "SUPPORTER") {
      if (!form.donationExtra || donationError) return false;
    }
    if (form.type === "TRIAL") {
      if (!["NORMAL", "REDUCED"].includes(form.trialVariant)) return false;
    }
    if (
      !form.termsAccepted ||
      !form.withdrawalAccepted ||
      !form.dataConsentAccepted
    )
      return false;
    if (
      !form.firstName ||
      !form.lastName ||
      !form.street ||
      !form.zip ||
      !form.city ||
      !form.email
    ) {
      return false;
    }
    // Validar datos del Probe Abo de promoción
    if (form.promoGiftEnabled) {
      if (
        !form.promoGiftRecipientName ||
        !form.promoGiftRecipientStreet ||
        !form.promoGiftRecipientZip ||
        !form.promoGiftRecipientCity
      ) {
        return false;
      }
    }
    return true;
  }, [form, donationError]);

  async function handleSubmit(e) {
    e.preventDefault();
    const payload = {
      ...form,
      donationExtra:
        form.type === "SUPPORTER" && form.donationExtra && !donationError
          ? parseInt(form.donationExtra, 10)
          : null,
      giftSubscriptionDuration: form.isGift
        ? form.giftSubscriptionDuration
        : null,
      // una Prämie elegida antes de cambiar a Probeabo/Digital-Abo no viaja
      giftId: PRAEMIE_TYPES.includes(form.type) ? form.giftId : null,
      [BOT_TRAP_FIELD]: trap,
      [BOT_STARTED_FIELD]: startedAtRef.current,
    };

    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        next: { revalidate: 0 },
      });

      const data = await res.json();
      if (data.success) {
        setSubmitResult("success");
        if (payload.format === "PDF") trackAboOrder();
        setForm(buildInitialForm(digital));
        setCustomDonation(false);
        setDonationError("");
        if (typeof window !== "undefined")
          window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setSubmitResult("error");
      }
    } catch {
      setSubmitResult("error");
    } finally {
      setSubmitting(false);
    }
  }

  const plans = ABO_PLANS;

  // Verde de la sub-marca cuando el Abo es el Digital-Abo: en su página o
  // elegido en /order/abo (no según la página, si no el formulario quedaba rojo)
  const green = digital || form.type === "NORMAL_PDF";

  // Pasos numerados: ¿regalo? (no en Probeabo) → datos → confirmar
  // (Förderabo: primero la Förderung)
  const stepSupport = form.type === "SUPPORTER" ? 1 : null;
  const stepGift =
    form.type !== "TRIAL" ? (stepSupport ? 2 : 1) : null;
  const stepData = (stepGift || stepSupport || 0) + 1;
  const stepTerms = stepData + 1;
  // Förderabo: Abo normal + Förderung = total por año (el precio del
  // Normalabo sale de su texto, "59 €/Jahr")
  const basePrice = parseInt(t("normalPrice").match(/\d+/)?.[0] || "", 10);
  const extra = parseInt(form.donationExtra, 10);
  const supporterTotal =
    form.type === "SUPPORTER" && basePrice && extra >= 10 && !donationError
      ? { base: basePrice, extra, total: basePrice + extra }
      : null;

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-4xl mx-auto space-y-5 pt-2"
      style={{
        "--abo-accent": green ? "#557a4c" : "#BD0E0D",
        "--abo-tint": green ? "#edf4ec" : "#fdf3f2",
        "--abo-ring": green
          ? "rgba(85,122,76,0.22)"
          : "rgba(189,14,13,0.16)",
      }}
    >
      {/* Campo trampa: fuera de la vista y del teclado, sin autocompletar;
          una persona no lo llena, un bot sí (botGuard) */}
      <div
        aria-hidden="true"
        style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}
      >
        <label>
          Website
          <input
            type="text"
            name={BOT_TRAP_FIELD}
            tabIndex={-1}
            autoComplete="off"
            value={trap}
            onChange={(e) => setTrap(e.target.value)}
          />
        </label>
      </div>

      {/* ── Tipo de Suscripción — Pricing cards (oculto en modo digital y
          cuando el selector está en el hero) ── */}
      {!digital && !typeInHero && (
        <div>
          <p className="text-xs font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">
            {t("type")}
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {plans.map((plan) => {
              const active = form.type === plan.type;
              // Digital-Abo: verde (sub-marca) en vez del rojo del impreso
              const digi = plan.type === "NORMAL_PDF";
              const accentText = digi ? "text-[#557a4c]" : "text-[#BD0E0D]";
              return (
                <button
                  key={plan.type}
                  type="button"
                  onClick={() => handleChange("type", plan.type)}
                  className={`relative flex flex-col p-3 border-2 text-left transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#BD0E0D] ${
                    active
                      ? digi
                        ? "border-[#557a4c] bg-[#edf4ec] dark:bg-[#1e2a1c] shadow-md"
                        : "border-[#BD0E0D] bg-red-50 dark:bg-red-900/20 shadow-md"
                      : digi
                        ? "border-gray-200 dark:border-gray-700 hover:border-[#89B881] bg-white dark:bg-gray-800"
                        : "border-gray-200 dark:border-gray-700 hover:border-red-300 dark:hover:border-red-700 bg-white dark:bg-gray-800"
                  }`}
                >
                  {plan.popular && (
                    <span
                      className={`absolute -top-2.5 left-3 text-white text-[9px] font-black uppercase tracking-widest px-2 py-0.5 ${plan.type === "NORMAL_PDF" ? "bg-[#557a4c]" : "bg-[#BD0E0D]"}`}
                    >
                      {t("popularLabel")}
                    </span>
                  )}
                  <span
                    className={`text-[11px] font-black uppercase tracking-wide leading-tight mb-1 ${active ? accentText : "text-gray-500 dark:text-gray-400"}`}
                  >
                    {t(plan.nameKey)}
                  </span>
                  <span
                    className={`text-base font-black leading-none mb-1.5 ${active ? accentText : "text-gray-900 dark:text-gray-100"}`}
                  >
                    {t(plan.priceKey)}
                  </span>
                  <span className="text-[10px] text-gray-400 dark:text-gray-500 leading-tight">
                    {t(plan.descKey)}
                  </span>
                  {active && (
                    <span
                      className={`absolute bottom-2 right-2 w-4 h-4 flex items-center justify-center ${digi ? "bg-[#557a4c]" : "bg-[#BD0E0D]"}`}
                    >
                      <svg
                        className="w-2.5 h-2.5 text-white"
                        fill="none"
                        viewBox="0 0 12 12"
                        stroke="currentColor"
                        strokeWidth={3}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M2 6l3 3 5-5"
                        />
                      </svg>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Info dinámica — justo debajo de las pricing cards */}
      {form.type === "NORMAL" && <InfoBox>{t("details.normal.info")}</InfoBox>}

      {form.type === "NORMAL_PDF" && !typeInHero && (
        <DigitalAboInfo
          lead={t.raw("details.normal_pdf.lead")}
          benefits={t.raw("details.normal_pdf.benefits")}
        />
      )}

      {/* Förderabo: la Förderung a la vista, como un paso (antes estaba
          detrás de "Förderung anpassen" y vacía: el Abo no se podía enviar) */}
      {form.type === "SUPPORTER" && (
        <Card step={stepSupport} title={t("details.supporter.title")}>
          <p className="mb-5 text-[15px] leading-relaxed text-gray-700 dark:text-gray-300">
            {t("details.supporter.intro")}
          </p>

          <div
            role="radiogroup"
            aria-label={t("details.supporter.amountLabel")}
            className="grid grid-cols-2 gap-3 sm:grid-cols-5"
          >
            {DONATION_PRESETS.map((amount) => {
              const active =
                !customDonation && form.donationExtra === String(amount);
              return (
                <button
                  key={amount}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setCustomDonation(false);
                    onDonationChange(String(amount));
                  }}
                  className={`flex h-14 flex-col items-center justify-center border font-oswald text-xl font-semibold transition-colors ${
                    active
                      ? "border-[color:var(--abo-accent)] bg-[color:var(--abo-accent)] text-white"
                      : "border-gray-300 bg-white text-gray-900 hover:border-[color:var(--abo-accent)] dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100"
                  }`}
                >
                  {amount} €
                </button>
              );
            })}
            <button
              type="button"
              role="radio"
              aria-checked={customDonation}
              onClick={() => setCustomDonation(true)}
              className={`col-span-2 flex h-14 items-center justify-center border px-2 text-sm font-bold transition-colors sm:col-span-1 ${
                customDonation
                  ? "border-[color:var(--abo-accent)] bg-[color:var(--abo-tint)] text-[color:var(--abo-accent)]"
                  : "border-gray-300 bg-white text-gray-700 hover:border-[color:var(--abo-accent)] dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
              }`}
            >
              {t("details.supporter.other")}
            </button>
          </div>

          {customDonation && (
            <div className="mt-4">
              <label className={LABEL}>
                {t("details.supporter.amountLabel")}
              </label>
              <div className="flex items-center gap-2">
                <input
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoFocus
                  value={form.donationExtra}
                  onChange={(e) => onDonationChange(e.target.value)}
                  placeholder="10"
                  className={`${FIELD} !w-32 text-right`}
                />
                <span className="text-lg font-semibold text-gray-700 dark:text-gray-300">
                  €
                </span>
              </div>
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                {t("details.supporter.amountHint")}
              </p>
            </div>
          )}
          {donationError && (
            <p className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">
              {donationError}
            </p>
          )}

          {/* la cuenta, en vivo */}
          {supporterTotal && (
            <p className="mt-5 flex flex-wrap items-baseline gap-x-2 border-t border-gray-200 pt-4 text-[15px] text-gray-700 dark:border-gray-700 dark:text-gray-300">
              {t("details.supporter.total", supporterTotal)}
            </p>
          )}

          <p className="mt-4 text-[13px] leading-relaxed text-gray-500 dark:text-gray-400">
            {t("details.supporter.adjustText")}
          </p>
        </Card>
      )}

      {form.type === "REDUCED" && (
        <InfoBox>{t("details.reduced.info")}</InfoBox>
      )}

      {form.type === "TRIAL" && (
        <Card>
          <InfoBox>{t("details.trial.info")}</InfoBox>

          <div className="mt-4 space-y-3">
            <RadioButton
              label={t("details.trial.variantNormal")}
              name="trialVariant"
              value="NORMAL"
              checked={form.trialVariant === "NORMAL"}
              onChange={(e) => handleChange("trialVariant", e.target.value)}
            />
            <RadioButton
              label={t("details.trial.variantReduced")}
              name="trialVariant"
              value="REDUCED"
              checked={form.trialVariant === "REDUCED"}
              onChange={(e) => handleChange("trialVariant", e.target.value)}
            />
          </div>
        </Card>
      )}

      {/* ── Card que contiene el ¿regalo? ── */}
      {form.type !== "TRIAL" && (
        <Card step={stepGift} title={t("giftQuestion")}>
          {/* Regalo */}
          <div>
            <div className="grid grid-cols-2 gap-3">
              <RadioButton
                label={t("giftYes")}
                name="isGift"
                value="true"
                checked={form.isGift === true}
                onChange={() => handleChange("isGift", true)}
              />
              <RadioButton
                label={t("giftNo")}
                name="isGift"
                value="false"
                checked={form.isGift === false}
                onChange={() => handleChange("isGift", false)}
              />
            </div>
          </div>
          {form.isGift && (
            <div className="mt-6 border-l-[3px] border-[color:var(--abo-accent)] bg-gray-50 p-5 dark:bg-gray-900/40 md:p-6">
              <h4 className="mb-4 font-oswald text-lg font-semibold text-gray-900 dark:text-gray-100">
                {t("giftRecipientTitle")}
              </h4>
              {/* Laufzeit */}
              <div className="mb-6">
                <SelectField
                  label={t("giftDurationLabel")}
                  value={form.giftSubscriptionDuration}
                  onChange={(e) =>
                    handleChange("giftSubscriptionDuration", e.target.value)
                  }
                >
                  <option value="ONE_YEAR">{t("giftDurationOneYear")}</option>
                  <option value="UNTIL_CANCELLED">
                    {t("giftDurationUntilCancelled")}
                  </option>
                </SelectField>
                <p className="text-[13px] leading-relaxed text-gray-600 dark:text-gray-400 mt-2">
                  {t("giftDurationInfo")}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-5">
                <InputField
                  label={t("giftRecipientName")}
                  type="text"
                  placeholder={t("giftRecipientName")}
                  value={form.giftRecipientName}
                  onChange={(e) =>
                    handleChange("giftRecipientName", e.target.value)
                  }
                  required
                />

                <InputField
                  label={t("giftRecipientEmail")}
                  type="email"
                  placeholder={t("giftRecipientEmail")}
                  value={form.giftRecipientEmail}
                  onChange={(e) =>
                    handleChange("giftRecipientEmail", e.target.value)
                  }
                />

                <InputField
                  label={t("giftRecipientStreet")}
                  type="text"
                  placeholder={t("giftRecipientStreet")}
                  value={form.giftRecipientStreet}
                  onChange={(e) =>
                    handleChange("giftRecipientStreet", e.target.value)
                  }
                />

                <InputField
                  label={t("giftRecipientZip")}
                  type="text"
                  placeholder={t("giftRecipientZip")}
                  value={form.giftRecipientZip}
                  onChange={(e) =>
                    handleChange("giftRecipientZip", e.target.value)
                  }
                />

                <InputField
                  label={t("giftRecipientCity")}
                  type="text"
                  placeholder={t("giftRecipientCity")}
                  value={form.giftRecipientCity}
                  onChange={(e) =>
                    handleChange("giftRecipientCity", e.target.value)
                  }
                />

                <InputField
                  label={t("giftRecipientCountry")}
                  type="text"
                  placeholder={t("giftRecipientCountry")}
                  value={form.giftRecipientCountry}
                  onChange={(e) =>
                    handleChange("giftRecipientCountry", e.target.value)
                  }
                />
              </div>
            </div>
          )}
        </Card>
      )}

      {/* 🎁 Banner y Formulario de Promo - Solo si hay banner activo con promo Y es Normal/Supporter */}
      {activeBanner?.hasPromoForm &&
        (form.type === "NORMAL" || form.type === "SUPPORTER") && (
          <>
            <PromoBanner />
            <PromoGiftForm form={form} handleChange={handleChange} />
          </>
        )}
      {/* Datos Personales */}
      <Card
        step={stepData}
        title={form.isGift ? t("payerTitle") : t("personalDataTitle")}
      >
        <div className="space-y-5">
          {/* Primera fila: Saludo, Nombre, Apellido */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-4 gap-y-5">
            <SelectField
              label={t("salutation")}
              value={form.salutation}
              onChange={(e) => handleChange("salutation", e.target.value)}
            >
                <option value="">{t("salutation_none")}</option>
                <option value="Herr">{t("mr")}</option>
                <option value="Frau">{t("mrs")}</option>
                <option value="Divers">{t("diverse")}</option>
            </SelectField>

            <InputField
              label={t("firstName")}
              type="text"
              placeholder={t("firstName")}
              value={form.firstName}
              onChange={(e) => handleChange("firstName", e.target.value)}
              required
            />

            <InputField
              label={t("lastName")}
              type="text"
              placeholder={t("lastName")}
              value={form.lastName}
              onChange={(e) => handleChange("lastName", e.target.value)}
              required
            />
          </div>

          {/* Segunda fila: Institución y Dirección extra */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-5">
            <InputField
              label={t("institution")}
              type="text"
              placeholder={t("institution")}
              value={form.institution}
              onChange={(e) => handleChange("institution", e.target.value)}
            />

            <InputField
              label={t("addressExtra")}
              type="text"
              placeholder={t("addressExtra")}
              value={form.addressExtra}
              onChange={(e) => handleChange("addressExtra", e.target.value)}
            />
          </div>

          {/* Tercera fila: Calle y Código Postal */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-5">
            <InputField
              label={t("street")}
              type="text"
              placeholder={t("street")}
              value={form.street}
              onChange={(e) => handleChange("street", e.target.value)}
              required
            />

            <InputField
              label={t("zip")}
              type="text"
              placeholder={t("zip")}
              value={form.zip}
              onChange={(e) => handleChange("zip", e.target.value)}
              required
            />
          </div>

          {/* Cuarta fila: Ciudad y País */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-5">
            <InputField
              label={t("city")}
              type="text"
              placeholder={t("city")}
              value={form.city}
              onChange={(e) => handleChange("city", e.target.value)}
              required
            />

            <InputField
              label={t("country")}
              type="text"
              placeholder={t("country")}
              value={form.country}
              onChange={(e) => handleChange("country", e.target.value)}
            />
          </div>

          {/* Quinta fila: Teléfono y Email */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-5">
            <InputField
              label={t("phone")}
              type="tel"
              placeholder={t("phone")}
              value={form.phone}
              onChange={(e) => handleChange("phone", e.target.value)}
            />

            <InputField
              label={t("email")}
              type="email"
              placeholder={t("email")}
              value={form.email}
              onChange={(e) => handleChange("email", e.target.value)}
              required
            />
          </div>
        </div>
      </Card>

      {/* Regalo y Términos */}
      {/* Prämie elegida arriba: acá solo a dónde se manda, y solo tiene
          sentido si el Abo es un regalo */}
      {typeInHero &&
        PRAEMIE_TYPES.includes(form.type) &&
        form.giftId &&
        form.isGift && (
          <Card>
            <SelectField
              label={t("giftDeliveryLabel")}
              value={form.giftDelivery || "to_payer"}
              onChange={(e) => handleChange("giftDelivery", e.target.value)}
            >
              <option value="to_payer">{t("giftDeliverySelf")}</option>
              <option value="to_recipient">
                {t("giftDeliveryGiftAddress")}
              </option>
            </SelectField>
          </Card>
        )}
      {!typeInHero && PRAEMIE_TYPES.includes(form.type) && !digital && (
        <GiftSelector
          gifts={gifts}
          selectedGiftId={form.giftId}
          onSelect={(giftId) => handleChange("giftId", giftId)}
          giftDelivery={form.giftDelivery}
          onDeliveryChange={(value) => handleChange("giftDelivery", value)}
        />
      )}

      <Card step={stepTerms} title={t("termsTitle")}>
        <TermsCheckboxes form={form} handleChange={handleChange} />
      </Card>

      {/* Botón de envío */}
      <div>
        <button
          type="submit"
          disabled={!canSubmit || submitting}
          className={`group flex h-14 w-full items-center justify-center gap-3 font-oswald text-xl font-semibold tracking-wide transition-colors ${
            canSubmit && !submitting
              ? green
                ? "bg-[#557a4c] text-white hover:bg-[#46663f]"
                : "bg-[#BD0E0D] text-white hover:bg-[#a50c0b]"
              : "cursor-not-allowed bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
          }`}
        >
          {submitting
            ? t("submitting")
            : (() => {
                // el nombre del Abo elegido ("Förderabo abschließen")
                const plan = ABO_PLANS.find((p) => p.type === form.type);
                return plan
                  ? t("submitFor", { name: t(plan.nameKey) })
                  : t("submit");
              })()}
          {!submitting && (
            <span
              aria-hidden="true"
              className="transition-transform group-enabled:group-hover:translate-x-1"
            >
              →
            </span>
          )}
        </button>
        {!canSubmit && !submitting && (
          <p className="mt-2 text-center text-[13px] text-gray-500 dark:text-gray-400">
            {t("submitHint")}
          </p>
        )}
      </div>

      {submitResult && (
        <SubmitFeedback
          status={submitResult}
          t={t}
          onClose={() => setSubmitResult(null)}
        />
      )}
    </form>
  );
}

/* Modal de feedback post-envío (reemplaza el alert() nativo). Estética de
   marca: banda de color con trama diagonal + onda blanca, check/cruz animado,
   tipografía Futura. Verde para éxito, rojo para error. */
function SubmitFeedback({ status, t, onClose }) {
  const isSuccess = status === "success";
  const accent = isSuccess ? "#89B881" : "#BD0E0D";

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-[fadeIn_0.25s_ease]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-md bg-white dark:bg-gray-900 shadow-2xl overflow-hidden animate-[scaleIn_0.35s_cubic-bezier(0.16,1,0.3,1)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header con color de marca + trama + onda */}
        <div
          className="relative px-6 pt-9 pb-12 text-center"
          style={{ backgroundColor: accent }}
        >
          <div
            className="absolute inset-0 opacity-[0.12] pointer-events-none"
            style={{
              backgroundImage:
                "repeating-linear-gradient(-55deg, #fff 0px, #fff 1px, transparent 1px, transparent 22px)",
            }}
          />
          <div className="relative flex justify-center">
            <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center shadow-lg">
              <svg
                viewBox="0 0 52 52"
                className="w-11 h-11"
                fill="none"
                stroke={accent}
                strokeWidth={4}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle
                  cx="26"
                  cy="26"
                  r="23"
                  className="sf-circle"
                  style={{ opacity: 0.25 }}
                />
                {isSuccess ? (
                  <path d="M15 27l8 8 14-16" className="sf-mark" />
                ) : (
                  <path d="M18 18l16 16M34 18L18 34" className="sf-mark" />
                )}
              </svg>
            </div>
          </div>
          {/* Onda blanca inferior */}
          <div className="absolute bottom-0 left-0 w-full overflow-hidden leading-[0] h-9">
            <svg
              viewBox="0 0 1200 120"
              preserveAspectRatio="none"
              className="relative block w-full h-full"
            >
              <path
                d="M0,50 C150,20 300,80 450,50 C600,20 750,80 900,50 C1050,20 1150,50 1200,40 L1200,120 L0,120 Z"
                className="fill-white dark:fill-gray-900"
              />
            </svg>
          </div>
        </div>

        {/* Cuerpo */}
        <div className="px-7 pt-2 pb-8 text-center">
          <h3
            className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2"
            style={{ fontFamily: "var(--font-futura), sans-serif" }}
          >
            {isSuccess ? t("successTitle") : t("errorTitle")}
          </h3>
          <p className="text-[15px] text-gray-600 dark:text-gray-400 leading-relaxed mb-6">
            {isSuccess ? t("successText") : t("errorText")}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center px-8 py-3 font-bold text-sm uppercase tracking-wide text-white shadow-lg transition-transform duration-200 hover:-translate-y-0.5"
            style={{ backgroundColor: accent }}
          >
            {isSuccess ? t("successCta") : t("errorCta")}
          </button>
        </div>
      </div>

      <style jsx>{`
        .sf-mark {
          stroke-dasharray: 60;
          stroke-dashoffset: 60;
          animation: sfdraw 0.5s 0.2s ease forwards;
        }
        @keyframes sfdraw {
          to {
            stroke-dashoffset: 0;
          }
        }
      `}</style>
    </div>
  );
}
