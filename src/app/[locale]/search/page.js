"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";
import { useTranslations } from "next-intl";

const SearchResults = dynamic(
  () => import("../components/Articles/SearchResults"),
  {
    ssr: false, // 🔥 Evita prerenderización en el servidor
  }
);

export default function SearchPage() {
  const t = useTranslations("search");
  return (
    // El título (PageTitleBar: resultstitle / allArticlesTitle) y el contenedor
    // viven dentro de SearchResults, que es quien sabe si hay query o no.
    <Suspense
      fallback={<p className="container mx-auto px-4 py-6">{t("loading")}</p>}
    >
      <SearchResults />
    </Suspense>
  );
}
