"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import RailCard from "./RailCard";
import RailFrame from "./RailFrame";

// "Fila editorial" de artículos: 4 tarjetas en un portátil de 13" y la 5ª
// asomada. La navegación (cabecera, flechas, contador, desplazamiento) es
// RailFrame, compartida con la fila de libros (ArticleCarouselVer).

const ITEM_WIDTH =
  "w-[80%] sm:w-[calc((100%-1.25rem)/2.2)] lg:w-[calc((100%-3.75rem)/4.3)] min-[1800px]:w-[calc((100%-5rem)/5.3)]";

export default function FilteredArticlesCarousel(props) {
  const { region, beitragstypId, title, limit, isManual, manualArticles } =
    props;

  const effectiveLimit = limit || 30;
  const [articles, setArticles] = useState([]);
  const locale = useLocale();

  useEffect(() => {
    if (isManual && manualArticles) {
      const ids = manualArticles.map((a) => a.id).join(",");
      fetch(`/api/articles/batch?ids=${ids}`)
        .then((res) => res.json())
        .then((data) =>
          setArticles(
            manualArticles
              .map((ma) => data.find((a) => a.id === ma.id))
              .filter(Boolean),
          ),
        )
        .catch(() => setArticles([]));
      return;
    }

    const params = new URLSearchParams();
    params.set("limit", effectiveLimit.toString());
    if (region) params.set("regionId", String(region));
    if (beitragstypId) params.set("beitragstypId", String(beitragstypId));
    params.set("locale", locale);

    fetch(`/api/articles/filtered?${params.toString()}`)
      .then((res) => res.json())
      .then((data) =>
        setArticles((data.articles || []).filter((a) => a.images?.length > 0)),
      )
      .catch((err) => {
        console.error("Error cargando artículos:", err);
        setArticles([]);
      });
  }, [region, beitragstypId, effectiveLimit, locale, isManual, manualArticles]);

  if (!articles.length) return null;

  return (
    <RailFrame
      title={title}
      items={articles}
      itemClassName={ITEM_WIDTH}
      renderItem={(article) => <RailCard article={article} />}
      className="pb-10 pt-1 md:pb-12 md:pt-0"
    />
  );
}
