// app/[locale]/components/AktuellesPreview/AktuellesPreview.tsx
"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import Link from "next/link";
import Image from "next/image";

import QuietSectionHeader from "../SectionsHeader/QuietSectionHeader";

interface Aktuelles {
  id: number;
  title: string;
  titleES: string | null;
  content: string;
  contentES: string | null;
  date: string;
  images?: { url: string; alt: string | null }[];
}

export default function AktuellesPreview({
  onCountChange,
  large = false,
}: {
  onCountChange?: (count: number) => void;
  large?: boolean; // columna ancha de la portada: títulos y fotos más grandes
}) {
  const locale = useLocale();
  const [items, setItems] = useState<Aktuelles[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/aktuelles?limit=10")
      .then((res) => res.json())
      .then((data) => {
        const twoMonthsAgo = new Date();
        twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);

        // Filtramos por fecha y ordenamos
        const sorted = (data.items || [])
          .filter((item: Aktuelles) => {
            const itemDate = new Date(item.date);
            itemDate.setHours(0, 0, 0, 0);
            twoMonthsAgo.setHours(0, 0, 0, 0);
            return itemDate >= twoMonthsAgo;
          })
          .sort(
            (a: Aktuelles, b: Aktuelles) =>
              new Date(b.date).getTime() - new Date(a.date).getTime(),
          )
          .slice(0, 3);

        setItems(sorted);
        setLoading(false);
        onCountChange?.(sorted.length);
      })
      .catch(() => {
        setLoading(false);
        onCountChange?.(0);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetch corre una
    // sola vez al montar, ver misma nota en Events.js
  }, []);

  const getTitle = (item: Aktuelles) =>
    locale === "es" && item.titleES ? item.titleES : item.title;

  // Comienzo del texto, sin etiquetas, para la noticia destacada del móvil
  const getTeaser = (item: Aktuelles) => {
    const html =
      (locale === "es" && item.contentES ? item.contentES : item.content) || "";
    const text = html
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, " ")
      .trim();
    // Si el texto empieza repitiendo el título, no se muestra dos veces
    const title = getTitle(item).trim();
    return text.startsWith(title) ? text.slice(title.length).trim() : text;
  };

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString(locale === "es" ? "es-ES" : "de-DE", {
      day: "2-digit",
      month: "short",
    });

  if (loading || items.length === 0) return null;

  return (
    <div className="w-full">
      <QuietSectionHeader
        variant="chip"
        title={locale === "es" ? "Actualidad" : "Aktuelles"}
        rightElement={
          <Link
            href="/aktuell/aktuelles"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#BD0E0D] hover:text-[#a50c0b] transition-colors group whitespace-nowrap"
          >
            <span className="border-b border-transparent group-hover:border-[#BD0E0D] transition-all">
              {locale === "es" ? "Ver archivo" : "Zum Archiv"}
            </span>
            <span className="group-hover:translate-x-1 transition-transform">
              →
            </span>
          </Link>
        }
      />

      {/* --- Móvil: la primera destacada (foto a lo ancho + comienzo del
          texto) y las demás en filas compactas con miniatura a la derecha.
          Antes cada noticia era título + foto de 320 px y tres ocupaban
          casi tres pantallas. --- */}
      <div className="flex flex-col md:hidden">
        {items.map((item, idx) => {
          const img = item.images?.[0];
          const href = `/aktuell/aktuelles?scrollTo=${item.id}`;
          const date = (
            <time
              dateTime={item.date}
              className="block text-[12px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400"
            >
              {formatDate(item.date)}
            </time>
          );
          if (idx === 0) {
            const teaser = getTeaser(item);
            return (
              <article
                key={item.id}
                className="group border-b border-gray-200 pb-4 pt-3 dark:border-gray-800"
              >
                <Link href={href} className="block active:opacity-80">
                  {img?.url && (
                    // Foto horizontal a lo ancho; si es vertical o una
                    // ilustración, entera sobre una copia desenfocada.
                    <div className="relative mb-3 aspect-[3/2] w-full overflow-hidden bg-gray-100 dark:bg-gray-800">
                      <Image
                        src={img.url}
                        alt=""
                        aria-hidden="true"
                        fill
                        sizes="100vw"
                        quality={40}
                        className="scale-110 object-cover opacity-60 blur-xl"
                      />
                      <Image
                        src={img.url}
                        alt={img.alt || getTitle(item)}
                        fill
                        sizes="100vw"
                        quality={85}
                        className="object-contain"
                      />
                    </div>
                  )}
                  {date}
                  <h4 className="mt-1 font-oswald text-[20px] font-semibold leading-[1.15] text-[#2b2b2b] text-balance line-clamp-4 dark:text-gray-100">
                    {getTitle(item)}
                  </h4>
                  {teaser && (
                    <p className="mt-1.5 text-[15px] leading-snug text-gray-600 line-clamp-2 dark:text-gray-400">
                      {teaser}
                    </p>
                  )}
                </Link>
              </article>
            );
          }
          return (
            <article
              key={item.id}
              className="group border-b border-gray-200 py-3 last:border-b-0 dark:border-gray-800"
            >
              <Link href={href} className="flex items-start gap-3 active:opacity-80">
                <div className="min-w-0 flex-1">
                  {date}
                  <h4 className="mt-1 font-oswald text-[17px] font-semibold leading-[1.2] text-[#2b2b2b] line-clamp-3 dark:text-gray-100">
                    {getTitle(item)}
                  </h4>
                </div>
                {img?.url && (
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden bg-gray-100 dark:bg-gray-800">
                    <Image
                      src={img.url}
                      alt={img.alt || getTitle(item)}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>
                )}
              </Link>
            </article>
          );
        })}
      </div>

      {/* --- Tablet/escritorio: filas sin caja, separadas por hairlines --- */}
      <div className="hidden md:flex md:flex-col">
        {items.map((item) => (
          <article
            key={item.id}
            className="group py-3 border-b border-gray-100 dark:border-gray-800 last:border-b-0"
          >
            {/* Fecha — rojo de marca */}
            <p className="text-[11px] font-semibold text-[#BD0E0D] mb-1 uppercase tracking-wider">
              {formatDate(item.date)}
            </p>

            {/* Título en sans con subrayado animado */}
            <Link href={`/aktuell/aktuelles?scrollTo=${item.id}`} className="block md:flex md:items-start md:gap-4">
              <h4 className={`md:flex-1 font-oswald ${large ? "text-xl xl:text-2xl" : "text-[17px]"} font-semibold leading-[1.2] text-[#2b2b2b] dark:text-gray-100 text-balance`}>
                <span className="bg-gradient-to-r from-[#BD0E0D] to-[#BD0E0D] bg-[length:0%_2px] bg-left-bottom bg-no-repeat group-hover:bg-[length:100%_2px] transition-all duration-500">
                  {getTitle(item)}
                </span>
              </h4>

              {/* Imagen: grande en el teléfono, miniatura al costado desde tablet */}
              {item.images?.[0]?.url && (
                <div className={`w-full overflow-hidden h-80 mt-3 md:mt-0 md:shrink-0 ${large ? "md:h-32 md:w-40 xl:h-40 xl:w-52" : "md:h-20 md:w-28"}`}>
                  <div className="relative w-full h-full bg-gray-50 dark:bg-gray-800">
                    <Image
                      src={item.images[0].url}
                      alt={item.images[0].alt || getTitle(item)}
                      fill
                      quality={90}
                      className={`object-contain md:object-cover ${large ? "object-[50%_25%]" : "object-center"}`}
                      sizes="(max-width: 768px) 100vw, 400px"
                    />
                  </div>
                </div>
              )}
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
