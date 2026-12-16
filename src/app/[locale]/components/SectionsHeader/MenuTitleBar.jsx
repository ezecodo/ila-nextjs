"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { navSections } from "../DesktopNavMenu/navMenuConfig";
import PageTitleBar from "./PageTitleBar";

// Pestaña de título para páginas que están en el menú (Über uns, Unterstützt
// uns…): dice el nombre de la página tal como figura en el menú, así coincide
// con donde se hizo clic. Se busca por la dirección en navMenuConfig; para
// páginas que no están en el menú, `extra` ({ dirección: clave de navMenu });
// si no, `fallback`.
const labelFor = (items, path) => {
  for (const item of items) {
    if (item.href === path) return item.labelKey;
    if (item.items) {
      const found = labelFor(item.items, path);
      if (found) return found;
    }
  }
  return null;
};

export default function MenuTitleBar({ fallback, extra = {} }) {
  const t = useTranslations("navMenu");
  const path = (usePathname() || "/").replace(/\/$/, "") || "/";
  const key = labelFor(navSections, path) || extra[path];
  return <PageTitleBar title={key ? t(key) : t(fallback)} />;
}
