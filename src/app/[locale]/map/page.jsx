"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { FaArrowLeft } from "react-icons/fa";

// Importar el NUEVO GlobeMap (con Three.js aislado)
const GlobeMap = dynamic(() => import("../components/GlobeMap/GlobeMap"), {
  ssr: false,
});

export default function MapaPage() {
  const locale = useLocale();
  const t = useTranslations("user_dashboard");
  const router = useRouter();

  // Salida de GLOBila al panel del DIGIabo. Si se llegó desde el panel,
  // "Atrás" vuelve a la misma pestaña (Expeditionen, Übersicht…); si se entró
  // directo, abre la Übersicht.
  const backToDashboard = (e) => {
    try {
      const ref = document.referrer && new URL(document.referrer);
      if (
        ref &&
        ref.origin === window.location.origin &&
        ref.pathname.includes("/dashboard-users") &&
        window.history.length > 1
      ) {
        e.preventDefault();
        router.back();
      }
    } catch {
      // sigue el enlace normal
    }
  };

  return (
    // Márgenes negativos para romper el padding horizontal del <main> del layout
    // y que el globo ocupe todo el ancho (sin barras claras a los lados).
    <div
      className="relative -mx-2 sm:-mx-3 md:-mx-4 lg:-mx-6 -mt-[64px] md:mt-0"
      style={{ backgroundColor: "#050505" }}
    >
      <GlobeMap />
      {/* escritorio: arriba a la izquierda, debajo del logo GLOBila (que se
          acomoda en esa esquina al primer gesto); móvil: abajo (arriba va el
          buscador de filtros a casi todo el ancho) */}
      <Link
        href={`/${locale}/dashboard-users`}
        onClick={backToDashboard}
        className="absolute bottom-20 left-3 z-40 inline-flex items-center gap-2 border border-white/25 border-l-[3px] border-l-[#89B881] bg-black/60 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:border-white/50 hover:bg-black/80 md:bottom-auto md:left-6 md:top-[80px] md:text-sm"
      >
        <FaArrowLeft size={11} className="text-[#89B881]" />
        {t("globe_back")}
      </Link>
    </div>
  );
}
