"use client";

import { useEffect, useState } from "react";
import { HeroCovers } from "../../OrderHero";

type Cover = { src: string; issue?: string; alt?: string };

const WIDTH = 120;
const MAX = 6;
const PATIENCE = 2500; // ms: con mala conexión, entran igual

// Las tapas entran de a una y se apilan (como en la página del Abo), recién
// cuando están descargadas: si no, entraban revistas rojas vacías.
export default function CoversIn({ covers }: { covers: Cover[] }) {
  const shown = covers.slice(0, MAX);
  const sources = shown.map((c) => c.src).join("|");
  const [ready, setReady] = useState("");

  useEffect(() => {
    if (!sources) return;
    let active = true;
    const go = () => active && setReady(sources);
    const timer = setTimeout(go, PATIENCE);
    Promise.all(
      sources.split("|").map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new window.Image();
            img.onload = img.onerror = () => resolve();
            img.src = src;
          }),
      ),
    ).then(go);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [sources]);

  return (
    // alto reservado: el bloque rojo no salta cuando aparecen
    <div className="flex min-h-[185px] items-start justify-center md:min-w-[330px] md:justify-end">
      {sources && ready === sources && (
        <HeroCovers
          key={sources}
          animate
          covers={shown}
          width={WIDTH}
          max={MAX}
          maxWidth={400}
          maxWidthMobile={300}
          wideFrom={1024}
          spread={0.5}
        />
      )}
    </div>
  );
}
