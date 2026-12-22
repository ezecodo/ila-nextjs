"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { COMPACT_HEADER_EVENT } from "./compactHeader";

const HEIGHT = 32;

/**
 * Renglón fino bajo la barra del móvil, como el que los diarios llevan debajo del
 * nombre: dice qué es ila a quien llega directo a un artículo. Se va al bajar, y
 * se pliega al empezar a pasar Hefte (más lugar para sus artículos); vuelve al
 * cambiar de página. mt-[56px] = alto de la barra, que es fija.
 */
export default function FolioLine() {
  const t = useTranslations("header");
  const pathname = usePathname();
  const [folded, setFolded] = useState(false);

  useEffect(() => {
    setFolded(false);
    // Si ya salió de la pantalla no se pliega: la página pegaría un salto
    const fold = () => window.scrollY < HEIGHT && setFolded(true);
    window.addEventListener(COMPACT_HEADER_EVENT, fold);
    return () => window.removeEventListener(COMPACT_HEADER_EVENT, fold);
  }, [pathname]);

  return (
    <p
      className={`mt-[56px] flex items-center justify-center overflow-hidden whitespace-nowrap border-gray-200 text-[13px] font-semibold text-gray-900 transition-[height,opacity] duration-300 ease-out motion-reduce:transition-none lg:hidden dark:border-gray-700 dark:text-gray-100 ${
        folded ? "opacity-0" : "border-b"
      }`}
      style={{ height: folded ? 0 : HEIGHT }}
    >
      {t("tagline")}
    </p>
  );
}
