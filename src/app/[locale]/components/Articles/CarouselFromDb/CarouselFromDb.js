"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import ArticleCarousel from "../ArticleCarousel/ArticleCarousel";
import IlaLoader from "../../IlaLoader/IlaLoader";
import ArticleCarouselVer from "../ArticleCarouselVer/ArticleCarouselVer";

export default function CarouselFromDb({ placement = "after" }) {
  const [carousels, setCarousels] = useState([]);
  const [loading, setLoading] = useState(true);
  const locale = useLocale();

  // Título según idioma, con fallback al otro si falta el del locale actual
  const carouselTitle = (c) =>
    locale === "es"
      ? c.titleES || c.titleDE
      : c.titleDE || c.titleES;

  useEffect(() => {
    fetch("/api/carousels")
      .then((res) => res.json())
      .then((data) => {
        // `manualArticles` se arma una sola vez: si cambiara en cada render, los
        // carruseles volverían a pedir todos sus artículos al cambiar de dossier.
        const filtered = data
          .filter((c) => c.placement === placement)
          .map((c) => ({
            ...c,
            manualArticles:
              c.isManual && c.articles ? c.articles.map((ca) => ca.article) : null,
          }));
        setCarousels(filtered);
        setLoading(false);
      })
      .catch((error) => {
        console.error("Error cargando carruseles:", error);
        setLoading(false);
      });
  }, [placement]); // ← ✅ Agregar `placement` a las dependencias

  // Arriba de todo no mostramos el cargador: si no hay carruseles ahí (lo
  // habitual), aparecía y desaparecía empujando toda la página.
  if (loading && placement === "top") return null;

  if (loading) {
    return (
      <div className="flex justify-center items-center py-4">
        <IlaLoader />
      </div>
    );
  }

  console.log("🔍 Todos los carruseles:", carousels);
  carousels.forEach((c) => {
    console.log(`📦 Carrusel ID: ${c.id}`);
    console.log(`   Título: ${c.titleES}`);
    console.log(`   Tipo: ${c.carouselType}`);
    console.log(`   Es manual: ${c.isManual}`);
    console.log(`   Artículos:`, c.articles);
    console.log(`   Cantidad de artículos:`, c.articles?.length || 0);
  });

  return (
    <>
      {carousels.map((carousel) => {
        // Si es vertical, usar ArticleCarouselVer con props diferentes
        if (carousel.carouselType === "vertical") {
          return (
            <ArticleCarouselVer
              key={carousel.id}
              beitragstypId={carousel.beitragstypId}
              region={carousel.regionId || null}
              title={carouselTitle(carousel)}
              limit={carousel.limit}
              slidesToShow={4}
              isManual={carousel.isManual}
              manualArticles={carousel.manualArticles}
            />
          );
        }

        // Si es horizontal, usar ArticleCarousel normal
        return (
          <ArticleCarousel
            key={carousel.id}
            beitragstypId={carousel.beitragstypId}
            region={carousel.regionId || null}
            title={carouselTitle(carousel)}
            limit={carousel.limit}
            isManual={carousel.isManual}
            manualArticles={carousel.manualArticles}
          />
        );
      })}
    </>
  );
}
