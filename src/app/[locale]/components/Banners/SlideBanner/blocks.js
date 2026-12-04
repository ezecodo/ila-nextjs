// Registro compartido de bloques del banner por bloques (tipo "custom" del modelo Banner).
// Un banner = { align: "left"|"center"|"right", items: [ {type, ...campos}, ... ] } guardado
// en el campo Json `blocks`. Este archivo es la única fuente de verdad de qué tipos de bloque
// existen y sus campos — lo usan tanto el editor (/dashboard/banners) como el renderer
// público (BannerSlide.jsx), para que agregar un tipo de bloque nuevo sea un solo lugar
// para tocar.
//
// Layout: flujo automático (flexbox wrap), no posiciones ni tamaños manuales — los bloques
// se acomodan solos uno al lado del otro y bajan de línea cuando no entran, así nunca se
// pisan entre sí y el resultado queda siempre simétrico respecto a `align`. El equipo solo
// controla el orden (↑↓ en el editor) y la alineación general del banner.

// Métricas del sitio disponibles para el bloque "stats" (ver /api/stats/site)
export const STAT_REGISTRY = {
  articles: { de: "Beiträge", es: "Artículos" },
  editions: { de: "Dossiers", es: "Dossiers" },
  translatedEs: { de: "Auf Spanisch", es: "En español" },
  authors: { de: "Autor*innen", es: "Autorías" },
  regions: { de: "Regionen", es: "Regiones" },
  topics: { de: "Themen", es: "Temas" },
  yearsActive: { de: "Jahre Geschichte", es: "Años de historia" },
};

// A qué listado lleva el click en cada métrica del bloque "stats" (feedback del equipo:
// los números eran decorativos, sin destino). Solo las métricas con una página de
// resultados real entran acá — `yearsActive` no tiene ningún listado al que mandar (es
// un conteo de años, no hay nada que "ver"), así que queda sin link a propósito.
export const STAT_HREF = {
  articles: (locale) => `/${locale}/search`,
  editions: (locale) => `/${locale}/archive`,
  authors: (locale) => `/${locale}/authors`,
  topics: (locale) => `/${locale}/entities/topics`,
  regions: (locale) => `/${locale}/entities/regions`,
  // Siempre a la versión ES del buscador, sin importar en qué locale se vea el banner —
  // /api/articles/search ya fuerza isTranslatedES:true + needsReviewES:false cuando
  // locale=es (mismo criterio que usa /es/search siempre), así que no hace falta ningún
  // filtro nuevo. Mismo patrón que el stat "auf Spanisch" del dossier individual en
  // LatestEdition1.js, que también cruza a /es/....
  translatedEs: () => `/es/search`,
};

export const STAT_KEYS = Object.keys(STAT_REGISTRY);

export const DEFAULT_ALIGN = "center";
export const ALIGN_OPTIONS = [
  { value: "left", label: "⬅ Izquierda" },
  { value: "center", label: "⬛ Centro" },
  { value: "right", label: "➡ Derecha" },
];

// Alineación propia de un bloque (`block.selfAlign`): "" = sigue la alineación general del
// banner (lo de siempre; bloques guardados sin el campo se leen así). Con valor, el bloque
// ocupa su propia fila y se alinea solo — p. ej. lista a la izquierda y botón centrado.
export const SELF_ALIGN_OPTIONS = [
  { value: "", label: "Como el banner" },
  { value: "left", label: "⬅ Izquierda" },
  { value: "center", label: "⬛ Centro" },
  { value: "right", label: "➡ Derecha" },
];

// Posición vertical del contenido dentro del alto fijo del banner. "center" es el
// comportamiento de siempre (banners guardados sin `valign` se leen así); "top" pega
// los bloques al borde superior (p. ej. logo arriba y el texto debajo).
export const DEFAULT_VALIGN = "center";
export const VALIGN_OPTIONS = [
  { value: "top", label: "⬆ Arriba" },
  { value: "center", label: "⬛ Centro" },
  { value: "bottom", label: "⬇ Abajo" },
];

// Tamaño de fuente/ícono del bloque — independiente del layout (que sigue siendo flujo
// automático). No es "cuánto espacio ocupa" sino "qué tan grande se ve" su contenido.
export const DEFAULT_SIZE = "md";
export const SIZE_OPTIONS = [
  { value: "sm", label: "Chico" },
  { value: "md", label: "Mediano" },
  { value: "lg", label: "Grande" },
];

// Tamaño propio de cada campo del bloque "texto libre" (kickerSize/titleSize/bodySize).
// "" = usa el tamaño general del bloque (`size`) — así los banners guardados antes de que
// existiera esto se ven igual. "xl" solo existe a nivel campo, no en el selector del bloque.
export const TEXT_FIELD_SIZE_OPTIONS = [
  { value: "", label: "Como el bloque" },
  { value: "sm", label: "Chico" },
  { value: "md", label: "Mediano" },
  { value: "lg", label: "Grande" },
  { value: "xl", label: "Muy grande" },
];

// Estética del kicker del bloque "texto libre": "plain" (texto chico gris/blanco, el look
// de siempre) o "chip" — caja tipo badge, misma idea que el encabezado "chip" de las
// secciones de columna (VERANSTALTUNGEN/AKTUELLES, ver QuietSectionHeader.tsx) pero en
// blanco translúcido en vez de rojo sólido, para que se vea bien sin importar el color de
// fondo que tenga el banner (un chip rojo se perdería en un banner que ya es rojo).
export const DEFAULT_KICKER_STYLE = "plain";
export const KICKER_STYLE_OPTIONS = [
  { value: "plain", label: "Texto simple" },
  { value: "chip", label: "Chip (como los encabezados de sección)" },
  { value: "strong", label: "Destacado (grande, en negrita)" },
];

// Cuánto texto del cuerpo se muestra en el bloque "texto libre" antes de recortar con "…".
// Distinto de `size` (que es tamaño de fuente): esto controla cuánto ESPACIO VERTICAL ocupa
// el bloque dentro del banner — un texto largo puede comerse el lugar de los bloques que
// vengan después (el flujo automático los empuja o los recorta, ver overflow-hidden fijo).
export const DEFAULT_BODY_LINES = 3;
export const BODY_LINES_OPTIONS = [
  { value: 2, label: "Corto (2 líneas)" },
  { value: 3, label: "Medio (3 líneas)" },
  { value: 5, label: "Largo (5 líneas)" },
  { value: 0, label: "Todo el texto" },
];

// Estilo del botón (bloque "cta"): "outline" = borde blanco, el de siempre (botones
// guardados sin `style` se leen así); "solid" = relleno blanco con texto del color del
// banner — más llamativo, para llamados que necesitan fuerza (Navidad 2026-12).
export const DEFAULT_CTA_STYLE = "outline";
export const CTA_STYLE_OPTIONS = [
  { value: "outline", label: "Borde" },
  { value: "solid", label: "Relleno (más llamativo)" },
];

// Definición de cada tipo de bloque: label para el picker del admin + fábrica de bloque nuevo
export const BLOCK_DEFS = {
  logo: {
    label: "🏷️ Logo ila",
    create: () => ({ type: "logo", size: DEFAULT_SIZE }), // sin más config — solo el wordmark, sin el "50" (no es time-bound)
  },
  stats: {
    label: "📊 Stats del archivo",
    create: () => ({ type: "stats", keys: ["articles", "editions"], size: DEFAULT_SIZE }),
  },
  text: {
    label: "📝 Texto libre",
    create: () => ({
      type: "text",
      kickerDe: "",
      kickerEs: "",
      kickerStyle: DEFAULT_KICKER_STYLE,
      titleDe: "",
      titleEs: "",
      bodyDe: "",
      bodyEs: "",
      size: DEFAULT_SIZE,
      bodyLines: DEFAULT_BODY_LINES,
    }),
  },
  cta: {
    label: "🔘 Botón (CTA)",
    create: () => ({ type: "cta", labelDe: "", labelEs: "", url: "", size: DEFAULT_SIZE, style: DEFAULT_CTA_STYLE }),
  },
  eventDate: {
    label: "📅 Fecha de evento",
    create: () => ({ type: "eventDate", date: "", size: DEFAULT_SIZE }),
  },
  digiAbo: {
    label: "🌎 Promo Digital-Abo",
    create: () => ({ type: "digiAbo", pitchDe: "", pitchEs: "", size: DEFAULT_SIZE }),
  },
};

export const DIGIABO_DEFAULT_PITCH = {
  de: "Archiv, Hörfunktion und interaktiver Globus — das Digital-Abo.",
  es: "Archivo completo, audio y globo interactivo — el Digital-Abo.",
};

// Decoración de fondo del banner entero (capa encima del color, debajo de los bloques).
// Pensado para campañas de temporada (llamado de Navidad 2026-12). "none" = como siempre;
// banners guardados sin `decor` se leen así.
export const DEFAULT_DECOR = "none";
export const DECOR_OPTIONS = [
  { value: "none", label: "Ninguna" },
  { value: "stars", label: "✦ Estrellas" },
  { value: "confetti", label: "🎉 Confeti" },
];

// Acepta la forma actual ({ align, items }) y, por compatibilidad hacia atrás, la forma
// vieja (un array plano de bloques, de antes de que existiera `align`) — así los banners
// ya guardados en la base (incluidos los de las vueltas anteriores de este mismo feature,
// con campos `pos`/`span` sueltos en cada bloque que ya no se usan) siguen renderizando,
// simplemente ignorando esos campos de más.
// `inFeed`: el banner además aparece como card entre los artículos (home, búsqueda,
// relacionados, final de cada artículo — ver InFeedBanner.jsx). Vive en el JSON y no en
// `position` para que un mismo banner pueda estar en el sidebar Y entre los artículos.
export function normalizeBlocks(raw) {
  if (Array.isArray(raw)) {
    return { align: DEFAULT_ALIGN, valign: DEFAULT_VALIGN, inFeed: false, decor: DEFAULT_DECOR, items: raw };
  }
  if (raw && Array.isArray(raw.items)) {
    return {
      align: raw.align || DEFAULT_ALIGN,
      valign: raw.valign || DEFAULT_VALIGN,
      inFeed: !!raw.inFeed,
      decor: raw.decor || DEFAULT_DECOR,
      items: raw.items,
    };
  }
  return { align: DEFAULT_ALIGN, valign: DEFAULT_VALIGN, inFeed: false, decor: DEFAULT_DECOR, items: [] };
}

// ── Dónde aparece un banner por bloques ("placement") ──
// El equipo elige en lenguaje claro: Startseite / In Artikeln / Beides. Por debajo sigue
// siendo `position` + `blocks.inFeed` (sin migración):
// - "home"     → position de sidebar ("edition-sidebar[-stacked]"), inFeed false
// - "both"     → position de sidebar, inFeed true
// - "articles" → position "in-feed" (el sidebar no la pide; InFeedBanner toma cualquier
//                banner activo con inFeed, sin filtrar por position), inFeed true
export const SIDEBAR_POSITIONS = ["edition-sidebar", "edition-sidebar-stacked"];
export const IN_FEED_POSITION = "in-feed";
export const PLACEMENTS = ["home", "articles", "both"];

export function placementOf(banner) {
  if (banner.position === IN_FEED_POSITION) return "articles";
  return normalizeBlocks(banner.blocks).inFeed ? "both" : "home";
}

export function withPlacement(form, placement) {
  const blocks = { ...normalizeBlocks(form.blocks), inFeed: placement !== "home" };
  let position = form.position;
  if (placement === "articles") position = IN_FEED_POSITION;
  else if (!SIDEBAR_POSITIONS.includes(position)) position = "edition-sidebar-stacked";
  return { ...form, position, blocks };
}

// Estado para el equipo: draft (no publicado) | scheduled (publicado, empieza más
// adelante) | live (se ve ahora) | expired (ya terminó). Mismo criterio que la API
// pública (isActive + startDate <= ahora <= endDate).
export function bannerStatus(banner, now = new Date()) {
  if (!banner.isActive) return "draft";
  if (new Date(banner.endDate) < now) return "expired";
  if (new Date(banner.startDate) > now) return "scheduled";
  return "live";
}

// Nombre legible de un banner por bloques: el título (o kicker) del primer bloque de texto.
export function bannerLabel(banner) {
  if (banner.type !== "custom") return banner.subtitle || banner.title || "";
  const text = normalizeBlocks(banner.blocks).items.find(
    (b) => b.type === "text" && (b.titleDe || b.kickerDe),
  );
  return text ? text.titleDe || text.kickerDe : "";
}

// Mismo orden que GET /api/banners (order asc, createdAt desc): el primero con inFeed es
// el ÚNICO que se ve en los artículos (ver InFeedBanner.jsx).
export function sortLikeApi(list) {
  return [...list].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0) || new Date(b.createdAt) - new Date(a.createdAt),
  );
}
