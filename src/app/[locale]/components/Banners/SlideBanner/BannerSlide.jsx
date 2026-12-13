"use client";

// Presentacional puro: recibe un banner (fila de la tabla Banner, type "custom") + las
// stats del sitio ya resueltas, y dibuja sus bloques. Sin fetch propio — así el mismo
// componente sirve para el slide público (SlideBanner.jsx) y la vista previa del dashboard,
// sin duplicar el render en dos lugares (ver gotcha de las 4 copias de
// wrapInlineImagesWithCaption en CLAUDE.md — acá lo evitamos desde el arranque).
//
// Tamaño SIEMPRE fijo (BANNER_HEIGHT + overflow-hidden): con banners armados a mano desde
// el dashboard, el contenido puede no entrar — se recorta en vez de romper el layout del
// sidebar o desincronizar la altura de los slides del carrusel.
//
// Layout: flujo automático (flex-wrap), no posiciones ni tamaños manuales — los bloques se
// acomodan solos uno al lado del otro (como texto) y bajan de línea cuando no entran, así
// nunca se pisan entre sí. Lo único configurable es el orden (ver /dashboard/banners) y la
// alineación general (`banner.blocks.align`).
import Link from "next/link";
import { FaRegCalendarAlt } from "react-icons/fa";
import { DigiAboMark } from "../../../order/digital-abo/Wordmark";
import IlaLogo50 from "../../IlaLogo/ilaLogo50";
import { STAT_REGISTRY, STAT_HREF, DIGIABO_DEFAULT_PITCH, normalizeBlocks } from "./blocks";

export const BANNER_HEIGHT = 356;

// Sólo para cifras: Futura Cyrillic no trae ä ö ü ß, acentos, ñ, ¿ ni ¡. Los textos que
// escribe el equipo van en Oswald (clase font-oswald).
const futura = { fontFamily: "Futura Cyrillic, Arial, sans-serif" };

const JUSTIFY = { left: "flex-start", center: "center", right: "flex-end" };
const ALIGN_CONTENT = { top: "flex-start", center: "center", bottom: "flex-end" };

function bg(banner) {
  const from = banner.bgGradientFrom || "#BD0E0D";
  const to = banner.bgGradientTo || from;
  return from === to
    ? { backgroundColor: from }
    : { background: `linear-gradient(to bottom right, ${from}, ${to})` };
}

function pick(obj, deKey, esKey, locale) {
  return (locale === "es" && obj[esKey]) || obj[deKey] || "";
}

// Cada bloque respeta block.size ("sm"|"md"|"lg", default "md") de forma independiente del
// layout (que sigue siendo flujo automático) — solo cambia qué tan grande se ve.
function sizeClass(size, scale) {
  return scale[size] || scale.md;
}

const STAT_VALUE_SIZE = {
  sm: "text-lg md:text-xl",
  md: "text-2xl md:text-3xl",
  lg: "text-3xl md:text-4xl",
};
const STAT_LABEL_SIZE = {
  sm: "text-[9px] md:text-[10px]",
  md: "text-[10px] md:text-[11px]",
  lg: "text-[11px] md:text-xs",
};

function StatsBlock({ block, stats, locale }) {
  const keys = (block.keys || []).filter((k) => STAT_REGISTRY[k]);
  if (keys.length === 0) return null;
  return (
    <div className="flex flex-wrap justify-center gap-x-6 gap-y-3">
      {keys.map((key) => {
        const href = STAT_HREF[key]?.(locale);
        const content = (
          <>
            <span
              className={`${sizeClass(block.size, STAT_VALUE_SIZE)} font-extrabold leading-none`}
              style={futura}
            >
              {stats?.[key] ?? "…"}
            </span>
            <span
              className={`mt-1 ${sizeClass(block.size, STAT_LABEL_SIZE)} font-semibold uppercase tracking-wide text-white/80 text-center ${href ? "group-hover:underline" : ""}`}
            >
              {STAT_REGISTRY[key][locale === "es" ? "es" : "de"]}
            </span>
          </>
        );
        if (href) {
          return (
            <Link
              key={key}
              href={href}
              className="group flex flex-col items-center transition-opacity hover:opacity-80"
            >
              {content}
            </Link>
          );
        }
        return (
          <div key={key} className="flex flex-col items-center">
            {content}
          </div>
        );
      })}
    </div>
  );
}

// Un poco más grande que STAT_LABEL_SIZE (mismo espíritu tipográfico: bold,
// mayúsculas, tracking-wide) — pedido explícito: que el kicker "plain" se
// vea como el texto que describe los números de stats, pero más grande.
// Kicker "Destacado": misma línea arriba del título, pero con peso de titular.
const KICKER_STRONG_SIZE = {
  sm: "text-base md:text-lg",
  md: "text-lg md:text-xl",
  lg: "text-xl md:text-2xl",
  xl: "text-2xl md:text-3xl",
};
const KICKER_SIZE = {
  sm: "text-[11px] md:text-xs",
  md: "text-xs md:text-sm",
  lg: "text-sm md:text-base",
  xl: "text-base md:text-lg",
};

const TEXT_TITLE_SIZE = {
  sm: "text-base md:text-lg",
  md: "text-lg md:text-xl",
  lg: "text-2xl md:text-3xl",
  xl: "text-3xl md:text-4xl",
};
const TEXT_BODY_SIZE = {
  sm: "text-[11px] md:text-xs",
  md: "text-xs md:text-sm",
  lg: "text-sm md:text-base",
  xl: "text-base md:text-lg",
};

const HERO_TITLE_SIZE = "text-[34px] sm:text-[42px] xl:text-[56px]";
const HERO_BODY_SIZE = "text-base xl:text-lg";

// Cuánto texto se ve antes de recortar con "…" (ver DEFAULT_BODY_LINES/BODY_LINES_OPTIONS
// en blocks.js) — clases literales para que Tailwind las detecte (no armar el nombre a mano).
const LINE_CLAMP = {
  2: "line-clamp-2",
  3: "line-clamp-3",
  5: "line-clamp-5",
  0: "",
};

// Cuerpo del bloque de texto. Los saltos de línea se respetan (whitespace-pre-line).
// Un párrafo cuyas líneas empiezan todas con "1. ", "2. "… se dibuja como lista con el
// número en un círculo dorado (lista de deseos de Navidad 2026-12) — los banners sin
// listas numeradas se ven exactamente como antes.
const NUMBERED = /^\s*(\d+)[.)]\s+(.*)$/;
const GOLD = "#f5c542";

function TextBody({ body, className, clamp }) {
  const paras = body.split(/\n\s*\n/).filter((p) => p.trim());
  const isList = (p) => p.trim().split("\n").every((l) => NUMBERED.test(l));
  if (!paras.some(isList)) {
    return <p className={`${className} whitespace-pre-line ${clamp}`}>{body}</p>;
  }
  return (
    <div className={`${className} flex flex-col gap-3`}>
      {paras.map((p, i) =>
        isList(p) ? (
          <ol key={i} className="flex flex-col gap-1.5">
            {p.trim().split("\n").map((l, j) => {
              const [, n, text] = l.match(NUMBERED);
              return (
                <li key={j} className="flex items-start gap-2.5 text-left font-semibold text-white">
                  <span
                    className="mt-[1px] inline-flex h-[1.5em] w-[1.5em] shrink-0 items-center justify-center rounded-full text-[0.85em] font-extrabold shadow-[0_0_10px_rgba(245,197,66,0.55)]"
                    style={{ ...futura, background: GOLD, color: "#5c0606" }}
                  >
                    {n}
                  </span>
                  <span>{text}</span>
                </li>
              );
            })}
          </ol>
        ) : (
          <p key={i} className="whitespace-pre-line italic text-white/85">
            {p.trim()}
          </p>
        ),
      )}
    </div>
  );
}

function TextBlock({ block, locale, wide, hero }) {
  const kicker = pick(block, "kickerDe", "kickerEs", locale);
  const title = pick(block, "titleDe", "titleEs", locale);
  const body = pick(block, "bodyDe", "bodyEs", locale);
  if (!kicker && !title && !body) return null;
  const bodyClamp = LINE_CLAMP[block.bodyLines] ?? LINE_CLAMP[3];
  // Cada campo puede tener su tamaño; si no, hereda el del bloque.
  const kickerSize = block.kickerSize || block.size;
  const titleSize = block.titleSize || block.size;
  const bodySize = block.bodySize || block.size;
  return (
    <div className={`flex flex-col gap-1 ${hero ? "max-w-[680px] !gap-4 lg:!gap-5" : wide ? "max-w-[640px]" : "max-w-[320px]"}`}>
      {kicker && (block.kickerStyle === "strong" ? (
        <p
          className={`${sizeClass(kickerSize, KICKER_STRONG_SIZE)} font-oswald font-semibold uppercase tracking-wide text-white leading-tight`}
        >
          {kicker}
        </p>
      ) : block.kickerStyle === "chip" ? (
        // Mismo espíritu que el chip de QuietSectionHeader (VERANSTALTUNGEN/
        // AKTUELLES) pero blanco translúcido en vez de rojo sólido — un chip
        // rojo se perdería en un banner que ya es rojo (ver blocks.js).
        <span
          className="self-start inline-block bg-white/15 border border-white/25 text-white text-[11px] font-bold uppercase tracking-[0.12em] px-3 py-1.5"
        >
          {kicker}
        </span>
      ) : (
        // Misma familia tipográfica y peso que STAT_LABEL_SIZE (sans del
        // cuerpo, no Futura — acá no es un elemento de marca como el logo o
        // el título, es un rótulo descriptivo) — solo un poco más grande.
        <p
          className={`-mt-6 ${sizeClass(kickerSize, KICKER_SIZE)} font-semibold uppercase tracking-wide text-white/80`}
        >
          {kicker}
        </p>
      ))}
      {title && (
        <h3
          className={`${hero ? `${HERO_TITLE_SIZE} text-balance` : `${sizeClass(titleSize, TEXT_TITLE_SIZE)} line-clamp-2`} font-oswald font-semibold leading-[1.12]`}
        >
          {title}
        </h3>
      )}
      {body && <TextBody body={body} className={`${hero ? HERO_BODY_SIZE : sizeClass(bodySize, TEXT_BODY_SIZE)} leading-snug text-white/90`} clamp={bodyClamp} />}
    </div>
  );
}

const CTA_SIZE = {
  sm: "px-3 py-1.5 text-[11px]",
  md: "px-4 py-2 text-xs md:text-sm",
  lg: "px-5 py-2.5 text-sm md:text-base",
};

function CtaBlock({ block, locale, accent }) {
  const label = pick(block, "labelDe", "labelEs", locale);
  if (!label || !block.url) return null;
  if (block.style === "solid") {
    return (
      <Link
        href={block.url}
        className={`inline-flex items-center gap-2 rounded-none border-2 border-white bg-white font-extrabold uppercase tracking-wide shadow-[0_4px_18px_rgba(0,0,0,0.3)] transition-transform hover:scale-105 ${sizeClass(block.size, CTA_SIZE)}`}
        style={{ color: accent }}
      >
        {label} <span aria-hidden="true">→</span>
      </Link>
    );
  }
  return (
    <Link
      href={block.url}
      className={`inline-flex items-center gap-2 rounded-none border-2 border-white bg-transparent font-bold text-white transition-all hover:bg-white ${sizeClass(block.size, CTA_SIZE)}`}
      onMouseEnter={(e) => (e.currentTarget.style.color = accent)}
      onMouseLeave={(e) => (e.currentTarget.style.color = "#fff")}
    >
      {label}
    </Link>
  );
}

function EventDateBlock({ block, locale, accent }) {
  if (!block.date) return null;
  const label = new Date(block.date).toLocaleDateString(
    locale === "es" ? "es-ES" : "de-DE",
    { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" },
  );
  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-none bg-white font-bold shadow-sm ${sizeClass(block.size, CTA_SIZE)}`}
      style={{ color: accent }}
    >
      <FaRegCalendarAlt className="text-xs" /> {label}
    </div>
  );
}

const DIGIABO_MARK_SIZE = { sm: "default", md: "default", lg: "lg" };

function DigiAboBlock({ block, locale }) {
  const pitch =
    pick(block, "pitchDe", "pitchEs", locale) ||
    DIGIABO_DEFAULT_PITCH[locale === "es" ? "es" : "de"];
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg bg-white/10 px-4 py-3 max-w-[280px]">
      <DigiAboMark size={DIGIABO_MARK_SIZE[block.size] || "default"} glow={false} />
      <p className={`${sizeClass(block.size, TEXT_BODY_SIZE)} text-white/90 leading-snug text-center line-clamp-2`}>
        {pitch}
      </p>
      <Link
        href="/order/digital-abo"
        className={`inline-flex items-center gap-1.5 rounded-none bg-[#89B881] font-bold text-white transition-transform hover:scale-105 ${sizeClass(block.size, CTA_SIZE)}`}
      >
        {locale === "es" ? "Saber más" : "Mehr erfahren"}
      </Link>
    </div>
  );
}

// "mini" (80px) queda afuera a propósito: es el preset pensado para navbar, no para un
// banner grande — con él el logo quedaba perdido en medio de mucho margen vacío. Antes
// además el fallback (bloque sin `size` guardado, el caso más común) caía justo en "mini"
// mientras el propio dropdown del editor mostraba "Mediano" seleccionado — desajuste entre
// lo que se veía elegido y lo que en realidad se renderizaba. Ahora el fallback es
// "default", coherente con el resto de los bloques (sizeClass() cae a la escala "md").
// "Chico" no usa el size "compact" de IlaLogo50: ahí el texto (132px) no entra en la
// caja de 96px y la "a" sale cortada. Se achica el logo "default" (168px) con CSS.
const LOGO_SIZE = { sm: "default", md: "default", lg: "large" };
const LOGO_SCALE = { sm: 0.6 };
const LOGO_BASE_PX = 168; // ancho/alto del size "default" de IlaLogo50

function LogoBlock({ block }) {
  // Sin el "50": es un mark decorativo del banner, no algo atado al aniversario.
  // w-full: el logo siempre ocupa la fila entera del flujo automático, así lo
  // que venga después (un kicker, un texto) siempre cae en una línea nueva,
  // debajo — nadie quiere algo apretado al costado del wordmark grande.
  const logo = (
    <IlaLogo50
      size={LOGO_SIZE[block.size] || "default"}
      show50={false}
      isLink={false}
      animated={false}
    />
  );
  const scale = LOGO_SCALE[block.size];
  return (
    <div className="w-full flex justify-center">
      {scale ? (
        <div
          style={{
            width: LOGO_BASE_PX * scale,
            height: LOGO_BASE_PX * scale,
          }}
        >
          <div style={{ transform: `scale(${scale})`, transformOrigin: "top left" }}>
            {logo}
          </div>
        </div>
      ) : (
        logo
      )}
    </div>
  );
}

// ── Decoración de fondo (blocks.decor) ──
// Posiciones fijas (no aleatorias): el banner se ve igual en el servidor, en el cliente y
// en la vista previa del dashboard. Las piezas grandes van hacia los bordes para no
// competir con el texto, que queda en el centro. El brillo usa `motion-safe:` → nadie con
// "reducir movimiento" activado lo ve animado.
// [left %, top %, tamaño px, delay s]
const STARS = [
  [6, 8, 18, 0], [18, 22, 9, 1.2], [30, 6, 12, 2.1], [48, 4, 8, 0.6], [66, 9, 14, 1.7],
  [82, 5, 10, 0.3], [4, 46, 10, 1.9], [95, 52, 12, 0.9], [8, 82, 14, 2.6],
  [22, 92, 8, 0.4], [40, 88, 10, 1.4], [60, 93, 9, 2.2], [78, 86, 16, 0.8], [90, 74, 9, 1.6],
  [12, 62, 7, 2.9], [70, 28, 7, 0.5],
];
// Una de cada tres en blanco, el resto dorado.
const starColor = (i) => (i % 3 === 0 ? "#ffffff" : GOLD);

const CONFETTI_COLORS = ["#ffffff", "#f5c542", "#89B881", "#f9a8d4", "#93c5fd"];
// [left %, top %, ancho px, alto px, rotación deg, color idx]
const CONFETTI = [
  [5, 7, 8, 3, 20, 1], [14, 18, 6, 6, 45, 2], [26, 5, 9, 3, -30, 0], [44, 8, 5, 5, 10, 3],
  [58, 4, 9, 3, 60, 4], [72, 12, 7, 3, -15, 1], [86, 6, 6, 6, 30, 2], [95, 20, 9, 3, 75, 0],
  [3, 40, 7, 3, -60, 3], [96, 46, 6, 6, 15, 1], [6, 70, 9, 3, 35, 4], [94, 68, 8, 3, -40, 2],
  [10, 90, 6, 6, 50, 0], [24, 84, 9, 3, -20, 1], [38, 94, 7, 3, 70, 2], [54, 88, 5, 5, 0, 4],
  [68, 94, 9, 3, -55, 3], [82, 86, 7, 3, 25, 0], [91, 92, 6, 6, 40, 1], [34, 14, 4, 4, 0, 1],
  [64, 18, 4, 4, 0, 0], [16, 52, 4, 4, 0, 4], [84, 56, 4, 4, 0, 3],
];

function StarShape({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 0 L14.6 9.4 L24 12 L14.6 14.6 L12 24 L9.4 14.6 L0 12 L9.4 9.4 Z" />
    </svg>
  );
}

function Decor({ type }) {
  if (type === "stars") {
    return (
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {/* Estrella grande arriba a la derecha, con halo: el punto de atención. */}
        <span
          className="absolute motion-safe:animate-pulse"
          style={{
            right: "6%",
            top: "14%",
            transform: "translate(50%, -50%)",
            color: GOLD,
            filter: "drop-shadow(0 0 10px rgba(245,197,66,0.9)) drop-shadow(0 0 24px rgba(245,197,66,0.5))",
            animationDuration: "4s",
          }}
        >
          <StarShape size={54} />
        </span>
        {STARS.map(([l, t, size, delay], i) => (
          <span
            key={i}
            className="absolute motion-safe:animate-pulse"
            style={{
              left: `${l}%`,
              top: `${t}%`,
              transform: "translate(-50%, -50%)",
              color: starColor(i),
              opacity: size >= 14 ? 0.95 : 0.75,
              filter: "drop-shadow(0 0 4px rgba(245,197,66,0.7))",
              animationDelay: `${delay}s`,
              animationDuration: "3s",
            }}
          >
            <StarShape size={size} />
          </span>
        ))}
      </div>
    );
  }
  if (type === "confetti") {
    return (
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {CONFETTI.map(([l, t, w, h, rot, c], i) => (
          <span
            key={i}
            className="absolute"
            style={{
              left: `${l}%`,
              top: `${t}%`,
              width: w,
              height: h,
              background: CONFETTI_COLORS[c],
              opacity: 0.85,
              borderRadius: w === h ? "9999px" : 1,
              transform: `translate(-50%, -50%) rotate(${rot}deg)`,
            }}
          />
        ))}
      </div>
    );
  }
  return null;
}

const BLOCK_RENDERERS = {
  logo: LogoBlock,
  stats: StatsBlock,
  text: TextBlock,
  cta: CtaBlock,
  eventDate: EventDateBlock,
  digiAbo: DigiAboBlock,
};

// `fill`: modo card entre artículos (InFeedBanner) — ocupa el alto de su celda de grilla
// (mínimo BANNER_HEIGHT) en vez del alto fijo, y sin el -mx-2 full-bleed del sidebar mobile.
// `badge`: texto de un chip arriba a la izquierda ("In eigener Sache") — el contenido
// baja un poco para que el chip nunca tape el primer bloque.
// `wide`: recuadro a todo el ancho (final del artículo) — el texto puede ser más ancho
// que en el sidebar y el alto se ajusta al contenido en vez de quedar fijo.
// `hero`: único banner de la franja de novedades de la portada — desde lg ocupa todo el
// alto de su celda, con el texto más grande y el título completo. En mobile crece con el
// contenido en vez de recortarlo.
export default function BannerSlide({
  banner,
  stats,
  locale,
  fill = false,
  badge = null,
  wide = false,
  hero = false,
}) {
  const accent = banner.bgGradientFrom || "#BD0E0D";
  const { align, valign, decor, items } = normalizeBlocks(banner.blocks);

  return (
    <div
      className={`relative overflow-hidden text-white shadow-md ${fill || wide ? "flex flex-1 flex-col" : "-mx-2 sm:mx-0"} ${hero ? "flex flex-col lg:self-stretch" : ""}`}
      style={{
        ...bg(banner),
        ...(fill || hero
          ? { minHeight: BANNER_HEIGHT }
          : wide
            ? { minHeight: 200 }
            : { height: BANNER_HEIGHT }),
        flexShrink: 0,
      }}
    >
      {/* Textura + viñeta — para que un bloque de color sólido no quede tan plano */}
      <div
        className="pointer-events-none absolute inset-0 opacity-10"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgb(255 255 255) 1px, transparent 0)",
          backgroundSize: "28px 28px",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.16) 100%)",
        }}
      />

      <Decor type={decor} />

      {badge && (
        <span className="absolute left-3 top-3 z-10 bg-white px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-gray-900">
          {badge}
        </span>
      )}

      {/* Flujo automático: los bloques se acomodan solos uno al lado del otro y bajan de
          línea cuando no entran — nunca se pisan, sin coordenadas manuales. */}
      <div
        className={`relative flex ${fill || wide || hero ? "flex-1" : "h-full"} flex-wrap items-center gap-x-6 ${hero ? "gap-y-6 lg:gap-y-7" : "gap-y-4"} overflow-hidden ${hero ? "px-6 lg:px-10 xl:px-14" : "px-6"} ${hero ? "py-8 lg:py-10" : badge ? (wide ? "pb-8 pt-12" : "pb-4 pt-12") : "py-4"} text-center`}
        style={{
          justifyContent: JUSTIFY[align] || "center",
          alignContent: ALIGN_CONTENT[valign] || "center",
          textAlign: align,
        }}
      >
        {items.map((block, i) => {
          const Renderer = BLOCK_RENDERERS[block.type];
          if (!Renderer) return null;
          const rendered = (
            <Renderer
              key={i}
              block={block}
              stats={stats}
              locale={locale}
              accent={accent}
              wide={wide}
              hero={hero}
            />
          );
          // Alineación propia (blocks.js → SELF_ALIGN_OPTIONS): fila entera para el bloque.
          // En grande (hero) manda la alineación del banner: un botón centrado bajo un texto
          // a la izquierda queda suelto.
          const ownAlign = hero && block.selfAlign ? align : block.selfAlign;
          if (!JUSTIFY[ownAlign]) return rendered;
          return (
            <div
              key={i}
              className="flex w-full basis-full"
              style={{ justifyContent: JUSTIFY[ownAlign], textAlign: ownAlign }}
            >
              {rendered}
            </div>
          );
        })}
      </div>
    </div>
  );
}
