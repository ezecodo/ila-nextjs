"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { FaEllipsisH } from "react-icons/fa";
import { TAB_META } from "./sections";

const MAIN = ["overview", "latest-dossier", "favorites", "pdf-dossiers"];
const MORE = ["globila", "expeditions", "account"];
const HEIGHT = 60;

// --ila-bottom-nav: lo que ocupa la barra. Lo leen las otras piezas pegadas abajo
// (reproductor de expediciones, PDF de favoritos) para quedar encima.
const ROOM = `@media (max-width: 767px) {
  :root { --ila-bottom-nav: calc(${HEIGHT}px + env(safe-area-inset-bottom)); }
  body { padding-bottom: var(--ila-bottom-nav); }
}`;

/** Barra inferior del panel en el móvil (solo Digital-Abo). */
export default function DashBottomNav({ selected, onTab }) {
  const t = useTranslations("user_dashboard");
  const locale = useLocale();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const pick = (key) => {
    setOpen(false);
    onTab(key);
  };

  const cell = (active) =>
    `relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-[5px] text-[11px] font-semibold leading-none transition-colors active:bg-black/20 ${
      active ? "text-white" : "text-white/75"
    }`;
  const mark = (active) =>
    active && (
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-[3px] bg-[#89B881]"
      />
    );
  const moreActive = open || MORE.includes(selected);

  return (
    <div className={`md:hidden print:hidden ${open ? "relative z-[72]" : ""}`}>
      <style>{ROOM}</style>

      {open && (
        <div
          className="fixed inset-0 bg-black/50"
          onClick={() => setOpen(false)}
          aria-hidden
        />
      )}

      <nav
        aria-label={t("title")}
        className="fixed inset-x-0 bottom-0 z-[45] bg-[#2c4327] pb-[env(safe-area-inset-bottom)] text-white shadow-[0_-4px_16px_-6px_rgba(0,0,0,0.4)]"
      >
        {open && (
          <ul
            id="dash-more"
            className="absolute inset-x-0 bottom-full border-t-[3px] border-[#89B881] bg-white dark:bg-gray-800"
          >
            {MORE.map((key) => {
              const { label, Icon, href } = TAB_META[key];
              const cls = `flex min-h-[60px] w-full items-center gap-4 px-5 py-2.5 text-left active:bg-gray-100 dark:active:bg-gray-700 ${
                selected === key ? "bg-[#89B881]/15" : ""
              }`;
              const body = (
                <>
                  <Icon
                    size={19}
                    className="shrink-0 text-[#46663f] dark:text-[#89B881]"
                  />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-bold text-gray-900 dark:text-gray-100">
                      {t(`tabs.${label}`)}
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-gray-600 dark:text-gray-400">
                      {t(`nav.${label}_text`)}
                    </span>
                  </span>
                </>
              );
              return (
                <li
                  key={key}
                  className="border-b border-gray-200 dark:border-gray-700"
                >
                  {href ? (
                    <Link href={`/${locale}${href}`} className={cls}>
                      {body}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => pick(key)}
                      aria-current={selected === key ? "page" : undefined}
                      className={cls}
                    >
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex" style={{ height: HEIGHT }}>
          {MAIN.map((key) => {
            const { label, Icon } = TAB_META[key];
            const active = selected === key && !open;
            return (
              <button
                key={key}
                type="button"
                onClick={() => pick(key)}
                aria-current={selected === key ? "page" : undefined}
                className={cell(active)}
              >
                {mark(active)}
                <Icon size={18} className={active ? "text-[#89B881]" : ""} />
                {t(`nav.${label}`)}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="dash-more"
            className={cell(moreActive)}
          >
            {mark(moreActive)}
            <FaEllipsisH
              size={18}
              className={moreActive ? "text-[#89B881]" : ""}
            />
            {t("nav.more")}
          </button>
        </div>
      </nav>
    </div>
  );
}
