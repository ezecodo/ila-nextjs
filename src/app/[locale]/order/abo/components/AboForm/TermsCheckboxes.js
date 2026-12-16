"use client";

import { useTranslations, useLocale } from "next-intl";
import { useState, useRef, useEffect } from "react";
import AgbModal from "./AgbModal";
import DatenschutzModal from "./DatenschutzModal"; // 👈 Importar el nuevo modal

// Cada condición, una fila que se marca entera: casilla propia (cuadrada, con
// el color del contexto: --abo-accent / --abo-tint, ver AboForm)
const ROW =
  "group flex cursor-pointer items-start gap-3 border border-gray-200 px-4 py-3.5 text-[14px] leading-relaxed text-gray-800 transition-colors hover:border-gray-400 has-[:checked]:border-[color:var(--abo-accent)] has-[:checked]:bg-[color:var(--abo-tint)] has-[:focus-visible]:shadow-[0_0_0_3px_var(--abo-ring)] dark:border-gray-600 dark:text-gray-200 dark:has-[:checked]:bg-gray-900 [&_a]:font-semibold [&_a]:underline [&_a]:underline-offset-2";

function Box() {
  return (
    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border-2 border-gray-300 bg-white transition-colors group-has-[:checked]:border-[color:var(--abo-accent)] group-has-[:checked]:bg-[color:var(--abo-accent)] dark:border-gray-500 dark:bg-gray-900">
      <svg
        viewBox="0 0 12 12"
        className="h-3 w-3 text-white opacity-0 transition-opacity group-has-[:checked]:opacity-100"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        aria-hidden="true"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M2 6l3 3 5-5" />
      </svg>
    </span>
  );
}

export default function TermsCheckboxes({ form, handleChange }) {
  const t = useTranslations("abo");
  const locale = useLocale();

  const [isAgbModalOpen, setIsAgbModalOpen] = useState(false);
  const [isDatenschutzModalOpen, setIsDatenschutzModalOpen] = useState(false); // 👈 Estado para el modal de privacidad

  const termsRef = useRef(null);
  const privacyRef = useRef(null); // 👈 Ref para el label de privacidad

  const privacyLink = locale === "es" ? "/es/datenschutz" : "/datenschutz";
  const termsLink = locale === "es" ? "/es/agb" : "/agb";

  // Interceptar clics en el enlace de AGB
  useEffect(() => {
    const handleClick = (e) => {
      if (e.target.tagName === "A" && e.target.href.includes("/agb")) {
        e.preventDefault();
        setIsAgbModalOpen(true);
      }
    };

    const element = termsRef.current;
    if (element) {
      element.addEventListener("click", handleClick);
      return () => element.removeEventListener("click", handleClick);
    }
  }, []);

  // Interceptar clics en el enlace de Datenschutz
  useEffect(() => {
    const handleClick = (e) => {
      if (e.target.tagName === "A" && e.target.href.includes("/datenschutz")) {
        e.preventDefault();
        setIsDatenschutzModalOpen(true);
      }
    };

    const element = privacyRef.current;
    if (element) {
      element.addEventListener("click", handleClick);
      return () => element.removeEventListener("click", handleClick);
    }
  }, []);

  return (
    <>
      <div key={locale} className="space-y-3">
        {/* Términos y condiciones */}
        <label
          ref={termsRef}
          className={ROW}
        >
          <input
            type="checkbox"
            checked={form.termsAccepted}
            onChange={(e) => handleChange("termsAccepted", e.target.checked)}
            className="sr-only"
          />
          <Box />
          <span
            dangerouslySetInnerHTML={{
              __html: t
                .raw("termsCheckbox")
                .replaceAll("/agb", termsLink)
                .replaceAll("text-red-600", "text-[color:var(--abo-accent)]"),
            }}
          />
        </label>

        {/* Derecho de desistimiento */}
        <label className={ROW}>
          <input
            type="checkbox"
            checked={form.withdrawalAccepted}
            onChange={(e) =>
              handleChange("withdrawalAccepted", e.target.checked)
            }
            className="sr-only"
          />
          <Box />
          <span>{t("withdrawalCheckbox")}</span>
        </label>

        {/* Política de privacidad */}
        <label
          ref={privacyRef} // 👈 Agregar ref aquí
          className={ROW}
        >
          <input
            type="checkbox"
            checked={form.dataConsentAccepted}
            onChange={(e) =>
              handleChange("dataConsentAccepted", e.target.checked)
            }
            className="sr-only"
          />
          <Box />
          <span
            dangerouslySetInnerHTML={{
              __html: t
                .raw("privacyCheckbox")
                .replaceAll("/datenschutz", privacyLink)
                .replaceAll("text-red-600", "text-[color:var(--abo-accent)]"),
            }}
          />
        </label>
      </div>

      {/* Modal de AGB */}
      <AgbModal
        open={isAgbModalOpen}
        onClose={() => setIsAgbModalOpen(false)}
      />

      {/* Modal de Datenschutz */}
      <DatenschutzModal
        open={isDatenschutzModalOpen}
        onClose={() => setIsDatenschutzModalOpen(false)}
      />
    </>
  );
}
