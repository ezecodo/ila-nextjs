"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { COMPACT_SIZES, LEAD_SIZES, rememberRatio } from "./HeroArticleCards";
import { hasImage, heroCount, photosFirst, visibleArticles } from "./articleRows";
import { peekDossier } from "./dossierData";

// Baja de antemano las fotos de los dossiers vecinos (tapa y, en escritorio, los
// artículos de al lado), para que la flecha responda al instante. Mismos tamaños
// que las tarjetas: el navegador después las toma de su caché.
export default function DossierPreload({ editions, locale, coverSizes }) {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    setIsDesktop(window.matchMedia("(min-width: 1024px)").matches);
  }, []);

  const heroPhotos = (ed) => {
    if (!isDesktop) return [];
    const articles = photosFirst(
      visibleArticles(peekDossier(ed.id, locale)?.articles || [], locale),
    );
    return articles
      .slice(0, heroCount(articles.length))
      .filter(hasImage)
      .map((a) => a.images[0].url);
  };

  const common = { loading: "eager", fetchPriority: "low" };
  return (
    <div
      aria-hidden="true"
      className="invisible absolute h-0 w-0 overflow-hidden"
    >
      {editions.map((ed) => (
        <div key={ed.id}>
          {ed.coverImage && (
            <Image
              {...common}
              alt=""
              src={ed.coverImage}
              width={480}
              height={640}
              sizes={coverSizes}
            />
          )}
          {heroPhotos(ed).map((url, i) => (
            <Image
              {...common}
              alt=""
              key={url}
              src={url}
              fill
              onLoad={(e) => rememberRatio(url, e.currentTarget)}
              sizes={i === 0 ? LEAD_SIZES : COMPACT_SIZES}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
