"use client";

// Banner que sólo trae cifras del sitio (logo + rótulo + bloque "stats"), dibujado
// como tira a todo el ancho de la portada. No usa el color del banner a propósito:
// al lado de un banner de campaña, dos fondos rojos compiten y ninguno destaca.
import Link from "next/link";
import { STAT_REGISTRY, STAT_HREF, normalizeBlocks } from "./blocks";

// ¿El banner no dice nada más que las cifras? (sin título, texto ni botón)
export function isArchiveBanner(banner) {
  const { items } = normalizeBlocks(banner.blocks);
  return (
    items.some((b) => b.type === "stats") &&
    items.every(
      (b) =>
        b.type === "stats" ||
        b.type === "logo" ||
        (b.type === "text" &&
          !b.titleDe && !b.titleEs && !b.bodyDe && !b.bodyEs),
    )
  );
}

export default function ArchiveStrip({ banner, stats, locale }) {
  const isEs = locale === "es";
  const { items } = normalizeBlocks(banner.blocks);
  const text = items.find((b) => b.type === "text");
  const label = (isEs && text?.kickerEs) || text?.kickerDe;
  const keys = items
    .filter((b) => b.type === "stats")
    .flatMap((b) => b.keys || [])
    .filter((key) => STAT_REGISTRY[key]);
  const format = new Intl.NumberFormat(isEs ? "es-ES" : "de-DE", {
    useGrouping: "always",
  });

  // Móvil: una cifra manda (los años, si están) y las demás la acompañan
  const heroKey = keys.includes("yearsActive") ? "yearsActive" : keys[0];
  const restKeys = keys.filter((k) => k !== heroKey);
  const value = (key) =>
    stats?.[key] == null ? "…" : format.format(stats[key]);
  const linkOrSpan = (key, className, children) => {
    const href = STAT_HREF[key]?.(locale);
    return href ? (
      <Link href={href} className={`group ${className}`}>
        {children}
      </Link>
    ) : (
      <div className={className}>{children}</div>
    );
  };

  return (
    <>
    {/* Móvil: bloque rojo de marca, con la cifra más fuerte como
        titular ("50 Jahre Geschichte") y las demás en 2 columnas. Antes eran
        cinco números rojos iguales sobre blanco: ninguno mandaba.
        Banner, cifras y DIGIabo van igual en el teléfono: de borde a borde
        (-mx-2), texto a 24px (px-6) y 16px entre uno y otro. */}
    <div className="-mx-2 bg-[#BD0E0D] px-6 pb-6 pt-6 text-white sm:mx-0 lg:hidden">
      <p className="flex items-baseline gap-2">
        <span className="font-futura text-2xl font-bold leading-none">ila</span>
        {label && (
          <span className="text-[13px] font-bold uppercase tracking-[0.12em] text-white/85">
            {label}
          </span>
        )}
      </p>
      {heroKey &&
        linkOrSpan(
          heroKey,
          "mt-3 flex items-end gap-3 active:opacity-80",
          <>
            <span className="font-futura text-[96px] font-extrabold leading-[0.8] tabular-nums">
              {value(heroKey)}
            </span>
            <span className="pb-1 text-[20px] font-bold leading-tight">
              {STAT_REGISTRY[heroKey][isEs ? "es" : "de"]}
              {STAT_HREF[heroKey]?.(locale) && (
                <span aria-hidden="true" className="ml-1.5 inline-block">
                  →
                </span>
              )}
            </span>
          </>,
        )}
      {restKeys.length > 0 && (
        <ul className="mt-5 grid grid-cols-2 border-t border-white/30">
          {restKeys.map((key, i) => (
            <li
              key={key}
              className={`border-b border-white/30 ${i % 2 === 0 ? "border-r pr-3" : "pl-4"} ${
                i === restKeys.length - 1 && i % 2 === 0
                  ? "col-span-2 border-r-0"
                  : ""
              }`}
            >
              {linkOrSpan(
                key,
                "block py-3.5 active:opacity-80",
                <>
                  <span className="block font-futura text-[34px] font-bold leading-none tabular-nums">
                    {value(key)}
                  </span>
                  <span className="mt-1.5 block text-[14px] font-semibold text-white/90">
                    {STAT_REGISTRY[key][isEs ? "es" : "de"]}
                    {STAT_HREF[key]?.(locale) && (
                      <span
                        aria-hidden="true"
                        className="ml-1.5 inline-block transition-transform group-hover:translate-x-1"
                      >
                        →
                      </span>
                    )}
                  </span>
                </>,
              )}
            </li>
          ))}
        </ul>
      )}
    </div>

    <div className="hidden border-y-2 border-[#BD0E0D] lg:flex lg:flex-row">
      <p className="flex items-baseline gap-2.5 self-start bg-[#BD0E0D] px-4 py-2 text-white lg:flex-col lg:justify-center lg:gap-1 lg:self-stretch lg:px-8 lg:py-6">
        <span className="font-futura text-3xl font-bold leading-none lg:text-5xl">
          ila
        </span>
        {label && (
          <span className="text-sm font-bold uppercase tracking-[0.12em]">
            {label}
          </span>
        )}
      </p>
      <ul className="grid flex-1 grid-cols-2 gap-x-4 gap-y-6 px-1 py-6 sm:grid-cols-3 lg:flex lg:items-center lg:justify-around lg:gap-x-6 lg:px-6">
        {keys.map((key) => {
          const href = STAT_HREF[key]?.(locale);
          const content = (
            <>
              <span className="block font-futura text-[40px] font-bold leading-none text-[#BD0E0D] dark:text-white xl:text-[56px]">
                {stats?.[key] == null ? "…" : format.format(stats[key])}
              </span>
              <span className="mt-2 block text-[13px] font-semibold text-gray-700 dark:text-gray-300 xl:text-sm">
                {STAT_REGISTRY[key][isEs ? "es" : "de"]}
                {href && (
                  <span
                    aria-hidden="true"
                    className="ml-1.5 inline-block text-[#BD0E0D] transition-transform group-hover:translate-x-1 dark:text-gray-400"
                  >
                    →
                  </span>
                )}
              </span>
            </>
          );
          return (
            <li key={key}>
              {href ? (
                <Link href={href} className="group block hover:underline">
                  {content}
                </Link>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ul>
    </div>
    </>
  );
}
