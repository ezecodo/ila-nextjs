"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { openCookieSettings } from "../components/CookieConsent/cookieChoice";

const LINKS = [
  ["legalNotice", "/about/legal"],
  ["privacy", "/about/privacy"],
  ["terms", "/about/agb"],
];

/** Lo legal del footer, que en "Mein ila" no se muestra (ver LayoutShell). */
export default function LegalLinks() {
  const locale = useLocale();
  const t = useTranslations("navMenu");
  const tCookie = useTranslations("cookie");
  const cls =
    "inline-flex min-h-11 items-center hover:text-gray-900 hover:underline dark:hover:text-gray-100";

  return (
    <ul className="mx-auto mt-4 flex max-w-lg flex-wrap gap-x-5 text-[13px] text-gray-600 dark:text-gray-400">
      {LINKS.map(([key, href]) => (
        <li key={key}>
          <Link href={`/${locale}${href}`} className={cls}>
            {t(key)}
          </Link>
        </li>
      ))}
      <li>
        <button type="button" onClick={openCookieSettings} className={cls}>
          {tCookie("settings")}
        </button>
      </li>
    </ul>
  );
}
