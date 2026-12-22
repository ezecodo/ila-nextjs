"use client";

import { FaBookOpen } from "react-icons/fa";

// Cabecera de las franjas del Digital-Abo en la portada: el logo DIGIabo con el
// mismo recurso que los títulos de sección (pestaña llena + línea que sigue
// hasta el borde, ver QuietSectionHeader variant="chip"), pero en el verde de
// la sub-marca en vez del rojo. El logo con marco blanco (DigiAboMark) sigue
// igual en el resto del sitio.
//
// Pestaña en #557a4c (no #89B881): con el verde claro el blanco no se lee.
// "abo" en un verde muy claro para conservar el juego de dos colores del logo.
export default function DigiAboChip({ className = "" }) {
  return (
    <div className={`flex items-stretch ${className}`}>
      <span className="inline-flex shrink-0 items-center gap-2 bg-[#557a4c] px-3 py-2 whitespace-nowrap">
        <FaBookOpen size={16} className="text-[#cfe6c9]" aria-hidden="true" />
        <span
          className="text-lg font-extrabold leading-none tracking-tight"
          style={{ fontFamily: "Futura Cyrillic, Arial, sans-serif" }}
        >
          <span className="text-white">DIGI</span>
          <span className="text-[#cfe6c9]">abo</span>
        </span>
      </span>
      {/* Línea que nace pegada a la pestaña y llega al borde */}
      <span
        aria-hidden="true"
        className="min-w-[24px] flex-1 self-start border-t-2 border-[#557a4c] dark:border-[#89B881]"
      />
    </div>
  );
}
