"use client";

import { useRef, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { FaCheck, FaTimes } from "react-icons/fa";
import { BOT_TRAP_FIELD, BOT_STARTED_FIELD } from "@/lib/botGuard";
import { trackHeftOrder } from "../MatomoAnalytics/heftFunnel";
import DatenschutzModal from "../../order/abo/components/AboForm/DatenschutzModal";
import QtyStepper from "../../order/single-dossier-order/parts/QtyStepper";
import { titleOf } from "../../order/single-dossier-order/parts/pricing";
import { FIELD, LABEL } from "../../order/formStyles";
import AddressFields, {
  FieldError,
  fieldId,
  REQUIRED,
  TextField,
} from "./AddressFields";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BUYER = "buyer";
const recipientPrefix = (i) => `r${i}`;

// Hoja blanca con el número del paso, como en el formulario del Abo
function Step({ number, title, children }) {
  return (
    <section className="border border-gray-200 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.05)] dark:border-gray-700 dark:bg-gray-800 md:p-8">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-[#BD0E0D] font-oswald text-lg font-semibold text-white">
          {number}
        </span>
        <h2 className="font-oswald text-[22px] font-semibold leading-tight text-gray-900 dark:text-gray-100 md:text-2xl">
          {title}
        </h2>
        <span className="ml-1 h-px flex-1 bg-gray-200 dark:bg-gray-700" />
      </div>
      {children}
    </section>
  );
}

// `cart`: [{ key, item }] · `splits[key][destino]`: ejemplares por destino
// (-1 = quien pide, 0 y 1 = destinatarios). El reparto lo lleva la página,
// que también cambia las cantidades.
export default function OrderForm({
  cart = [],
  recipients = [],
  splits = {},
  onAddRecipient,
  onRemoveRecipient,
  onClearRecipients,
  onRecipientChange,
  onMove,
  onCountryChange,
  onOrderSuccess,
}) {
  const t = useTranslations("orderForm");
  const th = useTranslations("heftOrder");
  const locale = useLocale();

  const [formData, setFormData] = useState({
    salutation: "",
    firstName: "",
    lastName: "",
    institution: "",
    street: "",
    addressExtra: "",
    zip: "",
    city: "",
    country: locale === "de" ? "Deutschland" : "España",
    phone: "",
    email: "",
    message: "",
  });
  const [privacy, setPrivacy] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  // Protección contra bots (botGuard): campo trampa y hora de apertura
  const [trap, setTrap] = useState("");
  const startedAtRef = useRef(Date.now());

  const clearError = (key) =>
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  const change = (name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    clearError(`${BUYER}.${name}`);
    if (name === "country") onCountryChange?.(value);
  };

  const assigned = (key, dest) => splits[key]?.[dest] || 0;

  // Errores en el orden de la pantalla: el primero recibe el foco
  const validate = () => {
    const found = {};
    const address = (prefix, values) => {
      for (const name of REQUIRED) {
        if (!String(values[name] || "").trim())
          found[`${prefix}.${name}`] = th("errorRequired", { field: t(name) });
      }
    };
    if (!EMAIL.test(formData.email.trim()))
      found[`${BUYER}.email`] = th("errorEmail");
    if (!formData.salutation)
      found[`${BUYER}.salutation`] = th("errorSalutation");
    address(BUYER, formData);
    recipients.forEach((recipient, i) => {
      const prefix = recipientPrefix(i);
      if (!cart.some(({ key }) => assigned(key, i) > 0))
        found[`${prefix}.items`] = th("errorItems");
      address(prefix, recipient);
    });
    if (!privacy) found[`${BUYER}.privacy`] = t("privacyRequired");
    return found;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (sending) return;
    const found = validate();
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      const [prefix, name] = first.split(".");
      const el = document.getElementById(fieldId(prefix, name));
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    // Un renglón por Heft y destino
    const items = cart.flatMap(({ key, item }) =>
      [-1, ...recipients.map((_, i) => i)]
        .map((dest) => ({
          editionId: Number(item.id),
          qty: recipients.length
            ? assigned(key, dest)
            : dest === -1
              ? item.qty
              : 0,
          recipientIndex: dest >= 0 ? dest : null,
        }))
        .filter((row) => row.qty > 0),
    );

    setSending(true);
    setFailed(false);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          email: formData.email.trim(),
          items,
          recipients,
          locale,
          [BOT_TRAP_FIELD]: trap,
          [BOT_STARTED_FIELD]: startedAtRef.current,
        }),
      });
      if (!res.ok) throw new Error(`Pedido rechazado (${res.status})`);
      // Matomo: qué Hefte de este pedido entraron al carrito desde la portada
      trackHeftOrder(
        cart.map(({ item }) => ({
          id: item.id,
          number: item.number,
          qty: item.qty,
        })),
      );
      onOrderSuccess?.({
        firstName: formData.firstName.trim(),
        email: formData.email.trim(),
      });
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  const toOthers = recipients.length > 0;
  const kept = cart
    .map(({ key, item }) => ({ item, qty: assigned(key, -1) }))
    .filter(({ qty }) => qty > 0);
  const errorCount = Object.keys(errors).length;

  return (
    <form
      id="orderForm"
      noValidate
      onSubmit={handleSubmit}
      className="space-y-5"
      style={{
        "--abo-accent": "#BD0E0D",
        "--abo-tint": "#fdf3f2",
        "--abo-ring": "rgba(189,14,13,0.16)",
      }}
    >
      {/* Campo trampa: una persona no lo ve ni lo llena, un bot sí */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "-10000px",
          width: 1,
          height: 1,
          overflow: "hidden",
        }}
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

      {/* ── 1. Quién pide ── */}
      <Step number={1} title={th("stepAddress")}>
        <TextField
          id={fieldId(BUYER, "email")}
          type="email"
          inputMode="email"
          autoComplete="email"
          label={t("email")}
          required
          value={formData.email}
          onChange={(e) => change("email", e.target.value)}
          onBlur={() => {
            const value = formData.email.trim();
            if (value && !EMAIL.test(value))
              setErrors((prev) => ({
                ...prev,
                [`${BUYER}.email`]: th("errorEmail"),
              }));
          }}
          error={errors[`${BUYER}.email`]}
          className="mb-5"
        />
        <AddressFields
          prefix={BUYER}
          values={formData}
          errors={errors}
          onChange={change}
          salutationRequired
        />
      </Step>

      {/* ── 2. A dónde van los Hefte ── */}
      <Step number={2} title={th("stepDelivery")}>
        <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
          {[
            [false, "deliverMe", "deliverMeText"],
            [true, "deliverOther", "deliverOtherText"],
          ].map(([value, title, text]) => (
            <label
              key={title}
              className="group flex cursor-pointer items-start gap-3 border border-gray-300 bg-white px-4 py-3.5 transition-colors hover:border-gray-400 has-[:checked]:border-[#BD0E0D] has-[:checked]:bg-[color:var(--abo-tint)] has-[:focus-visible]:shadow-[0_0_0_3px_var(--abo-ring)] dark:border-gray-600 dark:bg-gray-900 dark:has-[:checked]:bg-gray-800"
            >
              <input
                type="radio"
                name="delivery"
                checked={toOthers === value}
                onChange={() =>
                  value ? onAddRecipient?.() : onClearRecipients?.()
                }
                className="sr-only"
              />
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-gray-300 group-has-[:checked]:border-[#BD0E0D] dark:border-gray-500">
                <span className="h-2.5 w-2.5 rounded-full bg-[#BD0E0D] opacity-0 group-has-[:checked]:opacity-100" />
              </span>
              <span className="leading-snug">
                <span className="block text-[15px] font-bold text-gray-900 dark:text-gray-100">
                  {th(title)}
                </span>
                <span className="block text-[13px] text-gray-600 dark:text-gray-400">
                  {th(text)}
                </span>
              </span>
            </label>
          ))}
        </div>

        {recipients.map((recipient, i) => {
          const prefix = recipientPrefix(i);
          return (
            <div key={prefix} className="mt-8 border-t-2 border-[#BD0E0D] pt-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="font-oswald text-xl font-semibold text-gray-900 dark:text-gray-100">
                  {recipients.length > 1
                    ? t("recipientLabel", { n: i + 1 })
                    : th("recipientOne")}
                </h3>
                {i > 0 && i === recipients.length - 1 && (
                  <button
                    type="button"
                    onClick={onRemoveRecipient}
                    className="flex min-h-11 items-center gap-2 text-[13px] font-bold text-gray-600 hover:text-[#BD0E0D] dark:text-gray-300"
                  >
                    <FaTimes size={12} aria-hidden="true" />
                    {t("removeRecipientButton")}
                  </button>
                )}
              </div>

              <p className={LABEL}>{th("whichHefte")}</p>
              <ul
                id={fieldId(prefix, "items")}
                tabIndex={-1}
                className={`mb-1.5 divide-y divide-gray-100 border px-3 focus:outline-none dark:divide-gray-700 ${errors[`${prefix}.items`] ? "border-red-600" : "border-gray-200 dark:border-gray-700"}`}
              >
                {cart.map(({ key, item }) => {
                  const mine = assigned(key, i);
                  return (
                    <li
                      key={key}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <span className="min-w-0 text-sm leading-snug">
                        <span className="font-bold text-gray-900 dark:text-gray-100">
                          ila {item.number}
                        </span>
                        <span className="line-clamp-1 text-[13px] text-gray-500 dark:text-gray-400">
                          {titleOf(item, locale)}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="text-[13px] tabular-nums text-gray-500 dark:text-gray-400">
                          {th("ofTotal", { total: item.qty })}
                        </span>
                        <QtyStepper
                          compact
                          qty={mine}
                          number={item.number}
                          lessDisabled={mine === 0}
                          moreDisabled={assigned(key, -1) === 0}
                          onChange={(delta) => {
                            clearError(`${prefix}.items`);
                            onMove?.(key, i, delta);
                          }}
                        />
                      </span>
                    </li>
                  );
                })}
              </ul>
              <FieldError>{errors[`${prefix}.items`]}</FieldError>

              <div className="mt-5">
                <AddressFields
                  prefix={prefix}
                  values={recipient}
                  errors={errors}
                  onChange={(name, value) => {
                    clearError(`${prefix}.${name}`);
                    onRecipientChange?.(i, name, value);
                  }}
                  autoComplete={`section-${prefix} shipping`}
                />
              </div>
            </div>
          );
        })}

        {toOthers && (
          <div className="mt-6 space-y-3">
            <p className="border-l-[3px] border-[#BD0E0D] bg-[color:var(--abo-tint)] px-4 py-3 text-sm leading-snug text-gray-800 dark:bg-gray-900 dark:text-gray-200">
              <strong>{th("toMe")}</strong>{" "}
              {kept.length
                ? kept
                    .map(({ item, qty }) => `${qty} × ila ${item.number}`)
                    .join(", ")
                : th("toMeNone")}
            </p>
            {recipients.length < 2 && (
              <button
                type="button"
                onClick={onAddRecipient}
                className="h-12 w-full border border-gray-300 text-sm font-bold text-gray-800 transition-colors hover:border-[#BD0E0D] hover:text-[#BD0E0D] dark:border-gray-600 dark:text-gray-200"
              >
                {t("addRecipientButton")}
              </button>
            )}
          </div>
        )}
      </Step>

      {/* ── 3. Mensaje, protección de datos y enviar ── */}
      <Step number={3} title={th("stepSend")}>
        <label htmlFor="order-message" className={LABEL}>
          {t("message")}{" "}
          <span className="font-normal text-gray-500 dark:text-gray-400">
            ({th("optional")})
          </span>
        </label>
        <textarea
          id="order-message"
          rows={3}
          value={formData.message}
          onChange={(e) => change("message", e.target.value)}
          className={`${FIELD} !h-auto min-h-24 py-3 max-sm:text-base`}
        />

        <div className="mt-5 flex items-start gap-3">
          <span className="relative mt-0.5 h-6 w-6 shrink-0">
            <input
              type="checkbox"
              id={fieldId(BUYER, "privacy")}
              checked={privacy}
              onChange={(e) => {
                setPrivacy(e.target.checked);
                clearError(`${BUYER}.privacy`);
              }}
              aria-invalid={errors[`${BUYER}.privacy`] ? true : undefined}
              aria-describedby={
                errors[`${BUYER}.privacy`] ? "order-privacy-error" : undefined
              }
              className={`peer h-6 w-6 cursor-pointer appearance-none border-2 bg-white checked:border-[#BD0E0D] checked:bg-[#BD0E0D] focus:outline-none focus-visible:shadow-[0_0_0_3px_var(--abo-ring)] dark:bg-gray-900 ${errors[`${BUYER}.privacy`] ? "border-red-600" : "border-gray-400"}`}
            />
            <FaCheck
              size={12}
              aria-hidden="true"
              className="pointer-events-none absolute left-1.5 top-1.5 text-white opacity-0 peer-checked:opacity-100"
            />
          </span>
          <div className="text-sm leading-relaxed text-gray-700 dark:text-gray-300">
            <label htmlFor={fieldId(BUYER, "privacy")}>
              {t("privacyText")}
            </label>{" "}
            <button
              type="button"
              onClick={() => setShowPrivacy(true)}
              className="font-semibold text-[#BD0E0D] underline underline-offset-2 dark:text-red-400"
            >
              {t("privacyLink")}
            </button>
            <FieldError id="order-privacy-error">
              {errors[`${BUYER}.privacy`]}
            </FieldError>
          </div>
        </div>

        {(failed || errorCount > 0) && (
          <p
            role="alert"
            className="mt-6 border-l-[3px] border-red-700 bg-red-50 px-4 py-3 text-sm font-semibold leading-snug text-red-800 dark:bg-gray-900 dark:text-red-300"
          >
            {failed
              ? th("errorSend")
              : th("errorFields", { count: errorCount })}
          </p>
        )}

        <button
          type="submit"
          disabled={sending}
          className="group mt-6 flex h-14 w-full items-center justify-center gap-3 bg-[#BD0E0D] font-oswald text-xl font-semibold tracking-wide text-white transition-colors hover:bg-[#a50c0b] disabled:cursor-wait disabled:bg-gray-300 disabled:text-gray-600"
        >
          {sending ? th("sending") : t("submit")}
          {!sending && (
            <span
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-1"
            >
              →
            </span>
          )}
        </button>
        <p className="mt-3 text-center text-[13px] text-gray-500 dark:text-gray-400">
          {th("sendNote")}
        </p>
      </Step>

      <DatenschutzModal
        open={showPrivacy}
        onClose={() => setShowPrivacy(false)}
      />
    </form>
  );
}
