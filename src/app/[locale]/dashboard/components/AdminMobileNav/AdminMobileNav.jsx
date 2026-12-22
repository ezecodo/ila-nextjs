"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { FaEllipsisH, FaTimes } from "react-icons/fa";
import {
  BOTTOM_NAV_HEIGHT,
  BOTTOM_NAV_ROOM,
} from "../../../components/bottomNavRoom";
import { MAIN, MORE } from "./adminSections";

const matches = (pathname, { href, exact }) =>
  pathname === href || (!exact && !!pathname?.startsWith(`${href}/`));

function Badge({ count, className = "" }) {
  if (!count) return null;
  return (
    <span
      className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#BD0E0D] px-1 text-[11px] font-bold leading-none text-white ${className}`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

/**
 * Navegación del panel de la redacción en el móvil: barra inferior, hoja "Mehr" y
 * pestañas de la sección. `pathname` llega sin el idioma. `counts`: lo pendiente.
 */
export default function AdminMobileNav({ pathname, counts, isSuperAdmin }) {
  const t = useTranslations("stats");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const tabsRef = useRef(null);

  const badges = { ...counts, sales: counts.orders + counts.abos };
  const current = MAIN.find((item) =>
    [item, ...(item.tabs || [])].some((entry) => matches(pathname, entry)),
  );

  useEffect(() => setOpen(false), [pathname]);

  // La pestaña activa, a la vista
  useEffect(() => {
    const active = tabsRef.current?.querySelector("[aria-current]");
    if (active)
      tabsRef.current.scrollLeft =
        active.offsetLeft -
        (tabsRef.current.clientWidth - active.clientWidth) / 2;
  }, [pathname]);

  // Con la hoja abierta la página de atrás no se mueve
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const cell = (active) =>
    `relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-[5px] text-[11px] font-semibold leading-none active:bg-gray-100 dark:active:bg-gray-800 ${
      active
        ? "text-[#BD0E0D] dark:text-white"
        : "text-gray-600 dark:text-gray-300"
    }`;
  const mark = (active) =>
    active && (
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-[3px] bg-[#BD0E0D]"
      />
    );
  const moreActive = open || !current;

  return (
    <div className="md:hidden print:hidden">
      <style>{BOTTOM_NAV_ROOM}</style>

      {current?.tabs && (
        <nav
          ref={tabsRef}
          aria-label={t(current.label)}
          className="relative flex overflow-x-auto border-b border-gray-300 bg-white [scrollbar-width:none] dark:border-gray-700 dark:bg-gray-900 [&::-webkit-scrollbar]:hidden"
        >
          {current.tabs.map((tab) => {
            const active = matches(pathname, tab);
            return (
              <Link
                key={tab.href}
                href={`/${locale}${tab.href}`}
                aria-current={active ? "page" : undefined}
                className={`flex h-[46px] flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap border-b-[3px] px-3 text-[14px] font-semibold ${
                  active
                    ? "border-[#BD0E0D] text-[#BD0E0D] dark:text-white"
                    : "border-transparent text-gray-600 dark:text-gray-300"
                }`}
              >
                {t(tab.label)}
                <Badge count={badges[tab.badge]} />
              </Link>
            );
          })}
        </nav>
      )}

      {open && (
        // Debajo de la barra del header (56 px) y arriba de la inferior
        <div
          id="admin-more"
          className="fixed inset-x-0 bottom-[var(--ila-bottom-nav)] top-[56px] z-[45] overflow-y-auto overscroll-contain bg-gray-50 px-4 pb-6 dark:bg-gray-900"
        >
          {MORE.map((group) => (
            <section key={group.title} className="pt-5">
              <h2 className="text-[15px] font-bold text-gray-900 dark:text-gray-100">
                {t(group.title)}
              </h2>
              {group.note && (
                <p className="mt-0.5 text-[13px] leading-snug text-gray-600 dark:text-gray-400">
                  {t(group.note)}
                </p>
              )}
              <ul className="mt-2 grid grid-cols-2 gap-2">
                {group.items
                  .filter((item) => !item.superAdmin || isSuperAdmin)
                  .map((item) => {
                    const active = matches(pathname, item);
                    return (
                      <li key={item.href}>
                        <Link
                          href={`/${locale}${item.href}`}
                          onClick={() => setOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={`flex h-full min-h-[48px] items-center justify-between gap-2 border bg-white px-3 py-2 text-[14px] font-semibold leading-tight active:bg-gray-100 dark:bg-gray-800 ${
                            active
                              ? "border-[#BD0E0D] text-[#BD0E0D] dark:text-white"
                              : "border-gray-200 text-gray-800 dark:border-gray-700 dark:text-gray-100"
                          }`}
                        >
                          <span className="min-w-0 hyphens-auto break-words">
                            {t(item.label)}
                          </span>
                          <Badge
                            count={badges[item.badge]}
                            className="shrink-0"
                          />
                        </Link>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <nav
        aria-label={t("mobileNav")}
        className="fixed inset-x-0 bottom-0 z-[45] border-t border-gray-300 bg-white pb-[env(safe-area-inset-bottom)] dark:border-gray-700 dark:bg-gray-900"
      >
        <div className="flex" style={{ height: BOTTOM_NAV_HEIGHT }}>
          {MAIN.map((item) => {
            const active = !open && item === current;
            return (
              <Link
                key={item.href}
                href={`/${locale}${item.href}`}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cell(active)}
              >
                {mark(active)}
                <span className="relative">
                  <item.Icon size={18} aria-hidden />
                  <Badge
                    count={badges[item.badge]}
                    className="absolute -right-4 -top-2"
                  />
                </span>
                <span className="max-w-full truncate px-0.5">
                  {t(item.label)}
                </span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="admin-more"
            className={cell(moreActive)}
          >
            {mark(moreActive)}
            <span className="relative">
              {open ? (
                <FaTimes size={18} aria-hidden />
              ) : (
                <FaEllipsisH size={18} aria-hidden />
              )}
              {!open && (
                <Badge
                  count={badges.reviews}
                  className="absolute -right-4 -top-2"
                />
              )}
            </span>
            {t("mobileMore")}
          </button>
        </div>
      </nav>
    </div>
  );
}
