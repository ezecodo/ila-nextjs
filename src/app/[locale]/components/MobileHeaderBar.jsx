"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LuMenu, LuSearch, LuShoppingCart, LuX } from "react-icons/lu";
import { LOGO_ILA } from "./IlaLogo/ilaLogoPaths";
import { useCart } from "./Cart/CartContext";

// Todo en px (no rem): la escala de fuente del sistema (accesibilidad Android)
// no debe desalinear la barra, que mide 56 px fijos.
const BUTTON =
  "relative flex h-[56px] w-[44px] shrink-0 items-center justify-center text-white active:bg-black/15 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white";

/**
 * Barra del header en el móvil: menú, logo solo al centro, buscar. El carrito
 * aparece cuando tiene algo. El lema no va acá: está en FolioLine, debajo.
 */
export default function MobileHeaderBar({ locale, menuOpen, setMenuOpen }) {
  const t = useTranslations("header");
  const tSearch = useTranslations("search");
  const router = useRouter();
  const pathname = usePathname();
  const { totalCount, hydrated } = useCart();
  const count = hydrated ? totalCount : 0;

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef(null);

  useEffect(() => setSearchOpen(false), [pathname]);

  const openSearch = () => {
    setMenuOpen(false);
    setSearchOpen(true);
  };

  const submit = (e) => {
    e.preventDefault();
    const text = query.trim();
    if (!text) return inputRef.current?.focus();
    setSearchOpen(false);
    router.push(`/${locale}/search?query=${encodeURIComponent(text)}`);
  };

  return (
    <div className="relative w-full bg-[#BD0E0D] text-white lg:hidden">
      <div className="relative flex h-[56px] items-center justify-between px-[6px]">
        <button
          type="button"
          onClick={() => {
            setSearchOpen(false);
            setMenuOpen(!menuOpen);
          }}
          aria-label={menuOpen ? t("closeMenu") : t("openMenu")}
          aria-expanded={menuOpen}
          className={BUTTON}
        >
          {menuOpen ? <LuX size={22} /> : <LuMenu size={22} />}
        </button>

        <Link
          href={`/${locale}`}
          aria-label={`ila – ${t("tagline")}`}
          className="absolute left-1/2 top-0 flex h-full -translate-x-1/2 items-center px-[12px]"
        >
          {/* "ila" en trazos (igual en todos los equipos), con el punto de la i:
              sin el mapita ni el 50, como el header compacto de escritorio */}
          <svg
            viewBox="9.8 24.2 61.1 44.7"
            aria-hidden="true"
            className="h-[36px] w-[49px]"
            fill="currentColor"
          >
            <path d={LOGO_ILA} />
            <circle cx="14.05" cy="28.6" r="4.4" />
          </svg>
        </Link>

        <div className="flex">
          {count > 0 && (
            <Link
              data-cart-target
              href={`/${locale}/order/single-dossier-order?focus=cart`}
              aria-label={`${t("cart")} (${count})`}
              className={BUTTON}
            >
              <LuShoppingCart size={20} />
              <span className="absolute right-[3px] top-[9px] flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-white px-[4px] text-[10px] font-bold leading-none text-[#BD0E0D]">
                {count > 9 ? "9+" : count}
              </span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => (searchOpen ? setSearchOpen(false) : openSearch())}
            aria-label={searchOpen ? t("closeSearch") : tSearch("ariaLabel")}
            aria-expanded={searchOpen}
            className={BUTTON}
          >
            {searchOpen ? <LuX size={22} /> : <LuSearch size={20} />}
          </button>
        </div>
      </div>

      {searchOpen && (
        <form
          role="search"
          onSubmit={submit}
          onKeyDown={(e) => e.key === "Escape" && setSearchOpen(false)}
          className="absolute inset-x-0 top-full flex bg-[#BD0E0D] px-[12px] pb-[12px] shadow-md"
        >
          {/* 16 px: con menos, iOS agranda la página al enfocar */}
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            autoFocus
            autoCapitalize="none"
            autoCorrect="off"
            aria-label={tSearch("ariaLabel")}
            placeholder={tSearch("placeholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-[44px] min-w-0 flex-1 appearance-none rounded-none bg-white px-[12px] text-[16px] text-gray-900 outline-none placeholder:text-gray-500 [&::-webkit-search-cancel-button]:hidden"
          />
          <button
            type="submit"
            className="h-[44px] shrink-0 bg-gray-900 px-[16px] text-[14px] font-bold text-white active:bg-black"
          >
            {tSearch("button")}
          </button>
        </form>
      )}
    </div>
  );
}
