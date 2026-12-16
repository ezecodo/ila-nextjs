"use client";

import { useRef, type ReactNode } from "react";
import { useHangUnderLogo } from "../Editions/useAlignUnderLogo";

// Cabezal "silencioso" estilo editorial (Guardian/Zeit): sin barra rellena.
// Dos variantes:
//   - "line" (default): filete rojo de marca arriba + título sans + borde inferior fino.
//   - "chip": el rojo de marca va SOLO detrás del título (rectángulo tipo caja "ila"),
//     sin línea a todo el ancho. Menos presencia visual que la línea entera.
// Pensado para módulos de columna (Aktuelles / Veranstaltungen) y carruseles.
interface QuietSectionHeaderProps {
  title: string;
  rightElement?: ReactNode;
  className?: string;
  variant?: "line" | "chip";
  // Solo variante "chip": elementos pegados a izquierda/derecha del chip (p. ej. flechas de navegación)
  titleBefore?: ReactNode;
  titleAfter?: ReactNode;
  // Solo variante "chip", título de página: en escritorio la pestaña cuelga del
  // header centrada bajo el "ila" del logo (como el selector del dossier)
  hangUnderLogo?: boolean;
}

export default function QuietSectionHeader({
  title,
  rightElement,
  className = "",
  variant = "line",
  titleBefore,
  titleAfter,
  hangUnderLogo = false,
}: QuietSectionHeaderProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const chipRef = useRef<HTMLHeadingElement>(null);
  useHangUnderLogo(rowRef, chipRef, hangUnderLogo && variant === "chip");

  if (variant === "chip") {
    return (
      <div className={className}>
        <div
          ref={rowRef}
          className={`flex items-start ${hangUnderLogo ? "lg:transition-[margin] lg:duration-300" : ""}`}
        >
          {titleBefore}
          <h2
            ref={chipRef}
            className="min-w-0 inline-block bg-[#BD0E0D] text-white text-sm font-bold uppercase tracking-[0.12em] px-3 py-1.5 break-words"
          >
            {title}
          </h2>
          {titleAfter}
          {/* Línea que nace pegada al chip y abarca todo el ancho */}
          <span
            aria-hidden="true"
            // colgando del header, el rojo del header ya hace de línea
            className={`flex-1 min-w-[24px] border-t-2 border-[#BD0E0D] ${hangUnderLogo ? "lg:hidden" : ""}`}
          />
        </div>
        {/* El link queda por debajo de la línea, alineado a la derecha */}
        {rightElement && (
          <div className="flex justify-end mt-1.5">{rightElement}</div>
        )}
      </div>
    );
  }

  return (
    <div className={`border-t-2 border-[#BD0E0D] ${className}`}>
      <div className="flex items-center justify-between gap-3 pt-2.5 pb-2 border-b border-gray-200 dark:border-gray-700">
        <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-gray-900 dark:text-gray-100">
          {title}
        </h2>
        {rightElement}
      </div>
    </div>
  );
}
