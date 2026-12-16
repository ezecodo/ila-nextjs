import type { ReactNode } from "react";
import MenuTitleBar from "../components/SectionsHeader/MenuTitleBar";

// Todas las páginas de "Unterstützt uns" (Spenden, Mitmachen, Anzeigen…) llevan la
// pestaña con su nombre del menú; las páginas no repiten ese título.
export default function SupportLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <MenuTitleBar fallback="supportIla" />
      {children}
    </>
  );
}
