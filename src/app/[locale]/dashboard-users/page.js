"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import {
  FaArrowLeft,
  FaBookOpen,
  FaCompass,
  FaGlobeAmericas,
  FaHeart,
  FaHome,
  FaFilePdf,
  FaUserCog,
  FaExternalLinkAlt,
} from "react-icons/fa";
import AccountSettings from "../components/AccountSettings/AccountSettings";
import FavoriteArticlesList from "./FavoriteArticleList/FavoriteArticleList";
import PdfDossiers from "./PdfDossiers/PdfDossiers";
import LatestDossier from "./LatestDossier/LatestDossier";
import Expeditions from "./Expeditions/Expeditions";
import Overview from "./Overview/Overview";
import DashSkeleton from "./DashSkeleton";
import { DigiAboMark } from "../order/digital-abo/Wordmark";

// Acento del panel: con DIGIabo, el verde de la sub-marca (versión oscura para
// texto y botones sobre blanco, con buen contraste); sin abo, el rojo de ila.
// Los módulos lo leen de la variable CSS --dash-accent.
const ACCENT = { abo: "#46663f", free: "#BD0E0D" };

const ABO_TABS = [
  "overview",
  "latest-dossier",
  "favorites",
  "globila",
  "expeditions",
  "pdf-dossiers",
  "account",
];
const FREE_TABS = ["favorites", "account"];

const TAB_META = {
  overview: { label: "overview", Icon: FaHome },
  "latest-dossier": { label: "latest_dossier", Icon: FaBookOpen },
  favorites: { label: "favorites", Icon: FaHeart },
  globila: { label: "globila", Icon: FaGlobeAmericas, href: "/map" },
  expeditions: { label: "expeditions", Icon: FaCompass },
  "pdf-dossiers": { label: "pdf_dossiers", Icon: FaFilePdf },
  account: { label: "account", Icon: FaUserCog },
};

// La pestaña vive en la dirección (?tab=…): se puede mandar un enlace a una
// sección y el botón Atrás vuelve a la pestaña anterior.
const readTab = () =>
  typeof window === "undefined"
    ? null
    : new URLSearchParams(window.location.search).get("tab");

export default function UserDashboard() {
  // null = todavía no sabemos si tiene abo (no se muestra ninguna pestaña, así
  // no salta de "Lieblingsartikel" a la del abo al terminar la consulta)
  const [abo, setAbo] = useState(null);
  const [selectedTab, setSelectedTab] = useState(null);
  const locale = useLocale();
  const t = useTranslations("user_dashboard");
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";
  const navRef = useRef(null);
  const [navMore, setNavMore] = useState(false);

  const tabs = abo?.hasPdfAbo ? ABO_TABS : FREE_TABS;
  const pickTab = useCallback(
    (wanted, list) =>
      wanted && list.includes(wanted) && !TAB_META[wanted].href
        ? wanted
        : list[0],
    [],
  );

  useEffect(() => {
    fetch("/api/user/pdf-abo")
      .then((r) => r.json())
      .then((data) => {
        const info = {
          hasPdfAbo: !!data.hasPdfAbo,
          since: data.since || null,
          until: data.until || null,
        };
        setAbo(info);
        setSelectedTab(
          pickTab(readTab(), info.hasPdfAbo ? ABO_TABS : FREE_TABS),
        );
      })
      .catch(() => {
        setAbo({ hasPdfAbo: false });
        setSelectedTab(pickTab(readTab(), FREE_TABS));
      });
  }, [pickTab]);

  // Atrás / adelante del navegador
  useEffect(() => {
    if (!abo) return;
    const onPop = () => setSelectedTab(pickTab(readTab(), tabs));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [abo, tabs, pickTab]);

  const goTab = useCallback(
    (key) => {
      if (key === selectedTab) return;
      setSelectedTab(key);
      const url = new URL(window.location.href);
      url.searchParams.set("tab", key);
      window.history.pushState(null, "", url);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [selectedTab],
  );

  // En el móvil las pestañas se desplazan de costado: un degradé a la derecha
  // avisa que hay más mientras no se llegó al final.
  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    const check = () =>
      setNavMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    check();
    el.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      el.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [abo]);

  // la pestaña activa siempre a la vista en la barra
  useEffect(() => {
    navRef.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selectedTab]);

  const hasAbo = !!abo?.hasPdfAbo;

  return (
    <div
      className="min-h-screen bg-gray-100 dark:bg-gray-900"
      style={{ "--dash-accent": hasAbo ? ACCENT.abo : ACCENT.free }}
    >
      {/* Barra de regreso al panel admin (solo en modo vista previa) */}
      {isAdmin && (
        <div className="bg-gray-900 text-sm text-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 md:px-6">
            <span className="opacity-80">{t("adminPreviewNote")}</span>
            <Link
              href={`/${locale}/dashboard`}
              className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold hover:underline"
            >
              <FaArrowLeft size={11} /> {t("backToAdmin")}
            </Link>
          </div>
        </div>
      )}

      {/* Encabezado + pestañas */}
      <div
        className={
          hasAbo
            ? "relative overflow-hidden text-white"
            : "border-b border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800"
        }
        style={
          hasAbo
            ? {
                background: "linear-gradient(135deg, #46663f 0%, #2c4327 100%)",
              }
            : undefined
        }
      >
        {hasAbo && (
          <>
            {/* filete rojo de la marca madre y textura de rayas */}
            <span className="absolute inset-x-0 top-0 h-[3px] bg-[#BD0E0D]" />
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-[0.07]"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(135deg, #fff 0 1px, transparent 1px 14px)",
              }}
            />
          </>
        )}
        <div className="relative mx-auto max-w-6xl px-4 md:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pb-4 pt-6">
            <h1
              className={`font-oswald text-[28px] font-semibold leading-none ${
                hasAbo ? "text-white" : "text-gray-900 dark:text-gray-100"
              }`}
            >
              {t("title")}
            </h1>
            {hasAbo && <DigiAboMark glow={false} />}
          </div>

          <div className="relative">
            <nav
              ref={navRef}
              aria-label={t("title")}
              className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {abo &&
                tabs.map((key) => {
                  const { label, Icon, href } = TAB_META[key];
                  const active = selectedTab === key;
                  const cls = `relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-[3px] px-3 pb-3 pt-2 text-sm font-semibold transition-colors ${
                    hasAbo
                      ? active
                        ? "border-[#89B881] text-white"
                        : "border-transparent text-white/70 hover:text-white"
                      : active
                        ? "border-[#BD0E0D] text-[#BD0E0D]"
                        : "border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
                  }`;
                  const inner = (
                    <>
                      <Icon
                        size={13}
                        className={
                          hasAbo && active ? "text-[#89B881]" : "opacity-80"
                        }
                      />
                      {key === "globila" ? (
                        <span>
                          GLOB
                          <span className={hasAbo ? "text-[#89B881]" : ""}>
                            ila
                          </span>
                        </span>
                      ) : (
                        t(`tabs.${label}`)
                      )}
                      {href && (
                        <FaExternalLinkAlt size={9} className="opacity-60" />
                      )}
                    </>
                  );
                  return href ? (
                    <Link key={key} href={`/${locale}${href}`} className={cls}>
                      {inner}
                    </Link>
                  ) : (
                    <button
                      key={key}
                      type="button"
                      onClick={() => goTab(key)}
                      aria-current={active ? "page" : undefined}
                      className={cls}
                    >
                      {inner}
                    </button>
                  );
                })}
              {!abo && <span className="h-[43px]" />}
            </nav>
            {navMore && (
              <span
                aria-hidden
                className={`pointer-events-none absolute inset-y-0 right-0 w-12 ${
                  hasAbo
                    ? "bg-gradient-to-l from-[#2c4327]"
                    : "bg-gradient-to-l from-white dark:from-gray-800"
                }`}
              />
            )}
          </div>
        </div>
      </div>

      {/* Contenido */}
      <div className="mx-auto max-w-6xl px-4 py-6 md:px-6">
        {!abo || !selectedTab ? (
          <DashSkeleton label={t("loading")} />
        ) : (
          <>
            {selectedTab === "overview" && hasAbo && (
              <Overview
                locale={locale}
                abo={abo}
                name={session?.user?.name}
                onTab={goTab}
              />
            )}
            {selectedTab === "account" && <AccountSettings />}
            {selectedTab === "latest-dossier" && hasAbo && (
              <LatestDossier locale={locale} />
            )}
            {selectedTab === "favorites" && <FavoriteArticlesList />}
            {selectedTab === "expeditions" && hasAbo && (
              <Expeditions locale={locale} />
            )}
            {selectedTab === "pdf-dossiers" && hasAbo && (
              <PdfDossiers locale={locale} />
            )}
          </>
        )}
      </div>
    </div>
  );
}
