"use client";

// Teléfono y tablet: las cifras del archivo cierran la portada, después de los
// carruseles (en la computadora son una tira y salen con las novedades, ver
// SlideBanner). Mismo banner, gestionado en /dashboard/banners.
import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import ArchiveStrip, { isArchiveBanner } from "./ArchiveStrip";

export default function ArchiveMobile({ className = "" }) {
  const locale = useLocale();
  const [banners, setBanners] = useState([]);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    // En la computadora no se ve: no pedir nada
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    let alive = true;
    (async () => {
      try {
        const res = await fetch(
          "/api/banners?position=edition-sidebar-stacked",
        );
        const data = await res.json();
        const strips = Array.isArray(data) ? data.filter(isArchiveBanner) : [];
        if (!alive || strips.length === 0) return;
        setBanners(strips);
        const statsRes = await fetch("/api/stats/site");
        const statsData = await statsRes.json();
        if (alive) setStats(statsData);
      } catch (error) {
        console.error("Error fetching archive banner:", error);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (banners.length === 0) return null;

  return (
    <div className={`flex flex-col gap-4 lg:hidden ${className}`}>
      {banners.map((banner) => (
        <ArchiveStrip
          key={banner.id}
          banner={banner}
          stats={stats}
          locale={locale}
        />
      ))}
    </div>
  );
}
