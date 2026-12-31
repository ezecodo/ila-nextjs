"use client";

// Reemplaza a los antiguos SideBanner50 + PartyBanner (hardcodeados) en el sidebar de la
// edición actual. Trae los banners activos del sidebar desde /api/banners (gestionables en
// /dashboard/banners) — el equipo de ila decide qué se muestra sin tocar código.
//
// Dos formas de mostrarlos, elegidas por banner en el dashboard (campo `position`):
// - "edition-sidebar-stacked": apilados, todos siempre visibles (uno debajo del otro).
// - "edition-sidebar": carrusel — si hay 2+ banners ahí, rotan uno a la vez.
// Los apilados van primero, seguidos del carrusel (si hay banners ahí) — se pueden combinar.
//
// prop `maxColumns`: cuántas columnas tiene libres la franja de novedades de la
// home (lg+). Cada banner apilado ocupa una y el carrusel otra; si no entran
// todas, TODOS los banners pasan al carrusel en una sola columna. Sin este prop
// no hay límite.
//
// prop `hero`: si queda un solo banner en la franja, se dibuja grande (ver BannerSlide).
// Los banners que sólo traen cifras del sitio no ocupan columna: van debajo, como tira a
// todo el ancho (ArchiveStrip) — sólo en lg+: antes van al final de la portada (ArchiveMobile). Por eso el componente usa `lg:contents` + `col-span-full`.
import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import Slider from "../../SafeSlick/SafeSlick";
import BannerSlide, { BANNER_HEIGHT } from "./BannerSlide";
import ArchiveStrip, { isArchiveBanner } from "./ArchiveStrip";
import { normalizeBlocks } from "./blocks";

import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";

const CAROUSEL_SETTINGS = {
  dots: true,
  infinite: true,
  speed: 500,
  slidesToShow: 1,
  slidesToScroll: 1,
  autoplay: true,
  autoplaySpeed: 6000,
  pauseOnHover: true,
  arrows: false,
  dotsClass: "slick-dots !bottom-2",
};

export default function SlideBanner({
  maxColumns = Infinity,
  hero = false,
  onColumnsChange, // cuántas columnas ocupan los banners en la franja
  className = "",
}) {
  const locale = useLocale();
  const [stacked, setStacked] = useState(null); // null = cargando
  const [carousel, setCarousel] = useState(null);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [stackedRes, carouselRes] = await Promise.all([
          fetch("/api/banners?position=edition-sidebar-stacked"),
          fetch("/api/banners?position=edition-sidebar"),
        ]);
        const [stackedData, carouselData] = await Promise.all([
          stackedRes.json(),
          carouselRes.json(),
        ]);
        const stackedList = Array.isArray(stackedData) ? stackedData : [];
        const carouselList = Array.isArray(carouselData) ? carouselData : [];
        if (cancelled) return;
        setStacked(stackedList);
        setCarousel(carouselList);

        // Solo pedimos las stats del sitio si algún banner tiene un bloque "stats"
        const needsStats = [...stackedList, ...carouselList].some((b) =>
          normalizeBlocks(b.blocks).items.some((block) => block.type === "stats"),
        );
        if (needsStats) {
          const statsRes = await fetch("/api/stats/site", { cache: "no-store" });
          const statsData = await statsRes.json();
          if (!cancelled) setStats(statsData);
        }
      } catch (error) {
        console.error("Error fetching sidebar banners:", error);
        if (!cancelled) {
          setStacked([]);
          setCarousel([]);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const strips = (stacked || []).filter(isArchiveBanner);
  const cards = (stacked || []).filter((banner) => !strips.includes(banner));
  const columnsNeeded = cards.length + (carousel?.length > 0 ? 1 : 0);
  // Más banners que columnas libres → todos al carrusel (ver nota arriba).
  const mergeAll = columnsNeeded > Math.max(1, maxColumns);
  const columns = mergeAll ? 1 : columnsNeeded;
  useEffect(() => {
    onColumnsChange?.(columns);
  }, [columns, onColumnsChange]);

  if (stacked === null || carousel === null) return null; // cargando
  if (stacked.length === 0 && carousel.length === 0) return null;

  const stackedToRender = mergeAll ? [] : cards;
  const carouselToRender = mergeAll ? [...cards, ...carousel] : carousel;

  const isHero = hero && columnsNeeded === 1 && carouselToRender.length <= 1;

  // Si sólo hay cifras, por debajo de lg no queda nada: sin caja, sin hueco
  const onlyStrips = cards.length === 0 && carousel.length === 0;

  return (
    // lg:contents → en la home cada banner es una columna más de la franja
    <div
      className={`${onlyStrips ? "hidden" : "flex"} flex-col gap-4 lg:contents ${className}`}
    >
      {stackedToRender.map((banner) => (
        <BannerSlide
          key={banner.id}
          banner={banner}
          stats={stats}
          locale={locale}
          hero={isHero}
        />
      ))}

      {carouselToRender.length === 1 && (
        <BannerSlide
          banner={carouselToRender[0]}
          stats={stats}
          locale={locale}
          hero={isHero}
        />
      )}

      {carouselToRender.length > 1 && (
        <div
          className="min-w-0 [&_.slick-list]:h-full [&_.slick-track]:h-full [&_.slick-slide>div]:h-full [&_.slick-slide]:h-full"
          style={{ height: BANNER_HEIGHT, flexShrink: 0 }}
        >
          <Slider {...CAROUSEL_SETTINGS}>
            {carouselToRender.map((banner) => (
              <div key={banner.id} className="h-full">
                <BannerSlide banner={banner} stats={stats} locale={locale} />
              </div>
            ))}
          </Slider>
        </div>
      )}

      {strips.map((banner) => (
        <div key={banner.id} className="hidden lg:!col-span-full lg:block">
          <ArchiveStrip banner={banner} stats={stats} locale={locale} />
        </div>
      ))}
    </div>
  );
}
