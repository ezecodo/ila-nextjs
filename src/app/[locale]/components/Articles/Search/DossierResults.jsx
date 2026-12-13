"use client";

// Fila de Dossiers (Hefte) arriba de los artículos en /search: los Hefte cuyo
// título/subtítulo coincide con la búsqueda. Pedido de la redacción: la
// búsqueda solo encontraba artículos sueltos, nunca el Dossier del tema.
// No depende de los filtros de región/tema/año (esos son de artículos).

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

export default function DossierResults({ query }) {
  const locale = useLocale();
  const isES = locale === "es";
  const t = useTranslations("search");
  const [editions, setEditions] = useState([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setEditions([]);
      setTotal(0);
      return;
    }
    const ctrl = new AbortController();
    fetch(`/api/editions/search?q=${encodeURIComponent(q)}`, {
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? r.json() : { editions: [] }))
      .then((d) => {
        setEditions(d.editions || []);
        setTotal(d.total || 0);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [query]);

  if (editions.length === 0) return null;

  return (
    <section className="mb-6 border-b border-gray-200 pb-5 dark:border-gray-700">
      <h3 className="mb-3 text-[12px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
        {t("dossiersTitle", { count: total })}
        {total > editions.length && (
          <span className="ml-2 font-normal normal-case tracking-normal">
            {t("dossiersShowing", { count: editions.length })}
          </span>
        )}
      </h3>

      <div className="flex gap-4 overflow-x-auto pb-2">
        {editions.map((e) => {
          const title = isES && e.titleES ? e.titleES : e.title;
          const subtitle = isES && e.subtitleES ? e.subtitleES : e.subtitle;
          const year = e.datePublished
            ? new Date(e.datePublished).getUTCFullYear()
            : null;
          return (
            <Link
              key={e.id}
              href={`/${locale}/editions/${e.id}`}
              className="group w-[132px] shrink-0"
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden border border-gray-200 bg-gray-100 transition-shadow group-hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
                {e.coverImage ? (
                  <Image
                    src={e.coverImage}
                    alt={title || `ila ${e.number}`}
                    fill
                    sizes="132px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center font-futura text-2xl font-bold text-[#BD0E0D]">
                    ila {e.number}
                  </div>
                )}
              </div>
              <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-[#BD0E0D]">
                ila {e.number}
                {year ? ` · ${year}` : ""}
              </p>
              <p className="text-[13px] font-bold leading-snug text-gray-900 group-hover:underline dark:text-gray-100">
                {title}
              </p>
              {subtitle && (
                <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-gray-600 dark:text-gray-400">
                  {subtitle}
                </p>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
