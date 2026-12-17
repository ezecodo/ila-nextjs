"use client";

import { Fragment, useId } from "react";
import { LOGO_ILA } from "./ilaLogoPaths";

// La palabra "ila" dentro de un título, con el logo de la cabecera (trazos +
// el mapa como punto de la i) en lugar de una letra parecida. Mide en `em`:
// toma el tamaño y el color (currentColor) del título. El mapa es el PNG
// blanco teñido con un filtro del color del texto: sirve sobre fondo oscuro
// (blanco) y claro (p. ej. verde oscuro en la franja de la portada).
// La l del logo mide ~1,1 em (más alta que las mayúsculas de Oswald, como un
// sello, igual que la palabra suelta de antes) y las letras apoyan en la línea
// de base del texto.
export function IlaInline({ className = "" }) {
  const tint = `ila-tint-${useId().replace(/:/g, "")}`;
  return (
    <svg
      viewBox="6 14 66 55"
      role="img"
      aria-label="ila"
      className={`inline-block ${className}`}
      style={{
        height: "1.4em",
        width: "1.68em",
        verticalAlign: "-0.03em",
        margin: "0 0.06em",
      }}
      fill="currentColor"
    >
      <defs>
        <filter id={tint}>
          <feFlood floodColor="currentColor" />
          <feComposite in2="SourceAlpha" operator="in" />
        </filter>
      </defs>
      <path d={LOGO_ILA} />
      <image
        filter={`url(#${tint})`}
        href="/logo/Lateinamerika_ohne_Grenzen_weiss.png"
        x="6"
        y="12"
        width="12"
        height="26"
        transform="translate(12 25) scale(-1 -1) rotate(-27) translate(-12 -25)"
      />
    </svg>
  );
}

// Texto con cada "ila" suelta (palabra entera) cambiada por el logo
export function withIlaLogo(text) {
  if (typeof text !== "string") return text;
  return text
    .split(/(\bila\b)/i)
    .map((part, i) =>
      /^ila$/i.test(part) ? (
        <IlaInline key={i} />
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    );
}
