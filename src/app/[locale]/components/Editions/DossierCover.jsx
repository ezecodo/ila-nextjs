"use client";

import { useState } from "react";
import MagazineCover from "./MagazineCover";

// Tapa del dossier con fundido: la anterior queda a la vista hasta que la nueva
// bajó y terminó de aparecer encima, así nunca hay un hueco.
export default function DossierCover({ edition, sizes }) {
  // `shown`: última tapa ya cargada; `previous`: la de abajo durante el fundido
  const [{ shown, previous }, setCovers] = useState({ shown: edition });
  const incoming = shown.id !== edition.id ? edition : null;
  const layers = [previous, shown, incoming].filter(
    (ed, i, all) => ed && all.findIndex((other) => other?.id === ed.id) === i,
  );

  return (
    <div className="relative" data-dossier-cover>
      {layers.map((ed) => {
        const isShown = ed.id === shown.id;
        const isIncoming = ed.id === incoming?.id;
        return (
          <div
            key={ed.id}
            aria-hidden={ed.id !== edition.id || undefined}
            className={
              isShown
                ? `relative ${previous ? "dossier-cover-in" : ""}`
                : `absolute inset-x-0 top-0 ${isIncoming ? "opacity-0" : ""}`
            }
            onAnimationEnd={() => setCovers((c) => ({ shown: c.shown }))}
          >
            <MagazineCover
              src={ed.coverImage}
              alt={`ila ${ed.number} – ${ed.title}`}
              sizes={sizes}
              onLoad={
                isIncoming
                  ? () => setCovers({ shown: ed, previous: shown })
                  : undefined
              }
            />
          </div>
        );
      })}
    </div>
  );
}
