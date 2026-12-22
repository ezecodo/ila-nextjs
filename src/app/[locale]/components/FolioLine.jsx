"use client";

import { useTranslations } from "next-intl";

/**
 * Renglón fino bajo la barra del móvil, como el que los diarios llevan debajo del
 * nombre: dice qué es ila a quien llega directo a un artículo. Se va al bajar.
 * mt-[56px] = alto de la barra, que es fija.
 */
export default function FolioLine() {
  const t = useTranslations("header");
  return (
    <p className="mt-[56px] flex h-[32px] items-center justify-center whitespace-nowrap border-b border-gray-200 text-[13px] font-semibold text-gray-900 lg:hidden dark:border-gray-700 dark:text-gray-100">
      {t("tagline")}
    </p>
  );
}
