"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { DigiAboMark } from "../order/digital-abo/Wordmark";
import {
  ABO_TABS,
  DASH_TAB_EVENT,
  FREE_TABS,
  TAB_META,
} from "../dashboard-users/sections";

/**
 * Lo propio de quien entró con su cuenta, arriba del menú del móvil: con el
 * Digital-Abo, un acceso a cada función; sin él, favoritos y cuenta.
 */
export default function MemberMenu({ locale, name, hasAbo, onNavigate }) {
  const t = useTranslations("user_dashboard");
  const tHeader = useTranslations("header");
  const pathname = usePathname();
  const inDashboard = pathname === `/${locale}/dashboard-users`;
  const firstName = name?.trim().split(/\s+/)[0];

  const onClick = (e, key) => {
    if (inDashboard && !TAB_META[key].href) {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent(DASH_TAB_EVENT, { detail: key }));
    }
    onNavigate();
  };

  return (
    <section
      aria-label={t("title")}
      className="border-b border-white/15 px-4 pb-4 pt-3 text-white min-[360px]:px-5"
      style={{
        background: hasAbo
          ? "linear-gradient(135deg, #46663f 0%, #2c4327 100%)"
          : "rgba(0,0,0,0.15)",
      }}
    >
      <div className="mb-3 flex min-h-[40px] items-center justify-between gap-3">
        <p className="min-w-0 truncate text-[17px] font-bold">
          {firstName ? tHeader("greeting", { name: firstName }) : t("title")}
        </p>
        {hasAbo && <DigiAboMark glow={false} />}
      </div>
      <ul className="grid grid-cols-2 gap-2">
        {(hasAbo ? ABO_TABS : FREE_TABS).map((key) => {
          const { label, Icon, href } = TAB_META[key];
          return (
            // la primera (Übersicht) a todo el ancho: con siete, no queda un hueco
            <li key={key} className={key === "overview" ? "col-span-2" : ""}>
              <Link
                href={`/${locale}${href || `/dashboard-users?tab=${key}`}`}
                onClick={(e) => onClick(e, key)}
                className="flex h-[46px] items-center gap-2 bg-white/10 px-2.5 text-[13px] min-[360px]:text-[14px] font-semibold active:bg-white/25"
              >
                <Icon
                  size={16}
                  aria-hidden
                  className={`shrink-0 ${hasAbo ? "text-[#a9d1a1]" : ""}`}
                />
                <span className="min-w-0 leading-tight">
                  {t(`tabs.${label}`)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
