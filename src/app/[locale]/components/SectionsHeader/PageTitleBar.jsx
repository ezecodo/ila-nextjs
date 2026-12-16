"use client";

import { useRef } from "react";
import { useStickUnderHeader } from "./useStickUnderHeader";
import QuietSectionHeader from "./QuietSectionHeader";

// Título de página estándar de la web: pestaña roja que queda pegada debajo
// del header al bajar (sticky) y, en escritorio, cuelga centrada bajo el "ila"
// del logo compacto, como el selector del dossier en la portada.
// Va como primer elemento de la página, dentro del <main> de LayoutShell (el
// -mx compensa su relleno lateral para que el fondo blanco cubra todo el ancho).
// `as="h1"` cuando la pestaña es el título de la página (no hay otro h1);
// `as="p"` cuando nombra la sección y cada página trae su propio h1 (Über uns).
/**
 * @param {{
 *   title: string,
 *   as?: "h1" | "h2" | "p",
 *   titleBefore?: import("react").ReactNode,
 *   titleAfter?: import("react").ReactNode,
 *   rightElement?: import("react").ReactNode,
 * }} props
 */
export default function PageTitleBar({
  title,
  as = "h1",
  titleBefore,
  titleAfter,
  rightElement,
}) {
  const barRef = useRef(null);

  useStickUnderHeader(barRef);

  return (
    <div
      ref={barRef}
      className="-mx-2 sm:-mx-3 md:-mx-4 lg:-mx-6 z-40 bg-white dark:bg-gray-900"
      style={{ position: "sticky", top: 55 }}
    >
      <QuietSectionHeader
        variant="chip"
        hangUnderLogo
        titleAs={as}
        title={title}
        titleBefore={titleBefore}
        titleAfter={titleAfter}
        rightElement={rightElement}
        className="px-4 sm:px-6 lg:px-8 pt-3 lg:pt-0 mb-0"
      />
    </div>
  );
}
