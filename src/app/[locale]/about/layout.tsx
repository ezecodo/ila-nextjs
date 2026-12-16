import type { ReactNode } from "react";
import MenuTitleBar from "../components/SectionsHeader/MenuTitleBar";

// Todas las páginas de "Über uns" (Kontakt, Impressum, Geschichte…) llevan la
// pestaña con su nombre del menú; las páginas no repiten ese título.
export default function AboutLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* /about/speakers no está en el menú (solo en el sitemap) */}
      <MenuTitleBar
        fallback="aboutUs"
        extra={{ "/about/speakers": "speakers" }}
      />
      {children}
    </>
  );
}
