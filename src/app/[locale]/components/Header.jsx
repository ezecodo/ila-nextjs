"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter, usePathname } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import SearchBar from "./SearchBar";
import Link from "next/link";

import IlaLogo50 from "../components/IlaLogo/ilaLogo50";
import CartButton from "./Cart/CartButton";
import LoginModal from "./LoginModal/LoginModal";
import { COMPACT_HEADER_EVENT } from "./compactHeader";

import styles from "./Header.module.css";

import { useLocale } from "next-intl";
import DesktopNavMenu from "./DesktopNavMenu/DesktopNavMenu";
import LatinAmericaBackground from "../components/LatinAmericaBackground/LatinAmericaBackground";
import { navSections } from "./DesktopNavMenu/navMenuConfig";
import {
  FaBars,
  FaTimes,
  FaUser,
  FaSignOutAlt,
  FaSignInAlt,
  FaTachometerAlt,
  FaSun,
  FaMoon,
  FaFacebook,
  FaInstagram,
} from "react-icons/fa";

// Umbrales del header de escritorio (px)
const COMPACT_FROM = 24; // por encima de esto, arriba de todo, sigue grande
const COMPACT_AFTER = 12; // bajada seguida que alcanza para compactarlo
const EXPAND_AFTER = 80; // subida seguida (o cercanía al tope) que lo agranda

const SHRINK = 128; // lo que se achica el header al compactarse
// header compacto: la barra del dossier queda pegada debajo, sin margen
// (en escritorio el header no tiene sombra: rojo parejo con el selector)
const COMPACT_OFFSET = 71;

const isDesktop = () => window.matchMedia("(min-width: 1024px)").matches;
const inScrollable = (el) => el?.closest?.(".overflow-auto, .overflow-y-auto");

// useLayoutEffect en el navegador (antes de pintar); en el servidor no existe
const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function Header() {
  const pathname = usePathname();
  const isDashboard = pathname?.includes("/dashboard");
  const isMap = pathname?.endsWith("/map");
  const isHome = pathname === "/";
  // Páginas que arrancan (y se quedan) con el header comprimido
  const forceCompact = isDashboard || isMap;

  const [isCompact, setIsCompact] = useState(forceCompact);
  const compactRef = useRef(isCompact);
  useEffect(() => {
    compactRef.current = isCompact;
  }, [isCompact]);
  const rafRef = useRef(null);
  const prevScrollYRef = useRef(0);
  const directionStartRef = useRef(0);
  const directionRef = useRef("none");
  const settlingRef = useRef(false); // la página se está acomodando sola
  const locale = useLocale();
  const { data: session } = useSession();
  const router = useRouter();
  const t = useTranslations("header");
  const tNav = useTranslations("navMenu");
  const [activeMobileSection, setActiveMobileSection] = useState(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const toggleMenu = () => setMenuOpen(!menuOpen);

  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("theme");
      if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
        return true;
      }
      return savedTheme === "dark";
    }
    return false;
  });

  const [mounted, setMounted] = useState(false);
  // Para el ícono/título del botón de tema: en el servidor no hay localStorage ni
  // prefers-color-scheme (darkMode siempre sale false), así que hasta montar se dibuja
  // como "claro" — si no, React tira error de hidratación con el sistema en modo oscuro.
  const isDark = mounted && darkMode;
  useEffect(() => setMounted(true), []);

  // También al cambiar de página: si no, quedaría compacto arriba de todo
  useEffect(() => {
    setIsCompact(forceCompact || window.scrollY > COMPACT_FROM);
    prevScrollYRef.current = window.scrollY;
    directionRef.current = "none";
  }, [forceCompact, pathname]);

  useEffect(() => {
    if (forceCompact) return;

    // Salió de arriba de todo en este movimiento (teclado, táctil, barra)
    let leftTop = false;
    let settleTimer = null;

    const settleAt = (top) => {
      if (Math.abs(top - window.scrollY) < 1) return;
      settlingRef.current = true;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        settlingRef.current = false;
      }, 700);
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top, behavior: calm ? "auto" : "smooth" });
    };

    // Si el movimiento que lo compactó fue corto, el comienzo de la página
    // quedaría a medias debajo del header: vuelve a su lugar, una sola vez.
    const handleScrollEnd = () => {
      if (!leftTop) return;
      leftTop = false;
      if (isDesktop() && window.scrollY < SHRINK) settleAt(0);
    };

    const handleScroll = () => {
      if (rafRef.current) return;

      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const scrollY = window.scrollY;
        const delta = scrollY - prevScrollYRef.current;
        const maxScroll =
          document.documentElement.scrollHeight - window.innerHeight;

        if (delta > 2 && directionRef.current !== "down") {
          directionRef.current = "down";
          directionStartRef.current = prevScrollYRef.current;
        } else if (
          delta < -2 &&
          directionRef.current !== "up" &&
          // Al compactarse, la página se acorta y en las cortas el navegador
          // retrocede solo: eso no es la persona subiendo.
          scrollY < maxScroll - 2
        ) {
          directionRef.current = "up";
          directionStartRef.current = prevScrollYRef.current;
        }
        prevScrollYRef.current = scrollY;

        if (settlingRef.current) {
          directionRef.current = "none";
          return;
        }

        const start = directionStartRef.current;
        if (directionRef.current === "down" && delta > 0) {
          if (scrollY > COMPACT_FROM && scrollY > start + COMPACT_AFTER) {
            if (start < COMPACT_FROM && !compactRef.current) leftTop = true;
            setIsCompact(true);
          }
        } else if (directionRef.current === "up" && delta < 0) {
          if (scrollY < EXPAND_AFTER || scrollY < start - EXPAND_AFTER)
            setIsCompact(false);
        }
      });
    };

    // Lo pide la portada al cambiar de dossier. `detail` es la barra del dossier:
    // si quedó tapada por el header, se la trae a la vista con su margen.
    const handleCompactRequest = (e) => {
      directionRef.current = "none";
      setIsCompact(true);
      const bar = e.detail;
      if (!bar || !isDesktop()) return;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const { top, bottom } = bar.getBoundingClientRect();
          if (top < COMPACT_OFFSET && bottom > 0)
            settleAt(Math.max(0, window.scrollY + top - COMPACT_OFFSET));
        }),
      );
    };

    // Compacto y ya arriba de todo no hay scroll posible: seguir subiendo lo agranda
    let wheelUp = 0;
    const handleWheel = (e) => {
      if (
        window.scrollY > 0 ||
        e.deltaY >= 0 ||
        inScrollable(e.target)
      ) {
        wheelUp = 0;
        return;
      }
      wheelUp -= e.deltaY;
      if (wheelUp > 30) {
        wheelUp = 0;
        setIsCompact(false);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("scrollend", handleScrollEnd);
    window.addEventListener("wheel", handleWheel, { passive: true });
    window.addEventListener(COMPACT_HEADER_EVENT, handleCompactRequest);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("scrollend", handleScrollEnd);
      window.removeEventListener("wheel", handleWheel);
      clearTimeout(settleTimer);
      settlingRef.current = false;
      window.removeEventListener(COMPACT_HEADER_EVENT, handleCompactRequest);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [forceCompact]);

  // Arriba de todo, el primer giro de la rueda sólo compacta el header: la página
  // no se mueve, así su comienzo queda entero y con margen. El siguiente ya baja.
  const releaseWheelRef = useRef(null);
  useEffect(() => {
    if (forceCompact || isCompact) return;

    const onWheel = (e) => {
      if (
        e.defaultPrevented ||
        !e.cancelable ||
        e.ctrlKey ||
        e.deltaY <= 0 ||
        Math.abs(e.deltaX) > e.deltaY ||
        window.scrollY > 0 ||
        !isDesktop() ||
        document.documentElement.scrollHeight <= window.innerHeight ||
        document.body.style.overflow === "hidden" ||
        inScrollable(e.target)
      )
        return;
      e.preventDefault();
      directionRef.current = "none";
      setIsCompact(true);

      // El trackpad sigue mandando impulso, cada vez más débil: se frena hasta que
      // pare. Si pasados 400 ms la fuerza no baja, es la persona que sigue girando.
      releaseWheelRef.current?.();
      const startedAt = e.timeStamp;
      let lastAt = e.timeStamp;
      let lastDelta = e.deltaY;
      const hold = (ev) => {
        if (
          ev.deltaY < 0 ||
          ev.timeStamp - lastAt > 120 ||
          (ev.timeStamp - startedAt > 400 &&
            ev.deltaY > 4 &&
            ev.deltaY >= lastDelta)
        ) {
          releaseWheelRef.current?.();
          return;
        }
        lastAt = ev.timeStamp;
        lastDelta = ev.deltaY;
        if (ev.cancelable) ev.preventDefault();
      };
      window.addEventListener("wheel", hold, { passive: false });
      const timer = setTimeout(() => releaseWheelRef.current?.(), 1200);
      releaseWheelRef.current = () => {
        clearTimeout(timer);
        window.removeEventListener("wheel", hold);
        releaseWheelRef.current = null;
      };
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, [forceCompact, isCompact]);
  useEffect(() => () => releaseWheelRef.current?.(), []);

  useEffect(() => {
    if (!mounted) return;
    localStorage.setItem("theme", darkMode ? "dark" : "light");
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [darkMode, mounted]);

  useEffect(() => {
    if (!mounted) return;

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const handleSystemThemeChange = (e) => {
      if (e.matches) {
        setDarkMode(true);
      }
    };

    mediaQuery.addEventListener("change", handleSystemThemeChange);
    return () =>
      mediaQuery.removeEventListener("change", handleSystemThemeChange);
  }, [mounted]);

  const handleSignOut = async () => {
    await signOut({ redirect: false });
    router.push("/");
  };

  useEffect(() => {
    setShowUserMenu(false);
    setMenuOpen(false);
  }, [pathname]);

  let dashboardRoute = "/dashboard-users";

  if (session?.user?.role === "admin") {
    dashboardRoute = "/dashboard";
  } else if (session?.user?.role === "translator") {
    dashboardRoute = "/dashboard/translators";
  } else if (session?.user?.role === "k2") {
    dashboardRoute = "/dashboard/k2";
  }

  const handleLocaleSwitch = (newLocale) => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const edition = params.get("edition");
      if (edition) {
        sessionStorage.setItem("preferredEditionNumber", edition);
      }
      const current = new URL(window.location.href);
      const destPath = `${pathname}${current.search || ""}`;
      router.replace(destPath, { locale: newLocale });
    }
  };

  // Header compacto (escritorio): el menú entero (secciones, buscador, ES,
  // modo oscuro, usuario, carrito) se apoya en la línea de base del "ila", como
  // en una revista. Se mide, no un número fijo: el logo está más abajo en la
  // portada (cerca del número del dossier) que en las demás páginas.
  // Para que no aparezca arriba y después baje: el último desplazamiento medido
  // (por página-tipo, ancho, idioma y sesión) se aplica antes de pintar; la
  // medición de verdad llega al terminar la transición del logo y, si cambió,
  // el menú se desliza (sin salto).
  const compactMenuRef = useRef(null);
  useIsoLayoutEffect(() => {
    const menu = compactMenuRef.current;
    if (!isCompact || !menu) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    let timer = 0;
    const key = `ila-menu-base-${isHome ? "home" : "page"}-${locale}-${session ? 1 : 0}-${window.innerWidth}`;
    const put = (delta) => {
      menu.style.transform = delta > 0 ? `translateY(${delta}px)` : "";
    };
    if (desktop.matches) {
      try {
        const saved = parseFloat(sessionStorage.getItem(key));
        if (Number.isFinite(saved)) put(saved);
      } catch {}
    }

    const align = () => {
      if (!desktop.matches) return put(0);
      // Se mide sin el desplazamiento actual (y se restituye sin animar)
      const before = menu.style.transform;
      menu.style.transition = "none";
      menu.style.transform = "";
      const header = menu.closest("header");
      const word = [...(header?.querySelectorAll("svg text") || [])].find(
        (el) => el.getBoundingClientRect().width > 0,
      );
      const link = menu.querySelector("nav .block");
      const restore = () => {
        menu.style.transform = before;
        void menu.offsetHeight; // aplicar sin transición antes de reactivarla
        menu.style.transition = "transform 200ms ease-out";
      };
      if (!header || !word || !link) return restore();
      // Base del "ila": la "y" del <text> llevada a la pantalla (incluye el
      // translate del logo)
      let logoBase;
      try {
        const y = word.y.baseVal[0].value;
        logoBase = new DOMPoint(0, y).matrixTransform(word.getScreenCTM()).y;
      } catch {
        return restore();
      }
      // Base del texto del menú: una marca de alto 0 alineada a la base
      const probe = document.createElement("span");
      probe.style.cssText =
        "display:inline-block;width:0;height:0;vertical-align:baseline";
      link.appendChild(probe);
      const menuBase = probe.getBoundingClientRect().top;
      probe.remove();
      // Tope: que nada (el buscador es lo más alto) se salga del rojo. Sin
      // los desplegables, ocultos (invisible) pero ubicados más abajo.
      const shown = (el) =>
        el.checkVisibility
          ? el.checkVisibility({ visibilityProperty: true })
          : getComputedStyle(el).visibility !== "hidden";
      const bottom = Math.max(
        ...[...menu.querySelectorAll("input, button, a")]
          .filter(shown)
          .map((el) => el.getBoundingClientRect().bottom),
      );
      const room = header.getBoundingClientRect().bottom - 4 - bottom;
      const delta = Math.max(
        0,
        Math.round(Math.min(logoBase - menuBase, room)),
      );
      restore();
      put(delta);
      try {
        sessionStorage.setItem(key, String(delta));
      } catch {}
    };

    // El logo se achica con una transición de 300 ms: medir al terminar
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(align, 350);
    };
    schedule();
    window.addEventListener("resize", schedule);
    document.fonts?.ready.then(schedule);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", schedule);
      menu.style.transform = "";
      menu.style.transition = "";
    };
  }, [isCompact, isHome, locale, session]);

  return (
    // 🔴 CAMBIO AQUÍ: Added 'fixed top-0 left-0 w-full z-50' and 'md:relative'
    <header
      className={`${styles.header} fixed top-0 left-0 w-full z-50 lg:sticky lg:top-0 shadow-md lg:shadow-none ${isCompact ? styles.compact : ""}`}
      /* con el menú mobile abierto, el header debe quedar por encima de la ShareBar del artículo (fixed z-50, fuera de este stacking context) */
      style={menuOpen ? { zIndex: 70 } : undefined}
    >
      {/* Mobile top */}
      {/* Geometría de la barra en px (no rem): el contenido (logo SVG, ES 10px, íconos 18px) es px, así la escala de fuente del sistema (accesibilidad Android) no desalinea contenedores vs. contenido */}
      <div className="w-full flex lg:hidden items-center bg-[#BD0E0D] text-white relative overflow-hidden h-[56px]">
        <LatinAmericaBackground variant="mobile" />

        {/* Contenedor relativo para que el tagline absoluto se base en este ancho */}
        <div className="relative z-10 w-full h-full flex items-center justify-between">
          {/* 1. LOGO (Izquierda) - Cambiado fondo a rojo */}
          <Link
            href="/"
            className="bg-[#BD0E0D] w-[64px] h-full flex items-center justify-center shadow-sm z-20 flex-shrink-0"
          >
            <IlaLogo50
              size="mobile"
              show50={true}
              isLink={false}
              animated={true}
              animationType="none"
              className="transform scale-75 -translate-y-1"
            />
          </Link>

          {/* 2. TAGLINE */}
          {/* px en el clamp (no rem): el tamaño del sistema (accesibilidad Android) no debe agrandar el tagline; left/right + overflow-hidden recortan antes de pisar logo y controles */}
          <div className="absolute inset-y-0 left-[64px] right-[48px] flex items-center justify-center pointer-events-none z-30 overflow-hidden">
            <span
              className="futura text-[clamp(17px,5.5vw,26px)] font-bold text-white whitespace-nowrap leading-none tracking-tight text-center pointer-events-auto"
              style={{ transform: "translateY(1px)" }}
            >
              {locale === "es" ? (
                <>
                  La revista de Am
                  <span
                    style={{ position: "relative", display: "inline-block" }}
                  >
                    e
                    <span
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        left: "0.24em",
                        top: "0.12em",
                        width: "0.17em",
                        height: "0.08em",
                        background: "#fff",
                        borderRadius: "0.03em",
                        transform: "rotate(-35deg)",
                        zIndex: 2,
                      }}
                    />
                  </span>
                  rica Latina
                </>
              ) : (
                "Das Lateinamerika-Magazin"
              )}
            </span>
          </div>

          {/* 3. CONTROLES (Derecha) */}
          <div className="bg-[#BD0E0D] h-full flex items-center justify-end gap-2 pr-[8px] z-20 flex-shrink-0">
          <div className="w-[40px] h-full flex flex-col items-center justify-center">
            <div className="text-[10px] font-black text-white mb-0.5 leading-none">
              <button
                onClick={(e) => {
                  e.preventDefault();
                  handleLocaleSwitch(locale === "es" ? "de" : "es");
                }}
              >
                {locale === "es" ? "DE" : "ES"}
              </button>
            </div>
            <button
              className="text-white flex items-center justify-center transition-transform duration-200"
              onClick={(e) => {
                e.preventDefault();
                toggleMenu();
              }}
              aria-label={menuOpen ? "Menü schließen" : "Menü öffnen"}
            >
              {menuOpen ? <FaTimes size={18} /> : <FaBars size={18} />}
            </button>
          </div>
        </div>
        </div>
      </div>
      {/* Mobile menu */}
      {/* 🔴 CAMBIO AQUÍ: Added z-[60] to ensure it sits above the fixed header if needed, though typically fixed elements stack based on DOM order or explicit z-index */}
      {menuOpen && (
        <div
          className="fixed left-0 right-0 bottom-0 z-[60] lg:hidden flex flex-col bg-[#BD0E0D] animate-in slide-in-from-top-1 duration-200"
          style={{ top: "56px" }}
        >
          {/* ── Navegación ── */}
          <nav className="overflow-y-auto">
            {navSections.map((section) => {
              const isOpen = activeMobileSection === section.labelKey;

              if (!section.items) {
                return (
                  <Link
                    key={section.labelKey}
                    href={section.href}
                    onClick={() => {
                      setMenuOpen(false);
                      setActiveMobileSection(null);
                    }}
                    className="flex items-center px-6 py-3 text-white font-bold text-base tracking-wide border-b border-white/10 hover:bg-white/8 active:bg-white/15 transition-colors"
                  >
                    {tNav(section.labelKey)}
                  </Link>
                );
              }

              return (
                <div key={section.labelKey}>
                  <button
                    onClick={() =>
                      setActiveMobileSection(isOpen ? null : section.labelKey)
                    }
                    className="w-full flex items-center justify-between px-6 py-3 text-white font-bold text-base tracking-wide border-b border-white/10 hover:bg-white/8 active:bg-white/15 transition-colors"
                  >
                    <span>{tNav(section.labelKey)}</span>
                    <span
                      className={`text-white/50 text-xs transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                    >
                      ▾
                    </span>
                  </button>

                  {isOpen && (
                    <div className="bg-black/15 border-b border-white/10">
                      {section.items.map((item) => {
                        if (item.items) {
                          return (
                            <React.Fragment key={item.labelKey}>
                              <div className="flex items-center px-8 py-1.5 text-white/40 text-[10px] font-black uppercase tracking-widest border-b border-white/5">
                                {tNav(item.labelKey)}
                              </div>
                              {item.items.map((sub) => (
                                <Link
                                  key={sub.href}
                                  href={sub.href}
                                  onClick={() => {
                                    setMenuOpen(false);
                                    setActiveMobileSection(null);
                                  }}
                                  className="flex items-center gap-2 pl-10 pr-6 py-2.5 text-white/70 text-sm border-b border-white/5 hover:text-white hover:bg-white/5 transition-colors"
                                >
                                  <span className="w-1 h-1 rounded-full bg-white/40 flex-shrink-0" />
                                  {tNav(sub.labelKey)}
                                </Link>
                              ))}
                            </React.Fragment>
                          );
                        }
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => {
                              setMenuOpen(false);
                              setActiveMobileSection(null);
                            }}
                            className="flex items-center gap-2 pl-8 pr-6 py-3 text-white/80 text-sm border-b border-white/5 hover:text-white hover:bg-white/5 transition-colors"
                          >
                            <span className="w-1 h-1 rounded-full bg-white/40 flex-shrink-0" />
                            {tNav(item.labelKey)}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* ── Buscador ── */}
          <div className="flex-shrink-0 px-5 py-4 border-t border-white/15">
            <SearchBar
              onSearch={() => {
                setMenuOpen(false);
                setActiveMobileSection(null);
              }}
            />
          </div>

          {/* ── Cuenta y ajustes (bajo el buscador, en el espacio libre del menú) ── */}
          <div className="flex-shrink-0 border-t border-white/15 px-5 py-4 flex items-center justify-between">
            {/* Social */}
            <div className="flex gap-3">
              <a
                href="https://www.facebook.com/ila.web"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-white hover:bg-white/25 transition-colors"
                aria-label="Facebook"
              >
                <FaFacebook size={17} />
              </a>
              <a
                href="https://www.instagram.com/ila_bonn/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-white hover:bg-white/25 transition-colors"
                aria-label="Instagram"
              >
                <FaInstagram size={17} />
              </a>
            </div>

            {/* Controles */}
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  handleLocaleSwitch(locale === "es" ? "de" : "es")
                }
                className="text-white font-black futura text-sm px-3 py-2 rounded-full bg-white/15 hover:bg-white/25 transition-colors"
              >
                {locale === "es" ? "DE" : "ES"}
              </button>
              <button
                onClick={() => setDarkMode(!darkMode)}
                className="w-10 h-10 flex items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors"
              >
                {isDark ? (
                  <FaSun size={16} className="text-yellow-300" />
                ) : (
                  <FaMoon size={15} />
                )}
              </button>
              {session ? (
                <>
                  <Link
                    href={dashboardRoute}
                    onClick={() => setMenuOpen(false)}
                  >
                    <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-white hover:bg-white/25 transition-colors">
                      <FaTachometerAlt size={15} />
                    </div>
                  </Link>
                  <button
                    onClick={() => {
                      handleSignOut();
                      setMenuOpen(false);
                    }}
                    className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-white hover:bg-white/25 transition-colors"
                  >
                    <FaSignOutAlt size={15} />
                  </button>
                </>
              ) : (
                <button
                  onClick={() => {
                    setLoginOpen(true);
                    setMenuOpen(false);
                  }}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white text-[#BD0E0D] font-bold text-sm hover:bg-white/90 transition-colors"
                >
                  <FaUser size={13} />
                  {locale === "es" ? "Iniciar sesión" : "Anmelden"}
                </button>
              )}
            </div>
          </div>

          {/* Spacer */}
          <div className="flex-1" />
        </div>
      )}

      {/* Desktop compact */}

      {/* --- CUERPO DEL HEADER EN ROJO (Fuerza Total) --- */}
      <div
        className={`hidden lg:block w-full bg-[#BD0E0D] text-white transition-all duration-300 relative ${isCompact ? "py-0" : "pt-1 pb-2"}`}
      >
        {/* 🌎 Fondo tipográfico — siempre montado para evitar el flash del estado interno */}
        <div
          className={`transition-opacity duration-300 ${isCompact ? "opacity-0" : "opacity-100"}`}
        >
          <LatinAmericaBackground />
        </div>

        <div
          className={`mx-auto px-6 relative z-10 ${isCompact ? "w-full py-1" : "max-w-[1400px]"}`}
        >
          {/* Layout Flex con alineación centrada */}
          <div
            className={`flex items-center justify-center ${isCompact ? "gap-4" : "gap-8"}`}
          >
            {/* LOGO */}
            {/* LOGO */}
            <div className="relative">
              <IlaLogo50
                size={isCompact ? "mini" : "default"}
                // compacto: "ila" limpio, sin el 50 ni el mapita sobre la i
                show50={!isCompact}
                showMap={!isCompact}
                isLink={true}
                animated={true}
                animationType={isCompact ? "hover-scale" : "none"}
                variant="white-solid"
                // compacto: en la portada, un poco más abajo, cerca del número del
                // dossier que cuelga debajo (sigue dentro de los 71 px del header);
                // en las demás páginas no hay número: centrado en la barra
                className={
                  isCompact
                    ? isHome
                      ? "translate-y-1.5 -my-3"
                      : "-translate-y-1 -my-3"
                    : ""
                }
              />
            </div>

            {/* TAGLINE - Alineación Precisa */}
            {!isCompact && (
              <div className="hidden lg:block">
                <h1
                  className="futura text-[2.2rem] xl:text-[3rem] font-bold text-white leading-none tracking-normal"
                  style={{
                    marginLeft: "-15px", // Espacio negativo suave para acercar, pero no tanto
                    transform: "translateY(15px)", // Baja el texto 10px para alinear visualmente con la base de "ila"
                  }}
                >
                  {locale === "es" ? (
                    <>
                      La revista de Am
                      <span
                        style={{
                          position: "relative",
                          display: "inline-block",
                        }}
                      >
                        e
                        <span
                          aria-hidden="true"
                          style={{
                            position: "absolute",
                            left: "0.24em",
                            // 🔧 CAMBIO: Antes estaba en 0.32em.
                            // Al bajar el número (ej. 0.18em), el acento sube.
                            top: "0.18em",
                            width: "0.17em",
                            height: "0.08em",
                            background: "#fff",
                            borderRadius: "0.03em",
                            transform: "rotate(-35deg)",
                            zIndex: 2,
                          }}
                        />
                      </span>
                      rica Latina
                    </>
                  ) : (
                    t("tagline")
                  )}
                </h1>
              </div>
            )}

            {/* MENÚ EN MODO COMPACTO */}
            {isCompact && (
              <div ref={compactMenuRef} className="flex items-center gap-4">
                <DesktopNavMenu invert={true} locale={locale} onLocaleSwitch={handleLocaleSwitch} />

                {/* Controles compactos sobre el rojo */}
                <div className="border-l border-white/20 pl-4 flex items-center gap-3">
                  <button
                    onClick={() => setDarkMode(!darkMode)}
                    title={isDark ? t("switch_light") : t("switch_dark")}
                    className="flex items-center justify-center text-white/70 hover:text-white transition-colors"
                  >
                    {isDark ? <FaSun size={12} className="text-yellow-300" /> : <FaMoon size={11} />}
                  </button>

                  {session ? (
                    <div
                      className="relative flex items-center"
                      onMouseEnter={() => setShowUserMenu(true)}
                      onMouseLeave={() => setShowUserMenu(false)}
                    >
                      <div className="text-[10px] text-white/80 font-bold futura flex items-center cursor-pointer hover:text-white transition-colors gap-1.5">
                        <span className="capitalize">{locale === "es" ? "hola" : "hallo"}</span>
                        <span className="font-medium italic">{session.user?.name || "User"}</span>
                        <svg
                          className={`w-2 h-2 transition-transform duration-200 ${showUserMenu ? "rotate-180" : ""}`}
                          fill="none" viewBox="0 0 24 24" stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                      {showUserMenu && (
                        <div className="absolute top-full right-0 w-40 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-xl z-[100] py-1 animate-in fade-in slide-in-from-top-1 duration-150">
                          <Link
                            href={dashboardRoute}
                            className="flex items-center gap-3 px-4 py-2 text-[10px] font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-[#BD0E0D] transition-colors"
                          >
                            <FaTachometerAlt size={12} />
                            {t("dashboard_access")}
                          </Link>
                          <button
                            onClick={handleSignOut}
                            className="w-full flex items-center gap-3 px-4 py-2 text-[10px] font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors border-t border-gray-50 dark:border-gray-700"
                          >
                            <FaSignOutAlt size={12} />
                            {t("logout")}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      onClick={() => setLoginOpen(true)}
                      className="text-[10px] font-bold futura text-white/70 hover:text-white transition-colors flex items-center gap-1.5"
                    >
                      <FaSignInAlt size={11} />
                      {t("login")}
                    </button>
                  )}
                  <CartButton locale={locale} variant="light" size={13} />
                </div>
              </div>
            )}
          </div>

          {/* SECCIÓN DEL MENÚ (Isla Blanca) */}
          {!isCompact && (
            <div className="-mt-5 flex justify-center">
              <div className="bg-white dark:bg-gray-900 px-4 xl:px-8 py-0 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.3)] border border-white/20 flex items-center h-8 overflow-visible">
                <DesktopNavMenu locale={locale} onLocaleSwitch={handleLocaleSwitch} />

                {/* Controles: dark mode + usuario */}
                <div className="border-l border-gray-200 dark:border-gray-700 ml-4 pl-4 h-5 flex items-center gap-3">
                  {/* Dark mode */}
                  <button
                    onClick={() => setDarkMode(!darkMode)}
                    title={isDark ? t("switch_light") : t("switch_dark")}
                    className="flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-[#BD0E0D] dark:hover:text-red-400 transition-colors"
                  >
                    {isDark ? <FaSun size={12} className="text-yellow-500" /> : <FaMoon size={11} />}
                  </button>

                  {/* Usuario */}
                  {session ? (
                    <div
                      className="relative h-full flex items-center"
                      onMouseEnter={() => setShowUserMenu(true)}
                      onMouseLeave={() => setShowUserMenu(false)}
                    >
                      <div className="text-[10px] text-gray-700 dark:text-gray-200 font-bold flex items-center cursor-pointer hover:text-[#BD0E0D] transition-colors gap-1.5">
                        <span className="futura tracking-tight">
                          <span className="capitalize">{locale === "es" ? "hola" : "hallo"}</span>
                          <span className="ml-1 font-medium italic">{session.user?.name || "User"}</span>
                        </span>
                        <svg
                          className={`w-2 h-2 transition-transform duration-200 ${showUserMenu ? "rotate-180" : ""}`}
                          fill="none" viewBox="0 0 24 24" stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                      {showUserMenu && (
                        <div className="absolute top-full right-0 w-40 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-xl z-[100] py-1 animate-in fade-in slide-in-from-top-1 duration-150">
                          <Link
                            href={dashboardRoute}
                            className="flex items-center gap-3 px-4 py-2 text-[10px] font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-[#BD0E0D] transition-colors"
                          >
                            <FaTachometerAlt size={12} />
                            {t("dashboard_access")}
                          </Link>
                          <button
                            onClick={handleSignOut}
                            className="w-full flex items-center gap-3 px-4 py-2 text-[10px] font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors border-t border-gray-50 dark:border-gray-700"
                          >
                            <FaSignOutAlt size={12} />
                            {t("logout")}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      onClick={() => setLoginOpen(true)}
                      className="text-[10px] font-bold futura text-gray-500 dark:text-gray-400 hover:text-[#BD0E0D] dark:hover:text-red-400 transition-colors flex items-center gap-1.5"
                    >
                      <FaSignInAlt size={11} />
                      {t("login")}
                    </button>
                  )}
                  {/* Carrito */}
                  <CartButton locale={locale} variant="dark" size={13} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
    </header>
  );
}
