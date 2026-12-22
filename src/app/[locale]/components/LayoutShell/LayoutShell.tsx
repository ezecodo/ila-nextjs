"use client";

import { usePathname } from "next/navigation";
import { ReactNode } from "react";
import Header from "../Header";
import FolioLine from "../FolioLine";
import Footer from "../Footer";
import InstagramVisit from "../InstagramVisit/InstagramVisit";
import PendingFavoriteSaver from "../FavoriteButton/PendingFavoriteSaver";

export default function LayoutShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const hideLayout = pathname === "/de/links" || pathname === "/es/links";

  // Paneles y pantallas de trabajo: sin el renglón del lema
  const showFolio = !/^\/(de|es)\/(dashboard|map|pdf-reader)/.test(pathname);

  // "Mein ila" y GLOBila son una herramienta, no la web: sin footer. Lo legal está
  // en el menú y en la sección Konto (dashboard-users/LegalLinks).
  const showFooter = !/^\/(de|es)\/(dashboard-users|map)(\/|$)/.test(pathname);

  // Panel de la redacción: sin footer solo en el móvil (tiene barra inferior)
  const isPanel = /^\/(de|es)\/dashboard(\/|$)/.test(pathname);

  if (hideLayout) {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col min-h-screen overflow-x-clip">
      <Header />
      {showFolio && <FolioLine />}
      {/* pt en px: compensa el header fijo de 56px, que no crece con la escala de fuente (con el
          renglón del lema, ese margen lo pone él) */}
      <main
        className={`flex-grow w-full px-2 sm:px-3 md:px-4 lg:px-6 lg:pt-0 ${showFolio ? "pt-[12px]" : "pt-[64px]"}`}
      >
        {children}
      </main>
      {showFooter && (
        <div className={isPanel ? "hidden md:contents" : "contents"}>
          <Footer />
        </div>
      )}
      <PendingFavoriteSaver />
      <InstagramVisit />
    </div>
  );
}
