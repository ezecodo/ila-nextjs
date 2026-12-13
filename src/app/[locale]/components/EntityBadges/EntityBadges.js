"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import HoverInfo from "../HoverInfo/HoverInfo";

export default function EntityBadges({
  categories,
  regions,
  topics,
  context,
  locale,
  className = "",
  // Tope opcional de etiquetas visibles; el resto queda detrás de un "+N".
  maxBadges = Infinity,
}) {
  const t = useTranslations("dossiers");
  const [expanded, setExpanded] = useState(false);

  const total =
    (regions?.length || 0) + (topics?.length || 0) + (categories?.length || 0);
  const limit = expanded ? Infinity : maxBadges;
  const visibleRegions = regions?.slice(0, limit);
  const visibleTopics = topics?.slice(
    0,
    Math.max(0, limit - (regions?.length || 0)),
  );
  const visibleCategories = categories?.slice(
    0,
    Math.max(0, limit - (regions?.length || 0) - (topics?.length || 0)),
  );
  const hiddenCount = Math.max(0, total - limit);

  const badgeClasses =
    "text-[11px] px-2 py-[1px] rounded-none bg-white/80 text-gray-800 font-normal shadow-sm border border-gray-300";

  return (
    <div className={`badgeContainer flex flex-wrap gap-[4px] ${className}`}>
      {/* 🔥 Regiones */}
      {visibleRegions?.map((region) => (
        <Link
          key={region.id}
          href={`/entities/regions/${region.id}`}
          className={badgeClasses}
        >
          <HoverInfo
            id={region.id}
            name={
              locale === "es" && region.nameES ? region.nameES : region.name
            }
            entityType="regions"
            context={context}
          />
        </Link>
      ))}

      {/* 🔥 Topics */}
      {visibleTopics?.map((topic) => (
        <Link
          key={topic.id}
          href={`/entities/topics/${topic.id}`}
          className={badgeClasses}
        >
          <HoverInfo
            id={topic.id}
            name={locale === "es" && topic.nameES ? topic.nameES : topic.name}
            entityType="topics"
            context={context}
          />
        </Link>
      ))}

      {/* 🔥 Categorías */}
      {visibleCategories?.map((category) => (
        <Link
          key={category.id}
          href={`/entities/categories/${category.id}`}
          className={badgeClasses}
        >
          <HoverInfo
            id={category.id}
            name={category.name}
            entityType="categories"
            context={context}
          />
        </Link>
      ))}

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label={t("showAllTags")}
          title={t("showAllTags")}
          className="text-[11px] px-1.5 py-[1px] font-semibold text-gray-500 dark:text-gray-400 hover:text-[#BD0E0D]"
        >
          +{hiddenCount}
        </button>
      )}
    </div>
  );
}
