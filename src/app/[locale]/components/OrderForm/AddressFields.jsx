"use client";

import { useTranslations, useLocale } from "next-intl";
import countries from "i18n-iso-countries";
import de from "i18n-iso-countries/langs/de.json";
import es from "i18n-iso-countries/langs/es.json";
import { FIELD, LABEL, SELECT_ARROW } from "../../order/formStyles";

countries.registerLocale(de);
countries.registerLocale(es);

// Los países de donde viene casi todo, primero
const FIRST = ["DE", "AT", "CH"];

export const REQUIRED = [
  "firstName",
  "lastName",
  "street",
  "zip",
  "city",
  "country",
];

export const fieldId = (prefix, name) => `order-${prefix}-${name}`;

export function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p
      id={id}
      className="mt-1.5 text-[13px] font-medium text-red-700 dark:text-red-400"
    >
      {children}
    </p>
  );
}

// Un campo de texto con su etiqueta y su error debajo
export function TextField({
  id,
  label,
  error,
  required,
  optional,
  className = "",
  ...props
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className={LABEL}>
        {label}
        {optional && (
          <span className="font-normal text-gray-500 dark:text-gray-400">
            {" "}
            ({optional})
          </span>
        )}
      </label>
      <input
        id={id}
        type="text"
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
        className={`${FIELD} max-sm:text-base ${error ? "!border-red-600" : ""}`}
      />
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

// Dirección completa: la usan quien pide y cada destinatario
export default function AddressFields({
  prefix,
  values,
  errors,
  onChange,
  salutationRequired = false,
  autoComplete = "",
}) {
  const t = useTranslations("orderForm");
  const th = useTranslations("heftOrder");
  const locale = useLocale();
  const names = countries.getNames(locale === "de" ? "de" : "es", {
    select: "official",
  });
  const rest = Object.entries(names)
    .filter(([code]) => !FIRST.includes(code))
    .sort((a, b) => a[1].localeCompare(b[1], locale));

  const auto = (token) => (autoComplete ? `${autoComplete} ${token}` : token);
  const field = (name, token, extra = {}) => (
    <TextField
      id={fieldId(prefix, name)}
      label={t(name)}
      value={values[name]}
      onChange={(e) => onChange(name, e.target.value)}
      error={errors[`${prefix}.${name}`]}
      required={REQUIRED.includes(name)}
      optional={REQUIRED.includes(name) ? undefined : th("optional")}
      autoComplete={auto(token)}
      {...extra}
    />
  );
  const salutationError = errors[`${prefix}.salutation`];
  const countryId = fieldId(prefix, "country");

  return (
    <div className="grid grid-cols-6 gap-x-4 gap-y-5">
      <fieldset className="col-span-6">
        <legend className={LABEL}>
          {t("salutation")}
          {!salutationRequired && (
            <span className="font-normal text-gray-500 dark:text-gray-400">
              {" "}
              ({th("optional")})
            </span>
          )}
        </legend>
        <div className="grid grid-cols-3 gap-2 sm:max-w-sm">
          {[
            ["Frau", "mrs"],
            ["Herr", "mr"],
            ["Divers", "diverse"],
          ].map(([value, key], i) => (
            <label
              key={value}
              className={`flex h-12 cursor-pointer items-center justify-center border bg-white text-[15px] font-medium text-gray-800 transition-colors hover:border-gray-400 has-[:checked]:border-[color:var(--abo-accent)] has-[:checked]:bg-[color:var(--abo-accent)] has-[:checked]:font-bold has-[:checked]:text-white has-[:focus-visible]:shadow-[0_0_0_3px_var(--abo-ring)] dark:bg-gray-900 dark:text-gray-200 ${
                salutationError
                  ? "border-red-600"
                  : "border-gray-300 dark:border-gray-600"
              }`}
            >
              <input
                type="radio"
                id={i === 0 ? fieldId(prefix, "salutation") : undefined}
                name={fieldId(prefix, "salutation")}
                value={value}
                checked={values.salutation === value}
                onChange={() => onChange("salutation", value)}
                aria-describedby={
                  salutationError ? `${prefix}-salutation-error` : undefined
                }
                className="sr-only"
              />
              {t(key)}
            </label>
          ))}
        </div>
        <FieldError id={`${prefix}-salutation-error`}>
          {salutationError}
        </FieldError>
      </fieldset>

      {field("firstName", "given-name", {
        className: "col-span-6 sm:col-span-3",
      })}
      {field("lastName", "family-name", {
        className: "col-span-6 sm:col-span-3",
      })}
      {field("institution", "organization", { className: "col-span-6" })}
      {field("street", "address-line1", {
        className: "col-span-6 sm:col-span-4",
      })}
      {field("addressExtra", "address-line2", {
        className: "col-span-6 sm:col-span-2",
      })}
      {field("zip", "postal-code", { className: "col-span-2" })}
      {field("city", "address-level2", { className: "col-span-4" })}
      <div className="col-span-6 sm:col-span-3">
        <label htmlFor={countryId} className={LABEL}>
          {t("country")}
        </label>
        <select
          id={countryId}
          value={values.country}
          onChange={(e) => onChange("country", e.target.value)}
          autoComplete={auto("country-name")}
          className={`${FIELD} cursor-pointer appearance-none pr-10 max-sm:text-base`}
          style={SELECT_ARROW}
        >
          {FIRST.map((code) => (
            <option key={code} value={names[code]}>
              {names[code]}
            </option>
          ))}
          <option disabled>──────────</option>
          {rest.map(([code, name]) => (
            <option key={code} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {field("phone", "tel", {
        type: "tel",
        className: "col-span-6 sm:col-span-3",
      })}
    </div>
  );
}
