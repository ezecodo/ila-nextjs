"use client";

import { useState, useEffect, useRef, useCallback, Fragment } from "react";
import { useHideWrapped } from "./useHideWrapped";
import { useSwipeHint } from "./useSwipeHint";
import { useAlignUnderLogo } from "./useAlignUnderLogo";
import DossierInhaltPanel, { prefetchInhalt } from "./DossierInhaltPanel";
import { useInhaltFit, splitForInhalt } from "./useInhaltFit";
import { parseTableOfContents } from "@/lib/parseToc";
import { compactHeader } from "../compactHeader";
import { useSwipeable } from "react-swipeable";
import Image from "next/image";
import Link from "next/link";
import Events from "../Events/Events";
import AktuellesPreview from "../AktuellesPreview/AktuellesPreview";
import EntityBadges from "../EntityBadges/EntityBadges";
import MiniArticleCardGrid from "../Articles/MiniArticleCardGrid";
import { useCart } from "../Cart/CartContext";
import { useTranslations, useLocale } from "next-intl";
import { PrevArrow, NextArrow } from "../Articles/CustomArrows/CustomArrows";
import Slider from "../SafeSlick/SafeSlick";
import { useSearchParams } from "next/navigation";
import SlideBanner from "../Banners/SlideBanner/SlideBanner";
import QuietSectionHeader from "../SectionsHeader/QuietSectionHeader";
import {
  LeadArticleCard,
  CompactArticleCard,
  TextArticleCard,
  TocLineCard,
} from "./HeroArticleCards";
import LockedArticlePrompt from "../DigiAboOffer/LockedArticlePrompt";
import ArticlesPending from "./ArticlesPending";
import DossierCover from "./DossierCover";
import DossierPreload from "./DossierPreload";
import {
  keepOnlyDossiers,
  loadDossier,
  loadEditions,
  markDossierFailed,
  peekDossier,
  peekEditions,
} from "./dossierData";
import ArticleStrip from "./ArticleStrip";
import {
  hasImage,
  heroCount,
  photosFirst,
  visibleArticles,
} from "./articleRows";

import NoArticlesAvailable from "../../components/NoArticlesAvailable/NoArticlesAvailable";
import IlaLoader from "../IlaLoader/IlaLoader";
import {
  ABO_PLACES,
  trackAboClick,
  useAboSeen,
} from "../MatomoAnalytics/aboFunnel";
import { trackHeftAdd } from "../MatomoAnalytics/heftFunnel";

import "slick-carousel/slick/slick.css";
import "slick-carousel/slick/slick-theme.css";

const COVER_SIZES =
  "(max-width: 1023px) 46vw, (max-width: 1279px) 320px, (max-width: 1535px) 380px, 440px";
const NO_ARTICLES = [];
// Flecha de la tapa en el móvil: el triángulo mide 10 px, la zona táctil es más
// ancha (before:) y se mete un poco sobre la tapa para que sea fácil de tocar.
const ARROW_BTN =
  "lg:hidden absolute top-1/2 z-30 flex h-16 w-3 -translate-y-1/2 items-center before:absolute before:inset-y-0 before:-inset-x-3 before:content-[''] active:opacity-70";

export default function LatestEditionWithArticles() {
  const [editions, setEditions] = useState([]);
  const [currentEditionIndex, setCurrentEditionIndex] = useState(0);
  // Último dossier cuyos artículos llegaron: se sigue viendo, atenuado, hasta
  // que estén los del siguiente.
  const [readyId, setReadyId] = useState(null);
  const [editionsLoaded, setEditionsLoaded] = useState(false);
  const [editionsCount, setEditionsCount] = useState({});

  // Filtro in-place del dossier: al clicar un tag (tema/región/autoría) el grid
  // muestra solo los artículos del dossier que lo tienen. { type, id, name }
  const [tagFilter, setActiveTag] = useState(null);
  // Tipo de tag resaltado al clicar un stat (Themen/Regionen/Autoren).
  // Marca transitoriamente todas las tags de ese tipo en la nube.
  const [highlightedType, setHighlightedType] = useState(null);

  const [pickerValue, setPickerValue] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(null);
  const listRef = useRef(null);
  const resultsRef = useRef(null);
  const dossierBarRef = useRef(null);
  const hideWrappedRef = useHideWrapped();
  const swipeHintRef = useSwipeHint();
  // "Editorial und Inhalt" abierto en el lugar (solo escritorio). Va en la
  // dirección como ?inhalt=1: "Atrás" lo cierra y se puede compartir abierto.
  const [showInhalt, setShowInhalt] = useState(false);
  useEffect(() => {
    const sync = () =>
      setShowInhalt(
        window.matchMedia("(min-width: 1024px)").matches &&
          new URLSearchParams(window.location.search).has("inhalt"),
      );
    sync();
    const mq = window.matchMedia("(min-width: 1024px)");
    window.addEventListener("popstate", sync);
    mq.addEventListener("change", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      mq.removeEventListener("change", sync);
    };
  }, []);
  const openInhalt = () => {
    if (!new URLSearchParams(window.location.search).has("inhalt")) {
      const url = new URL(window.location.href);
      url.searchParams.set("inhalt", "1");
      window.history.pushState({ ilaInhalt: true }, "", url);
    }
    setShowInhalt(true);
    compactHeader(dossierBarRef.current);
  };
  const closeInhalt = () => {
    if (window.history.state?.ilaInhalt) {
      window.history.back(); // popstate → sync
    } else {
      const url = new URL(window.location.href);
      url.searchParams.delete("inhalt");
      window.history.replaceState(window.history.state, "", url);
      setShowInhalt(false);
    }
    compactHeader(dossierBarRef.current);
  };
  useEffect(() => {
    if (!showInhalt) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented) closeInhalt();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showInhalt]);
  const cloudRef = useRef(null);
  const clearHighlightRef = useRef(null);

  const locale = useLocale();
  const t = useTranslations("dossiers");
  const searchParams = useSearchParams();

  const [showNumberPicker, setShowNumberPicker] = useState(false);
  const inputRef = useRef(null);
  const popoverRef = useRef(null);
  const toggleButtonRef = useRef(null);
  const mobileToggleRef = useRef(null);

  const currentEdition = editions[currentEditionIndex];
  useAlignUnderLogo(toggleButtonRef, [currentEdition?.number]);

  // `currentEdition` es el elegido (cabecera y tapa, al instante). El resto
  // muestra `shownEdition`, que cambia de una vez cuando sus artículos están.
  const isReady = (ed) => Boolean(ed && peekDossier(ed.id, locale));
  const readyIndex = editions.findIndex((ed) => ed.id === readyId && isReady(ed));
  const shownIndex =
    isReady(currentEdition) || readyIndex < 0 ? currentEditionIndex : readyIndex;
  const shownEdition = editions[shownIndex];
  const dossier = shownEdition && peekDossier(shownEdition.id, locale);
  const articles = dossier?.articles || NO_ARTICLES;
  const loading = !dossier; // todavía no hay nada que mostrar
  const isSwitching = !loading && shownEdition !== currentEdition;
  const switchingClass = `transition-opacity motion-reduce:transition-none ${
    isSwitching
      ? "pointer-events-none opacity-40 delay-100 duration-200"
      : "opacity-100 duration-200"
  }`;
  // El filtro por tag vale sólo para el dossier en el que se eligió
  const activeTag =
    tagFilter && tagFilter.editionId === shownEdition?.id ? tagFilter : null;
  const [mobileSlideIndex, setMobileSlideIndex] = useState(0);
  // Los artículos viven en dossierData.js: esto vuelve a dibujar cuando llegan
  const [, setArrivals] = useState(0);
  const [retries, setRetries] = useState(0);
  const { addToCart, isInCart } = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const addedTimerRef = useRef(null);

  // Cuántos ítems muestran hoy Events/AktuellesPreview (cada uno reporta el
  // suyo al resolver su fetch). La franja de novedades tiene como mucho 3
  // columnas (2 por debajo de 1280px, donde un banner en un tercio se corta):
  // las que dejan libres estas secciones quedan para los banners.
  const [eventsCount, setEventsCount] = useState(0);
  const [aktuellesCount, setAktuellesCount] = useState(0);
  const [isWide, setIsWide] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const update = () => setIsWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const bothNewsSections = aktuellesCount > 0 && eventsCount > 0;
  const oneNewsSection = aktuellesCount > 0 !== eventsCount > 0;
  const [bannerColumns, setBannerColumns] = useState(0); // lo reporta SlideBanner
  const bannerSlots =
    (isWide ? 3 : 2) - (aktuellesCount > 0 ? 1 : 0) - (eventsCount > 0 ? 1 : 0);
  // Una sección de novedades + un solo banner: el banner es el protagonista (7/12).
  const newsColumns = bothNewsSections
    ? "lg:grid-cols-2 xl:grid-cols-3"
    : oneNewsSection && bannerColumns === 1
      ? "lg:grid-cols-[5fr_7fr]"
      : ["", "lg:grid-cols-1", "lg:grid-cols-2", "lg:grid-cols-3"][
          Math.min(3, Math.max(1, bannerColumns + (oneNewsSection ? 1 : 0)))
        ];

  // Matomo: el botón del Digital-Abo del módulo del dossier, visto y clicado
  const digiAboRef = useAboSeen(ABO_PLACES.dossier);

  const handleAddToCart = () => {
    if (!currentEdition) return;
    const type = currentEdition.isSpecialOffer ? "offer" : "normal";
    addToCart(currentEdition.id, type, 1);
    trackHeftAdd(currentEdition);
    setJustAdded(true);
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    addedTimerRef.current = setTimeout(() => setJustAdded(false), 2200);
  };

  useEffect(() => {
    return () => {
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    };
  }, []);
  const changeEdition = (newIndex) => {
    const edition = editions[newIndex];
    if (!edition) return;
    setCurrentEditionIndex(newIndex);
    compactHeader(dossierBarRef.current);
    // La URL se cambia sin pedirle nada al servidor (useSearchParams se entera).
    const params = new URLSearchParams(window.location.search);
    params.set("edition", edition.number);
    window.history.replaceState(null, "", `?${params.toString()}`);
  };

  // Al compactarse el header la página sube y la flecha se va de abajo del
  // cursor (queda la tapa, que es un enlace). Quien sigue haciendo clic sin mover
  // el mouse quiere seguir pasando dossiers: ese clic repite la flecha.
  const arrowClickRef = useRef(null); // { x, y, at, step }
  const handleArrowClick = (e, step) => {
    // detail 0 = teclado: no hay posición del cursor
    arrowClickRef.current =
      e.detail > 0
        ? { x: e.clientX, y: e.clientY, at: Date.now(), step }
        : null;
    changeEdition(currentEditionIndex + step);
  };
  useEffect(() => {
    const onClick = (e) => {
      const last = arrowClickRef.current;
      if (!last || e.target?.closest?.("[data-dossier-arrow]")) return;
      const still =
        e.detail > 0 &&
        Math.abs(e.clientX - last.x) <= 4 &&
        Math.abs(e.clientY - last.y) <= 4 &&
        Date.now() - last.at < 1500;
      if (!still) {
        arrowClickRef.current = null;
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      last.at = Date.now();
      changeEdition(currentEditionIndex + last.step);
    };
    const forget = () => (arrowClickRef.current = null);
    window.addEventListener("click", onClick, true);
    window.addEventListener("wheel", forget, { passive: true });
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("wheel", forget);
    };
  }, [currentEditionIndex, editions]);

  // Al cambiar de dossier, limpiar el filtro por tag
  const shownId = shownEdition?.id;
  useEffect(() => {
    setActiveTag(null);
  }, [shownId]);

  // El índice inicial sale de la URL, en el efecto que escucha `searchParams`.
  useEffect(() => {
    let alive = true;
    const saved = peekEditions();
    if (saved) setEditions(saved);
    loadEditions()
      .then((list) => alive && setEditions(list))
      .catch((e) => console.error("Error cargando ediciones:", e))
      .finally(() => alive && setEditionsLoaded(true));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const ed = editions[currentEditionIndex];
    if (!ed) return;
    let alive = true;

    const neighbours = [
      editions[currentEditionIndex + 1],
      editions[currentEditionIndex - 1],
    ].filter(Boolean);
    keepOnlyDossiers([ed, ...neighbours].map((e) => e.id), locale);

    loadDossier(ed.id, locale)
      .catch((e) => {
        if (!alive) return;
        console.error("Error cargando artículos del dossier:", e);
        markDossierFailed(ed.id, locale);
      })
      .then(() => {
        if (!alive) return;
        setReadyId(ed.id);
        setArrivals((n) => n + 1);
        setMobileSlideIndex(0);
        neighbours.forEach((e) =>
          loadDossier(e.id, locale)
            .then(() => alive && setArrivals((n) => n + 1))
            .catch(() => {}),
        );
      });

    const id = setTimeout(() => fetchEditionsCount(ed), 0);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [currentEditionIndex, editions, locale, retries]);

  async function fetchEditionsCount(edition) {
    if (!edition) return;

    const [regions, topics] = await Promise.all([
      Promise.all(
        (edition.regions || []).map(async (region) => {
          const res = await fetch(
            `/api/count/regions/${region.id}?context=editions`,
          );
          const data = await res.json();
          return { id: region.id, count: data.count };
        }),
      ),
      Promise.all(
        (edition.topics || []).map(async (topic) => {
          const res = await fetch(
            `/api/count/topics/${topic.id}?context=editions`,
          );
          const data = await res.json();
          return { id: topic.id, count: data.count };
        }),
      ),
    ]);

    setEditionsCount({
      regions: Object.fromEntries(regions.map(({ id, count }) => [id, count])),
      topics: Object.fromEntries(topics.map(({ id, count }) => [id, count])),
    });
  }

  // Datos del Heft para el módulo móvil (en escritorio van en la barra de arriba)
  const mobileStats = loading
    ? []
    : [
        // Mismos destinos que la barra de datos del escritorio.
        {
          key: "mobileStatArticles",
          count: articles.length,
          href: `/${locale}/editions/${currentEdition?.id}`,
        },
        {
          key: "mobileStatSpanish",
          count: articles.filter((a) => a.translationStatus === "approved")
            .length,
          href: `/es/editions/${currentEdition?.id}/es`,
          accent: true,
        },
      ].filter((st) => st.count > 0);

  const filteredArticles = visibleArticles(articles, locale);
  // 💻 Desktop → los primeros van al lado de la portada y el resto se recorre en
  // la fila de abajo (ArticleStrip).
  const desktopArticles = photosFirst(filteredArticles);

  // 📚 Dossiers anteriores (más viejos que el actual)
  const previousEditions = editions
    .filter((_, i) => i > shownIndex && editions[i]?.coverImage)
    .slice(0, 18);

  // Nube de palabras: temas, regiones y autorías del dossier, dimensionadas
  // por frecuencia (en cuántos artículos aparecen).
  const cloudMap = new Map();
  const bumpCloud = (type, id, name, nameES) => {
    if (id == null) return;
    const key = `${type}:${id}`;
    const cur = cloudMap.get(key);
    if (cur) cur.count += 1;
    else cloudMap.set(key, { type, id, name, nameES, count: 1 });
  };
  for (const a of filteredArticles) {
    (a.regions || []).forEach((r) => bumpCloud("regions", r.id, r.name, r.nameES));
    (a.topics || []).forEach((tp) => bumpCloud("topics", tp.id, tp.name, tp.nameES));
    (a.authors || []).forEach((au) => bumpCloud("authors", au.id, au.name, au.nameES));
  }
  const cloudName = (e) => (locale === "es" && e.nameES ? e.nameES : e.name);
  // Hash determinístico (FNV-1a) → 0..0.999. Estable entre renders, así el
  // tamaño/orden no parpadea ni cambia al filtrar (mismo id ⇒ mismo valor).
  const hashSeed = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) % 1000 / 1000;
  };
  const cloudRaw = [...cloudMap.values()];
  const cloudMax = cloudRaw.reduce((m, e) => Math.max(m, e.count), 1);
  // Híbrido: el peso del tag mezcla frecuencia (mantiene jerarquía) con un
  // jitter por id (da variedad entre los de igual count). El orden se baraja
  // por otro hash para que los grandes queden intercalados, no al principio.
  const cloud = cloudRaw
    .map((e) => {
      const base = e.count / cloudMax;
      const jitter = hashSeed(`${e.type}:${e.id}`);
      return {
        ...e,
        weight: base * 0.6 + jitter * 0.4,
        order: hashSeed(`o-${e.type}:${e.id}`),
      };
    })
    .sort((a, b) => a.order - b.order);
  // Tamaños en `em`, relativos al font-size del contenedor de la nube.
  const cloudSize = (w) => {
    if (w > 0.78) return "text-[1.5em]";
    if (w > 0.58) return "text-[1.25em]";
    if (w > 0.4) return "text-[1.125em]";
    if (w > 0.24) return "text-[1em]";
    return "text-[0.875em]";
  };

  // Filtro in-place: como cloud.type coincide con el campo del artículo
  // ("regions" | "topics" | "authors"), se filtra directo por a[type].
  const articlesForTag = (tag) =>
    filteredArticles.filter((a) =>
      (a[tag.type] || []).some((x) => x.id === tag.id),
    );
  const tagFilteredArticles = activeTag ? articlesForTag(activeTag) : null;
  const isTagActive = (e) =>
    activeTag && activeTag.type === e.type && activeTag.id === e.id;
  // Filtra el grid in-place (toggle). Vale también para tags de un solo
  // artículo: muestra esa única card, que ya enlaza al artículo. No navegamos
  // directo porque el path del artículo no siempre es construible (legacyPath
  // puede ser null y no existe ruta /articles/[id]).
  const handleTagClick = (e) => {
    const willClear =
      activeTag && activeTag.type === e.type && activeTag.id === e.id;
    setActiveTag(
      willClear
        ? null
        : {
            type: e.type,
            id: e.id,
            name: cloudName(e),
            editionId: shownEdition.id,
          },
    );
    // Al activar un filtro, subir al área de resultados (el tag está abajo).
    if (!willClear) {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Reparto en franjas: principal + compactos al lado de la portada, y el resto
  // en una fila a todo el ancho con flechas. Vale igual para la lista filtrada por
  // tag.
  const shownArticles = activeTag ? tagFilteredArticles : desktopArticles;
  const heroArticles = shownArticles.slice(0, heroCount(shownArticles.length));
  const restArticles = shownArticles.slice(heroArticles.length);
  // Con el editorial abierto: tarjetas a la derecha y debajo de la tapa hasta
  // donde llega el texto; el resto, en la fila de abajo (useInhaltFit).
  const inhalt = useInhaltFit(
    showInhalt,
    `${shownEdition?.id}-${activeTag?.type}-${activeTag?.id}-${shownArticles.length}`,
  );
  // El índice del Heft hecho tarjetas: en el orden del impreso, con página.
  // Artículo con tarjeta en la portada → su tarjeta; exclusivo sin tarjeta o
  // que no se puede leer online → renglón de texto (TocLineCard, gris y sin
  // enlace, sin etiqueta: puede ser un exclusivo que esta persona no ve, así que
  // "solo en el impreso" sería falso). Mismo criterio que la página del
  // dossier: "Exklusiv" solo lo ve quien tiene acceso.
  const [inhaltData, setInhaltData] = useState(null);
  const [lockedArticle, setLockedArticle] = useState(null);
  const { remeasure } = inhalt;
  const onInhaltLoaded = useCallback(
    (d) => {
      setInhaltData((prev) => (prev === d ? prev : d));
      remeasure();
    },
    [remeasure],
  );
  const inhaltItems = (() => {
    const toc =
      !activeTag &&
      inhaltData &&
      String(inhaltData.edition?.id) === String(shownEdition?.id) &&
      inhaltData.edition.tableOfContents
        ? parseTableOfContents(
            inhaltData.edition.tableOfContents,
            inhaltData.articles,
            inhaltData.matches,
          )
        : null;
    if (!toc) return shownArticles.map((a) => ({ id: a.id, card: a }));
    const byId = new Map(shownArticles.map((a) => [a.id, a]));
    // Exclusivos que esta persona aún no puede leer (la API los manda aparte,
    // con `locked`): tarjeta igual que las demás, que ofrece el Digital-Abo.
    for (const a of inhaltData.articles || [])
      if (a.locked && !byId.has(a.id)) byId.set(a.id, a);
    const used = new Set();
    const items = [];
    for (const e of toc) {
      if (e.isSection || e.isFooter || e.isTopic) continue;
      if (!e.pageNumber && !e.isLinked) continue;
      const m = e.matchedArticle;
      if (m && used.has(m.id)) continue;
      if (m) used.add(m.id);
      items.push({
        id: m?.id ?? `toc-${e.id}`,
        card: m ? byId.get(m.id) : null,
        entry: e,
      });
    }
    // Lo que está online pero no figura en el índice, al final
    for (const a of shownArticles)
      if (!used.has(a.id)) items.push({ id: a.id, card: a });
    return items;
  })();
  const inhaltSplit = showInhalt
    ? splitForInhalt(inhaltItems, inhalt.fit)
    : null;
  const rowArticles = inhaltSplit
    ? inhaltSplit.rest
        .filter((it) => it.card && !it.card.locked)
        .map((it) => it.card)
    : restArticles;
  // Fila corta con el Inhalt abierto: la nube ocupa el resto (hasta 2 tarjetas
  // en 1280–, 3 desde 1280 px — siempre queda al menos una columna libre).
  const cloudInRow =
    !loading && showInhalt && !!inhaltSplit && cloud.length > 0 &&
    rowArticles.length <= 2;
  const renderInhaltItem = (it) => {
    const e = it.entry;
    const exclusive = e?.isExclusive;
    const kicker = e ? (
      <p className="mb-1 flex items-center gap-2 text-[12px] font-semibold leading-none text-gray-500 dark:text-gray-400">
        {e.pageNumber && t("tocPage", { page: e.pageNumber })}
        {exclusive && (
          <span className="bg-[#557a4c] px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-white">
            {t("tocExclusiveBadge")}
          </span>
        )}
      </p>
    ) : null;
    if (it.card)
      return (
        <CompactArticleCard
          key={it.id}
          article={it.card}
          kicker={kicker}
          onLockedOpen={it.card.locked ? setLockedArticle : undefined}
        />
      );
    const m = e.matchedArticle;
    const es = locale === "es" && m?.isTranslatedES;
    return (
      <TocLineCard
        key={it.id}
        kicker={kicker}
        title={(es && m.titleES) || e.title}
        subtitle={(es && m.subtitleES) || e.subtitle}
        author={
          m?.authors?.length
            ? m.authors.map((au) => au.name).join(", ")
            : e.author?.replace(/^von\s+/i, "")
        }
        href={m?.legacyPath || null}
      />
    );
  };

  const dossierTitle =
    (locale === "es" && currentEdition?.titleES) || currentEdition?.title || "";

  // Cancela cualquier seguimiento de scroll pendiente (timers + listeners).
  const cancelHighlightClear = () => {
    if (clearHighlightRef.current) {
      clearHighlightRef.current();
      clearHighlightRef.current = null;
    }
  };

  // Click en un stat (Themen/Regionen/Autoren): baja a la nube y marca
  // todas las tags de ese tipo con relleno de color. El marcado se mantiene
  // hasta que la persona hace scroll (así tiene tiempo de mirar/seleccionar).
  const handleStatScroll = (type) => {
    cancelHighlightClear();
    setHighlightedType(type);
    cloudRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });

    // El scrollIntoView programático dispara eventos de scroll que NO deben
    // contar como "scroll del usuario". Estrategia en dos fases:
    //   1) Considerar el scroll asentado cuando no hay eventos por 200ms.
    //   2) Recién entonces, el PRIMER scroll del usuario desmarca.
    let settleTimer = null;
    let armed = false;

    const onUserScroll = () => {
      setHighlightedType(null);
      cancelHighlightClear();
    };

    const arm = () => {
      if (armed) return;
      armed = true;
      window.removeEventListener("scroll", onProgrammatic);
      window.addEventListener("scroll", onUserScroll, { passive: true });
    };

    const onProgrammatic = () => {
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(arm, 200);
    };

    window.addEventListener("scroll", onProgrammatic, { passive: true });
    // Fallback: si la nube ya estaba visible y no hubo scroll, armar igual.
    settleTimer = setTimeout(arm, 400);

    clearHighlightRef.current = () => {
      if (settleTimer) clearTimeout(settleTimer);
      window.removeEventListener("scroll", onProgrammatic);
      window.removeEventListener("scroll", onUserScroll);
    };
  };

  useEffect(() => cancelHighlightClear, []);

  const isVertical = (img) =>
    img?.width && img?.height && Number(img.height) > Number(img.width);

  const firstImg = (a) => a?.images?.[0] || a?.image || null;

  const horizontalArticles = filteredArticles.filter(
    (a) => firstImg(a) && !isVertical(firstImg(a)),
  );
  const verticalArticles = filteredArticles.filter(
    (a) => firstImg(a) && isVertical(firstImg(a)),
  );
  const withoutImage = filteredArticles.filter((a) => !firstImg(a));

  const orderedArticles = [
    ...horizontalArticles,
    ...verticalArticles,
    ...withoutImage,
  ];

  // 📱 Mobile → artículos con imagen primero, sin imagen al final
  const mobileArticles = orderedArticles;

  const mobileCarouselSettings = {
    infinite: orderedArticles.length > 1,
    speed: 500,
    slidesToShow: Math.min(2, orderedArticles.length || 1),
    slidesToScroll: 1,
    arrows: true,
    prevArrow: <PrevArrow />,
    nextArrow: <NextArrow />,
    dots: false,
    swipe: true,
    swipeToSlide: true,
    afterChange: (idx) => setMobileSlideIndex(idx),
    // Tablet: 2 por vista. Teléfono: 1.
    responsive: [{ breakpoint: 767, settings: { slidesToShow: 1 } }],
  };

  const editionsCarouselSettings = {
    infinite: previousEditions.length > 9,
    speed: 500,
    slidesToShow: 9,
    slidesToScroll: 3,
    arrows: true,
    prevArrow: <PrevArrow />,
    nextArrow: <NextArrow />,
    dots: false,
    swipeToSlide: true,
    responsive: [
      { breakpoint: 1536, settings: { slidesToShow: 8, slidesToScroll: 3 } },
      { breakpoint: 1280, settings: { slidesToShow: 6, slidesToScroll: 2 } },
    ],
  };

  const focusInputSoon = () => setTimeout(() => inputRef.current?.focus(), 0);

  useEffect(() => {
    if (!showNumberPicker) return;
    const onClick = (e) => {
      if (!popoverRef.current) return;
      if (popoverRef.current.contains(e.target)) return;
      if (toggleButtonRef.current?.contains(e.target)) return;
      if (mobileToggleRef.current?.contains(e.target)) return;
      setShowNumberPicker(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [showNumberPicker]);
  useEffect(() => {
    // La URL de verdad, no `searchParams`: al pasar rápido puede venir atrasado
    const editionParam = new URLSearchParams(window.location.search).get(
      "edition",
    );

    // Si hay edition → respétala
    if (editionParam && editions.length) {
      const savedIndex = editions.findIndex(
        (e) => String(e.number) === editionParam,
      );
      setCurrentEditionIndex(savedIndex >= 0 ? savedIndex : 0);
      return;
    }

    // 🔥 Solo resetear si estamos realmente en Home
    if (!editionParam && editions.length) {
      const path = window.location.pathname;
      if (path === "/" || path.endsWith("/de") || path.endsWith("/es")) {
        setCurrentEditionIndex(0);
      }
    }
  }, [searchParams, editions]);
  // ✅ Navegación con teclado
  useEffect(() => {
    const handleKeyDown = (e) => {
      // No robar las flechas a quien escribe, a los carruseles ni a los atajos
      // del navegador (Alt/Cmd + ← es "volver").
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
        return;
      if (
        e.target?.closest?.(
          "input, textarea, select, [contenteditable='true'], .slick-slider",
        )
      )
        return;
      if (e.key === "ArrowRight" && currentEditionIndex > 0) {
        e.preventDefault();
        changeEdition(currentEditionIndex - 1);
      } else if (
        e.key === "ArrowLeft" &&
        currentEditionIndex < editions.length - 1
      ) {
        e.preventDefault();
        changeEdition(currentEditionIndex + 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentEditionIndex, editions]);

  // ✅ Swipe handlers
  const swipeHandlers = useSwipeable({
    onSwipedLeft: () => {
      if (currentEditionIndex > 0) {
        changeEdition(currentEditionIndex - 1);
      }
    },
    onSwipedRight: () => {
      if (currentEditionIndex < editions.length - 1) {
        changeEdition(currentEditionIndex + 1);
      }
    },
    trackMouse: true,
    preventScrollOnSwipe: true,
  });

  // Búsqueda del picker: por número (startsWith) o por título (includes).
  // highlightedIndex indexa esta lista filtrada, no `editions`.
  const pickerQuery = pickerValue.trim().toLowerCase();

  // Al abrirlo (o al borrar la búsqueda), la lista se para en el dossier actual,
  // con los vecinos a la vista. Mueve sólo la lista, no la página.
  useEffect(() => {
    const list = listRef.current;
    if (!showNumberPicker || !list) return;
    if (pickerQuery) {
      list.scrollTop = 0; // resultados: desde el primero
      return;
    }
    setHighlightedIndex(currentEditionIndex);
    const item = list.querySelector(`[data-idx="${currentEditionIndex}"]`);
    if (!item) return;
    const offset =
      item.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTop += offset - (list.clientHeight - item.offsetHeight) / 2;
  }, [showNumberPicker, pickerQuery, currentEditionIndex]);

  const filteredEditions = editions
    .map((ed, originalIdx) => ({ ed, originalIdx }))
    .filter(({ ed }) => {
      if (!pickerQuery) return true;
      const num = String(ed.number ?? "");
      const title =
        (locale === "es" && ed.titleES ? ed.titleES : ed.title) || "";
      return (
        num.startsWith(pickerQuery) ||
        title.toLowerCase().includes(pickerQuery)
      );
    });

  // Reserva el alto mientras llegan los dossiers, así los carruseles de abajo no
  // aparecen primero arriba de todo y después saltan.
  if (!currentEdition && !editionsLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <IlaLoader />
      </div>
    );
  }

  // Nube del Heft (filtra los artículos). Va al pie de la portada o, con
  // "Editorial und Inhalt" abierto, en el hueco que deja la fila de abajo.
  const renderCloud = (extraClass = "") => (
    <div
      ref={cloudRef}
      className={`hidden lg:block leading-loose text-justify scroll-mt-28 ${switchingClass} ${extraClass}`}
    >
      {/* Lead-in de la nube: "ila {número}" con la fuente del logo.
          Si hay un filtro por tag activo, funciona como reset (vuelve
          a mostrar todos los artículos del dossier). */}
      {shownEdition?.number && (
        <>
          <button
            type="button"
            onClick={() => activeTag && setActiveTag(null)}
            disabled={!activeTag}
            title={
              activeTag
                ? locale === "de"
                  ? "Filter zurücksetzen – alle Artikel anzeigen"
                  : "Quitar filtro – ver todos los artículos"
                : undefined
            }
            className={`inline-block align-baseline font-bold text-[#BD0E0D] text-[1.875em] leading-none mr-1 ${
              activeTag
                ? "cursor-pointer hover:underline decoration-2 underline-offset-2"
                : "cursor-default"
            }`}
          >
            <span className="font-futura">ila</span>{" "}
            {shownEdition.number}
          </button>{" "}
        </>
      )}
      {cloud.map((e, i) => {
        const isHighlighted = highlightedType === e.type;
        return (
          <Fragment key={`flow-${e.type}-${e.id}`}>
            <button
              type="button"
              onClick={() => handleTagClick(e)}
              title={cloudName(e)}
              className={`inline-block align-baseline font-bold transition-colors duration-300 ${
                isHighlighted
                  ? "bg-[#BD0E0D] text-white px-1.5 rounded-none ring-2 ring-[#BD0E0D]/40"
                  : isTagActive(e)
                    ? "text-[#BD0E0D] underline decoration-2 underline-offset-2"
                    : i % 2 === 0
                      ? "text-[#BD0E0D] hover:text-gray-800 dark:hover:text-gray-200"
                      : "text-gray-700 dark:text-gray-300 hover:text-[#BD0E0D] dark:hover:text-[#BD0E0D]"
              } ${cloudSize(e.weight)}`}
            >
              {cloudName(e)}
            </button>{" "}
          </Fragment>
        );
      })}
    </div>
  );

  return (
    <>
      <div className="w-full max-w-[1800px] mx-auto px-0 sm:px-6 lg:px-4 pb-4 lg:pb-16">
        {currentEdition && (
          <div className="relative flex flex-col gap-6 lg:gap-10">
            {/* El dossier entero (barra + franjas 1 y 2) va enmarcado por un
                "lomo": línea roja que baja del header por la izquierda y cierra
                abajo en "Alle N Beiträge der ila N". Solo escritorio. */}
            {/* En el móvil, el dossier (selector, tapa, botones y sus artículos)
                va sobre una superficie gris propia, pegada al header (-mt-3
                come el hueco que deja el relleno de la página): se lee como una
                unidad, y las novedades de abajo quedan afuera, sobre blanco. */}
            <div className="relative -mt-3 flex flex-col gap-6 bg-gray-100 pb-6 pt-3 dark:bg-gray-900 lg:mt-0 lg:gap-10 lg:bg-transparent lg:p-0 dark:lg:bg-transparent">
            {!loading && currentEdition && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -left-3 top-0 bottom-4 hidden w-0.5 bg-[#BD0E0D] lg:block"
              />
            )}
            {/* Cabecera del dossier. En el móvil es solo el chip "ila N ▾", que flota
                sobre la columna de la tapa: así el título y las acciones suben al
                lado y aprovechan ese renglón (la fecha pasa a los datos del Heft). Desde xl todo en una línea de alto fijo:
                número con sus flechas, título, fecha y datos. En lg
                no entra: la fecha y los datos bajan a una segunda línea. */}
            <div ref={dossierBarRef} className="absolute inset-x-3 top-3 z-40 lg:relative lg:inset-x-auto lg:top-auto lg:z-auto lg:w-full lg:-mb-8" aria-busy={isSwitching}>
            {isSwitching && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-[#BD0E0D]/20 lg:bottom-0 lg:top-auto animate-[fadeIn_200ms_ease-out_200ms_both]"
              >
                <div className="dossier-progress h-full w-1/3 bg-[#BD0E0D]" />
              </div>
            )}
            <div className="flex items-start w-full lg:min-h-[58px] lg:flex-wrap lg:items-center xl:flex-nowrap lg:border-t-2 lg:border-t-[#BD0E0D] lg:border-b lg:border-b-gray-200 dark:lg:border-b-gray-700">
              {/* En escritorio el bloque rojo cuelga del header y termina en la
                  línea de base del título. La flecha izquierda se estira 12 px
                  hacia afuera (-ml-3) y 2 px hacia arriba, tapando el hueco que deja
                  el filete de la fila: de su borde baja el lomo rojo del dossier.
                  Las dos flechas miden lo mismo (52 px).
                  Alto: 39 px desde el filete rojo de 2 px (la línea de base del
                  título cae a 40,5 px del borde de la fila). Si cambia el alto
                  o el tamaño del título, revisar este alto. */}
              <div className="shrink-0 flex flex-col gap-1 lg:relative lg:self-start">
                <div className="flex items-center gap-1 lg:gap-px leading-none">
                      {/* Dossier anterior (en el móvil, a los lados de la portada) */}
                      <button
                        type="button"
                        data-dossier-arrow
                        onClick={(e) => handleArrowClick(e, 1)}
                        disabled={!editions[currentEditionIndex + 1]}
                        aria-label={`ila ${editions[currentEditionIndex + 1]?.number ?? ""}`}
                        title={
                          editions[currentEditionIndex + 1]
                            ? `ila ${editions[currentEditionIndex + 1].number} – ${
                                (locale === "es" && editions[currentEditionIndex + 1].titleES) ||
                                editions[currentEditionIndex + 1].title
                              }`
                            : undefined
                        }
                        className="hidden lg:-ml-3 lg:-mt-0.5 lg:flex h-[39px] lg:h-[41px] w-[52px] items-center justify-center bg-[#BD0E0D] text-white transition-colors enabled:hover:bg-[#a50c0b] disabled:cursor-default disabled:text-white/30"
                      >
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7" />
                        </svg>
                      </button>
                      <button
                        ref={toggleButtonRef}
                        type="button"
                        className="hidden lg:inline-flex items-center gap-2 font-futura font-bold text-[2.25rem] tabular-nums leading-none bg-[#BD0E0D] text-white lg:h-[39px] lg:px-4 hover:bg-[#a50c0b] transition-colors"
                        title="Cambiar dossier (Enter para ir)"
                        onClick={() => {
                          setShowNumberPicker((v) => !v);
                          setPickerValue("");
                          focusInputSoon();
                        }}
                      >
                        {/* En escritorio el logo del header ya dice "ila" (el número
                            cuelga debajo). En el móvil el selector va al lado de la tapa. */}
                        <span className="sr-only">ila </span>
                        {currentEdition.number}
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className={`transition-transform duration-200 ${
                            showNumberPicker ? "rotate-180" : ""
                          }`}
                        >
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </button>
                      {/* Dossier siguiente (en el móvil, a los lados de la portada) */}
                      <button
                        type="button"
                        data-dossier-arrow
                        onClick={(e) => handleArrowClick(e, -1)}
                        disabled={!editions[currentEditionIndex - 1]}
                        aria-label={`ila ${editions[currentEditionIndex - 1]?.number ?? ""}`}
                        title={
                          editions[currentEditionIndex - 1]
                            ? `ila ${editions[currentEditionIndex - 1].number} – ${
                                (locale === "es" && editions[currentEditionIndex - 1].titleES) ||
                                editions[currentEditionIndex - 1].title
                              }`
                            : undefined
                        }
                        className="hidden lg:flex h-[39px] w-[52px] items-center justify-center bg-[#BD0E0D] text-white transition-colors enabled:hover:bg-[#a50c0b] disabled:cursor-default disabled:text-white/30"
                      >
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                </div>

                      {showNumberPicker && (
                        <div
                          ref={popoverRef}
                          className="absolute z-30 top-12 inset-x-0 lg:inset-x-auto lg:top-full lg:mt-1 lg:left-0 lg:w-72 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 border-t-2 border-t-[#BD0E0D] rounded-none shadow-xl"
                        >
                          {/* Cabecera */}
                          <div className="px-3 pt-3 pb-2">
                            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-gray-500 dark:text-gray-400">
                              {t("pickerLabel")}
                            </span>
                          </div>

                          {/* Input de búsqueda (número o título) */}
                          <div className="px-3 pb-2">
                            <input
                              ref={inputRef}
                              type="text"
                              value={pickerValue}
                              className="w-full rounded-none border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 px-2.5 py-1.5 text-sm focus:outline-none focus:border-[#BD0E0D] focus:ring-1 focus:ring-[#BD0E0D]"
                              placeholder={t("pickerPlaceholder")}
                              onChange={(e) => {
                                setPickerValue(e.target.value);
                                setHighlightedIndex(0);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  const sel =
                                    highlightedIndex != null
                                      ? filteredEditions[highlightedIndex]
                                      : null;
                                  if (sel) {
                                    changeEdition(sel.originalIdx);
                                    setShowNumberPicker(false);
                                  }
                                } else if (e.key === "ArrowDown") {
                                  e.preventDefault();
                                  setHighlightedIndex((i) => {
                                    const next = Math.min(
                                      (i ?? -1) + 1,
                                      filteredEditions.length - 1,
                                    );
                                    const el = listRef.current?.querySelector(
                                      `[data-idx="${next}"]`,
                                    );
                                    el?.scrollIntoView({ block: "nearest" });
                                    return next;
                                  });
                                } else if (e.key === "ArrowUp") {
                                  e.preventDefault();
                                  setHighlightedIndex((i) => {
                                    const next = Math.max(
                                      (i ?? filteredEditions.length) - 1,
                                      0,
                                    );
                                    const el = listRef.current?.querySelector(
                                      `[data-idx="${next}"]`,
                                    );
                                    el?.scrollIntoView({ block: "nearest" });
                                    return next;
                                  });
                                } else if (e.key === "Escape") {
                                  setShowNumberPicker(false);
                                }
                              }}
                            />
                          </div>

                          {/* Lista filtrada */}
                          <div
                            ref={listRef}
                            className="max-h-56 overflow-auto border-t border-gray-100 dark:border-gray-800"
                          >
                            {filteredEditions.length === 0 ? (
                              <p className="px-3 py-4 text-sm text-gray-500 dark:text-gray-400 text-center">
                                {t("pickerNoResults")}
                              </p>
                            ) : (
                              filteredEditions.map(({ ed, originalIdx }, idx) => {
                                const isActive =
                                  originalIdx === currentEditionIndex;
                                const isHighlighted = idx === highlightedIndex;
                                const edTitle =
                                  locale === "es" && ed.titleES
                                    ? ed.titleES
                                    : ed.title;

                                return (
                                  <button
                                    key={ed.id}
                                    type="button"
                                    data-idx={idx}
                                    className={[
                                      "w-full flex items-baseline gap-2 text-left px-3 py-2 text-sm border-l-2 transition-colors",
                                      isHighlighted
                                        ? "bg-[#BD0E0D]/10 dark:bg-gray-800 border-[#BD0E0D]"
                                        : isActive
                                          ? "bg-gray-50 dark:bg-gray-800/60 border-[#BD0E0D]/40"
                                          : "border-transparent hover:bg-gray-50 dark:hover:bg-gray-800",
                                    ].join(" ")}
                                    onClick={() => {
                                      changeEdition(originalIdx);
                                      setShowNumberPicker(false);
                                    }}
                                    title={edTitle || undefined}
                                    onMouseEnter={() =>
                                      setHighlightedIndex(idx)
                                    }
                                  >
                                    <span className="font-futura font-bold text-[#BD0E0D] shrink-0 min-w-[2.25rem] tabular-nums">
                                      <span className="sr-only">ila </span>
                                      {ed.number}
                                    </span>
                                    <span className="min-w-0 truncate text-gray-700 dark:text-gray-300">
                                      {edTitle}
                                    </span>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}
              </div>
              <div className="hidden lg:flex lg:h-14 flex-1 min-w-0 flex-col justify-center">
                {/* Título y fecha en un renglón (en el móvil van al lado de la
                    portada). En escritorio va pegado al selector y sigue en el
                    mismo renglón: fecha y datos del Heft, sobre una línea de base
                    común (items-baseline).
                    El 90 % de los títulos tiene menos de 28 letras:
                    van grandes; los largos, un poco menos, sin pasar a dos
                    renglones. Mes abreviado, año completo ("Feb. 2026"):
                    "Feb 26" se lee como día y en 50 años de archivo es ambiguo. */}
                <div className="hidden lg:flex min-w-0 pl-6">
                  <div className="flex min-w-0 flex-1 items-baseline gap-3">
                  <h2
                    lang={locale}
                    title={dossierTitle}
                    className={`min-w-0 truncate font-oswald font-semibold leading-tight text-[#BD0E0D] ${
                      dossierTitle.length > 28
                        ? "text-[1.6rem] 2xl:text-[1.85rem]"
                        : "text-[2rem] 2xl:text-[2.3rem]"
                    }`}
                  >
                    {dossierTitle}
                  </h2>
                  {/* "Jamaika / Dez. 2026": la fecha como parte del renglón
                      editorial, con la barra en gris claro. */}
                  {currentEdition.datePublished && (
                    <p className="shrink-0 whitespace-nowrap font-oswald text-[1.3rem] font-semibold leading-tight text-gray-700 2xl:text-[1.5rem] dark:text-gray-300">
                      <span
                        aria-hidden="true"
                        className="mr-3 font-normal text-gray-300 dark:text-gray-600"
                      >
                        /
                      </span>
                      {new Date(currentEdition.datePublished)
                        .toLocaleDateString(
                          locale === "es" ? "es-ES" : "de-DE",
                          { month: "short", year: "numeric", timeZone: "UTC" },
                        )
                        .replace(/^\w/, (c) => c.toUpperCase())}
                    </p>
                  )}
                  {/* Datos del Heft en el mismo renglón, tras otra barra. Si no
                      entran, los últimos (Regionen, Themen…) bajan a un segundo
                      renglón y useHideWrapped los oculta del todo: el título y
                      la fecha nunca se cortan por los datos. */}
                  {!loading &&
                    articles.length > 0 &&
                    (() => {
                    const esCount = articles.filter(
                      (a) => a.translationStatus === "approved",
                    ).length;
                    const authorCount = new Set(
                      articles.flatMap((a) =>
                        (a.authors || []).map((au) => au.id),
                      ),
                    ).size;
                    const regionCount = new Set(
                      articles.flatMap((a) =>
                        (a.regions || []).map((r) => r.id),
                      ),
                    ).size;
                    const topicCount = new Set(
                      articles.flatMap((a) =>
                        (a.topics || []).map((tp) => tp.id),
                      ),
                    ).size;
                    const stats = [
                      {
                        value: articles.length,
                        label: locale === "de" ? "Beiträge" : "Artículos",
                        href: `/${locale}/editions/${shownEdition.id}`,
                      },
                      {
                        value: esCount,
                        label: locale === "de" ? "auf Spanisch" : "en español",
                        accent: true,
                        href: `/es/editions/${shownEdition.id}/es`,
                      },
                      {
                        value: authorCount,
                        label: locale === "de" ? "Autor*innen" : "Autorías",
                        scrollType: "authors",
                      },
                      {
                        value: topicCount,
                        label: locale === "de" ? "Themen" : "Temas",
                        scrollType: "topics",
                      },
                      {
                        value: regionCount,
                        label: locale === "de" ? "Regionen" : "Regiones",
                        scrollType: "regions",
                      },
                      // "0 auf Spanisch" sería un enlace a nada
                    ].filter((st) => st.value > 0);
                      return (
                        <div
                          ref={hideWrappedRef}
                          className={`flex h-9 min-w-0 flex-1 flex-wrap items-baseline overflow-hidden ${switchingClass}`}
                        >
                          <span
                            aria-hidden="true"
                            className="mr-3 font-oswald text-[1.3rem] font-normal leading-tight text-gray-300 2xl:text-[1.5rem] dark:text-gray-600"
                          >
                            /
                          </span>
                          {stats.map((s, i) => {
                            const cls = `group/stat flex items-baseline gap-1.5 whitespace-nowrap px-3 ${
                              i === 0
                                ? "pl-0"
                                : "border-l border-gray-200 dark:border-gray-700"
                            }`;
                            const inner = (
                              <>
                                <span
                                  className={`font-futura text-base font-extrabold leading-none ${
                                    s.accent
                                      ? "text-[#BD0E0D]"
                                      : "text-gray-900 dark:text-gray-100"
                                  }`}
                                >
                                  {s.value}
                                </span>
                                <span className="text-[13px] leading-tight text-gray-600 group-hover/stat:text-[#BD0E0D] group-hover/stat:underline dark:text-gray-300">
                                  {s.label}
                                </span>
                              </>
                            );
                            if (s.href) {
                              return (
                                <Link key={s.label} href={s.href} className={cls}>
                                  {inner}
                                </Link>
                              );
                            }
                            return (
                              <button
                                key={s.label}
                                type="button"
                                onClick={() => handleStatScroll(s.scrollType)}
                                className={cls}
                              >
                                {inner}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>

            </div>
            </div>

            {/* FRANJA 1 — portada + principal + compactos. La columna derecha se
                estira al alto de la portada. */}
            <div
              ref={resultsRef}
              className="w-full scroll-mt-24 lg:scroll-mt-[215px] lg:grid lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[380px_minmax(0,1fr)] 2xl:grid-cols-[440px_minmax(0,1fr)] lg:gap-8"
            >
            <div className="relative w-full flex items-start justify-center">
              {/* Móvil: módulo compacto de portal (tapa a la izquierda, título y
                  acciones a la derecha), así al cambiar de Heft los artículos de
                  abajo quedan en la primera pantalla y se ve que cambian. En
                  escritorio la grilla no aplica: lg:flex en columna, con order. */}
              <div {...swipeHandlers} className="grid w-full max-w-xl grid-cols-[minmax(0,46%)_minmax(0,1fr)] grid-rows-[auto_auto_1fr_auto] items-start gap-x-4 px-3 pt-0 lg:flex lg:max-w-none lg:flex-col lg:items-center lg:gap-4 lg:p-0">
                <div className="order-2 col-start-2 row-start-1 w-full pr-1.5 text-left lg:hidden">
                  {/* Selector del Heft (móvil): "498 Sept. 2026 ▾", encima del
                      título y sin "ila" (ya está en el logo y en la tapa). La fecha
                      vive acá (no se repite en los datos). Abre el mismo buscador
                      que en escritorio, a todo el ancho debajo. */}
                  <button
                    ref={mobileToggleRef}
                    type="button"
                    aria-label={`${t("pickerLabel")} – ila ${currentEdition.number}`}
                    aria-expanded={showNumberPicker}
                    onClick={() => {
                      setShowNumberPicker((v) => !v);
                      setPickerValue("");
                      focusInputSoon();
                    }}
                    className="relative mb-2 flex h-12 w-full items-center justify-center bg-[#BD0E0D] pl-2 pr-6 text-white active:bg-[#a50c0b] min-[380px]:pl-3 min-[380px]:pr-7"
                  >
                    {/* Número grande y, a su lado, la fecha en dos renglones
                        ("SEPT." / "2026"), centrados en el recuadro; la flechita
                        queda fija a la derecha. */}
                    <span className="flex min-w-0 items-center gap-1.5 min-[380px]:gap-2">
                      <span className="shrink-0 font-futura text-[1.9rem] font-extrabold leading-[0.8] tabular-nums min-[380px]:text-[2.1rem]">
                        <span className="sr-only">{t("numberShort")} </span>
                        {currentEdition.number}
                      </span>
                      {currentEdition.datePublished && (
                        <span className="flex min-w-0 flex-col border-l border-white/40 pl-1.5 text-left leading-[1.15] min-[380px]:pl-2">
                          <span className="truncate text-[11px] font-bold uppercase tracking-[0.06em] text-white min-[380px]:text-[12px]">
                            {new Date(currentEdition.datePublished)
                              .toLocaleDateString(locale === "es" ? "es-ES" : "de-DE", {
                                month: "short",
                                year: "numeric",
                                timeZone: "UTC",
                              })
                              // Solo el mes, con la abreviatura de la fecha
                              // completa ("Sept.", no "Sep")
                              .replace(/\s*\d{4}$/, "")
                              .replace(/^\w/, (c) => c.toUpperCase())}
                          </span>
                          <span className="text-[12px] font-medium text-white/80 tabular-nums min-[380px]:text-[13px]">
                            {new Date(currentEdition.datePublished).getUTCFullYear()}
                          </span>
                        </span>
                      )}
                    </span>
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className={`absolute right-1.5 top-1/2 -mt-2 shrink-0 transition-transform duration-200 min-[380px]:right-2 ${
                        showNumberPicker ? "rotate-180" : ""
                      }`}
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>
                  {/* break-words + hyphens-auto: títulos de una sola palabra larga (p. ej. "Versicherheitlichung") no deben desbordar el viewport con fuente del sistema agrandada */}
                  <div
                    lang={locale}
                    className={`font-oswald font-semibold text-[#BD0E0D] dark:text-[#BD0E0D]/80 leading-[1.05] line-clamp-3 text-balance break-words hyphens-auto ${
                      // Grande para llenar la columna junto a la tapa; los
                      // títulos largos, algo menos para no pasar de 3 renglones.
                      dossierTitle.length > 24
                        ? "text-[1.6rem] min-[400px]:text-[1.75rem] md:text-[2rem]"
                        : "text-[1.9rem] min-[400px]:text-[2.05rem] md:text-[2.5rem]"
                    }`}
                  >
                    {locale === "es" && currentEdition.titleES
                      ? currentEdition.titleES
                      : currentEdition.title}
                  </div>
                </div>

                {/* Móvil: fecha y datos del Heft, entre "Editorial und Inhalt" y los botones.
                    Compacto a propósito: la columna no debe pasar el alto de la tapa,
                    así el botón del Digital-Abo termina a la par del pie de la tapa
                    (la fila 1fr absorbe lo que sobra). Por eso solo dos datos.
                    Cambian con los artículos de abajo (mismo atenuado). */}
                <ul
                  aria-busy={loading}
                  className={`col-start-2 row-start-3 mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] leading-tight text-gray-600 lg:hidden dark:text-gray-300 ${switchingClass}`}
                >
                  {mobileStats.length > 0
                    ? mobileStats.map((st) => (
                        <li key={st.key}>
                          <Link
                            href={st.href}
                            className="underline decoration-gray-300 decoration-1 underline-offset-[3px] active:opacity-70 dark:decoration-gray-600"
                          >
                            {t.rich(st.key, {
                              count: st.count,
                              n: (chunks) => (
                                <span
                                  className={`font-futura text-[15px] font-extrabold ${
                                    st.accent
                                      ? "text-[#BD0E0D]"
                                      : "text-gray-900 dark:text-gray-100"
                                  }`}
                                >
                                  {chunks}
                                </span>
                              ),
                            })}
                          </Link>
                        </li>
                      ))
                    : [0, 1].map((i) => (
                        <li
                          key={i}
                          aria-hidden="true"
                          className="mt-0.5 h-3.5 w-16 animate-pulse bg-gray-100 motion-reduce:animate-none dark:bg-gray-800"
                        />
                      ))}
                </ul>

                {/* Leer el dossier. En el móvil, debajo del título; en escritorio,
                    debajo de la tapa, para que ésta arranque a la altura de la foto
                    del artículo principal. */}
                <Link
                  href={`/${locale}/editions/${currentEdition.id}`}
                  aria-expanded={showInhalt || undefined}
                  onMouseEnter={() => prefetchInhalt(currentEdition.id)}
                  onFocus={() => prefetchInhalt(currentEdition.id)}
                  onClick={(e) => {
                    // Escritorio, clic normal: se abre en el lugar. Con ⌘/Ctrl
                    // o en el móvil, la página del dossier como siempre.
                    if (
                      e.metaKey ||
                      e.ctrlKey ||
                      e.shiftKey ||
                      e.button !== 0 ||
                      !window.matchMedia("(min-width: 1024px)").matches
                    )
                      return;
                    e.preventDefault();
                    if (showInhalt) closeInhalt();
                    else openInhalt();
                  }}
                  className="group/read order-2 col-start-2 row-start-2 inline-flex min-h-10 items-center justify-self-start text-[15px] font-bold leading-tight text-gray-900 underline decoration-[#BD0E0D] decoration-2 underline-offset-[5px] transition-colors hover:text-[#BD0E0D] active:opacity-70 lg:order-4 lg:mx-auto lg:mb-0 lg:-mt-2 lg:flex lg:min-h-11 lg:w-full lg:justify-between lg:border-b lg:border-gray-200 lg:text-[14px] lg:no-underline xl:text-[15px] dark:text-gray-100 dark:lg:border-gray-700"
                >
                  {t("editorialButton")}
                  {/* En el móvil, sin flecha: el subrayado rojo ya dice "link" */}
                  <span
                    aria-hidden="true"
                    className="hidden text-[#BD0E0D] transition-transform group-hover/read:translate-x-1 lg:inline"
                  >
                    →
                  </span>
                </Link>

                <div
                  className="relative order-3 col-start-1 row-span-3 row-start-1 flex h-auto w-full items-start justify-center lg:min-h-[320px]"
                >
                  {/* Navegación mobile — las flechas rojas de los carruseles, en los dos
                      márgenes de la página: enmarcan todo el módulo del dossier
                      (tapa + datos + botones), no solo la tapa. La derecha se
                      ubica desde la tapa: ésta mide el 46 % de la grilla, así que
                      100%/0.46 es el borde derecho de la grilla (cae en su px-3). */}
                  {currentEditionIndex < editions.length - 1 && (
                    <button
                      type="button"
                      data-dossier-arrow
                      onClick={(e) => handleArrowClick(e, 1)}
                      aria-label={`ila ${editions[currentEditionIndex + 1].number}`}
                      className={`${ARROW_BTN} right-full mr-px justify-end before:left-0 ${showNumberPicker ? "hidden" : ""}`}
                    >
                      <span aria-hidden="true" className="h-0 w-0 border-y-[25px] border-r-[10px] border-y-transparent border-r-[#d13120]" />
                    </button>
                  )}
                  {currentEditionIndex > 0 && (
                    <button
                      type="button"
                      data-dossier-arrow
                      onClick={(e) => handleArrowClick(e, -1)}
                      aria-label={`ila ${editions[currentEditionIndex - 1].number}`}
                      className={`${ARROW_BTN} left-[calc(100%/0.46)] justify-start before:right-0 ${showNumberPicker ? "hidden" : ""}`}
                    >
                      <span aria-hidden="true" className="h-0 w-0 border-y-[25px] border-l-[10px] border-y-transparent border-l-[#d13120]" />
                    </button>
                  )}

                  <Link
                    href={`/${locale}/editions/${currentEdition.id}`}
                    className="relative z-20 mx-auto block w-full"
                  >
                    <DossierCover edition={currentEdition} sizes={COVER_SIZES} />
                  </Link>

                </div>

                {(currentEdition.regions?.length > 0 ||
                  currentEdition.topics?.length > 0) && (
                  <div className="order-6 col-span-2 row-start-5 mx-auto hidden w-full lg:block lg:max-w-none">
                    <EntityBadges
                      regions={currentEdition.regions.map((region) => ({
                        ...region,
                        count: editionsCount.regions?.[region.id] || 0,
                      }))}
                      topics={currentEdition.topics.map((topic) => ({
                        ...topic,
                        count: editionsCount.topics?.[topic.id] || 0,
                      }))}
                      entityType="editions"
                      context="editions"
                      locale={locale}
                    />
                  </div>
                )}

                {/* Debajo de la tapa, las dos formas de tenerlo: Heft o digital.
                    Botones llenos a propósito: son las acciones que importan
                    (comprar el Heft, suscribirse). Rojo = marca/Heft, verde = Digital-Abo. */}
                <div className="order-4 col-span-2 col-start-1 row-start-4 mt-3 flex w-full flex-row gap-2 whitespace-nowrap text-[14px] font-bold leading-tight lg:-mt-1 xl:text-[15px]">
                  {currentEdition.isAvailableToOrder && (
                    <button
                      type="button"
                      onClick={handleAddToCart}
                      className="flex min-h-10 flex-1 items-center justify-center gap-2 bg-[#BD0E0D] lg:min-h-11 px-3 text-white shadow-sm transition-colors hover:bg-[#a50c0b] active:scale-[0.98]"
                    >
                      <span className="relative shrink-0">
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          {justAdded ? (
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                          ) : (
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                          )}
                        </svg>
                        {!justAdded &&
                          isInCart(
                            currentEdition.id,
                            currentEdition.isSpecialOffer ? "offer" : "normal",
                          ) && (
                            <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-white ring-2 ring-[#BD0E0D]" />
                          )}
                      </span>
                      <span role="status">
                        {justAdded
                          ? t("addedToCart").replace(/^✓\s*/, "")
                          : t("orderButton")}
                      </span>
                    </button>
                  )}

                  <Link
                    ref={digiAboRef}
                    href={`/${locale}/order/digital-abo`}
                    onClick={() => trackAboClick(ABO_PLACES.dossier)}
                    className="group/digi flex min-h-10 flex-1 items-center lg:min-h-11 justify-center gap-2 bg-gradient-to-br from-[#557a4c] to-[#46663f] px-3 text-white shadow-sm transition-colors hover:from-[#46663f] hover:to-[#2c4327] active:scale-[0.98] lg:flex-1"
                  >
                    <svg className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                    {t("digitalAboButton")}
                    <span
                      aria-hidden="true"
                      className="transition-transform group-hover/digi:translate-x-1"
                    >
                      →
                    </span>
                  </Link>
                </div>

                {/* Editorial abierto: más artículos debajo de la tapa */}
                {inhaltSplit && (
                  <div
                    ref={inhalt.leftRef}
                    className="hidden w-full flex-col gap-4 border-t border-gray-200 pt-4 lg:order-last lg:flex dark:border-gray-700"
                  >
                    {inhaltSplit.left.map(renderInhaltItem)}
                  </div>
                )}
              </div>
            </div>

            <div
              key={`${shownEdition.id}-${loading}`}
              className={`w-full min-w-0 mt-3 lg:mt-0 ${switchingClass}`}
            >
            <div className="flex h-full flex-col gap-4 dossier-in">
              {/* Chip de filtro activo por tag */}
              {!loading && activeTag && (
                <div className="hidden lg:flex items-center gap-2 text-sm">
                  <span className="text-gray-500 dark:text-gray-400">
                    {locale === "de" ? "Gefiltert nach:" : "Filtrando por:"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTag(null)}
                    className="inline-flex items-center gap-1.5 bg-[#BD0E0D] text-white px-2.5 py-1 font-semibold hover:bg-[#a50c0b] transition-colors"
                  >
                    {activeTag.name}
                    <span aria-hidden="true" className="text-base leading-none">
                      ×
                    </span>
                  </button>
                  <span className="text-gray-400 dark:text-gray-500">
                    {tagFilteredArticles.length}{" "}
                    {locale === "de"
                      ? tagFilteredArticles.length === 1
                        ? "Beitrag"
                        : "Beiträge"
                      : tagFilteredArticles.length === 1
                        ? "artículo"
                        : "artículos"}
                  </span>
                </div>
              )}

              {/* El dossier no tiene ningún artículo cargado, en ningún idioma */}
              {/* Escritorio: "Editorial und Inhalt" abierto en el lugar */}
              {showInhalt ? (
                <div className="hidden lg:flex flex-1 flex-col">
                  <DossierInhaltPanel
                    editionId={shownEdition.id}
                    locale={locale}
                    onClose={closeInhalt}
                    centerRef={inhalt.centerRef}
                    onLoaded={onInhaltLoaded}
                    aside={
                      <div
                        ref={inhalt.rightRef}
                        className="flex min-w-0 flex-col gap-4"
                      >
                        {inhaltSplit.right.map(renderInhaltItem)}
                      </div>
                    }
                  />
                </div>
              ) : dossier?.failed ? (
                <div
                  role="alert"
                  className="flex min-h-[200px] flex-1 flex-col items-center justify-center gap-3 text-center text-gray-600 dark:text-gray-400"
                >
                  <p>{t("dossierLoadError")}</p>
                  <button
                    type="button"
                    onClick={() => setRetries((n) => n + 1)}
                    className="min-h-11 font-bold text-[#BD0E0D] underline underline-offset-2 hover:text-[#8f0a09]"
                  >
                    {t("dossierLoadRetry")}
                  </button>
                </div>
              ) : !loading && articles.length === 0 ? (
                <ArticlesPending
                  edition={shownEdition}
                  detail={dossier.pending?.detail}
                  related={dossier.pending?.related}
                />
              ) : (
              <>
              {/* Desktop: principal + compactos */}
              <div className="hidden lg:flex flex-1 flex-col">
                {loading ? (
                  <div className="flex flex-1 items-center justify-center min-h-[400px]">
                    <IlaLoader />
                  </div>
                ) : heroArticles.length > 0 ? (
                  <div
                    className={`grid flex-1 gap-6 xl:gap-8 ${
                      heroArticles.length > 2
                        ? "grid-cols-[1.35fr_1fr]"
                        : heroArticles.length === 2
                          ? "grid-cols-2"
                          : ""
                    }`}
                  >
                    <LeadArticleCard
                      key={heroArticles[0].id}
                      article={heroArticles[0]}
                    />
                    {/* Con 2, dos iguales: una compacta sola se estiraría a lo alto */}
                    {heroArticles.length === 2 && (
                      <LeadArticleCard
                        key={heroArticles[1].id}
                        article={heroArticles[1]}
                      />
                    )}
                    {heroArticles.length > 2 && (
                      <div className="flex min-w-0 flex-col gap-4">
                        {heroArticles.slice(1).map((article) => (
                          <CompactArticleCard
                            key={article.id}
                            article={article}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                ) : locale === "es" ? (
                  <NoArticlesAvailable edition={shownEdition} />
                ) : (
                  <p className="flex flex-1 items-center justify-center text-gray-500 dark:text-gray-400">
                    {t("noArticlesInEdition")}
                  </p>
                )}
              </div>

              {/* Mobile */}
              <div className="block lg:hidden w-full">
                {loading && mobileArticles.length === 0 ? (
                  <div className="flex items-center justify-center min-h-[480px]">
                    <IlaLoader />
                  </div>
                ) : mobileArticles.length > 0 ? (
                  <>
                    {/* Dentro de la superficie del dossier: un renglón liviano
                        que dice qué son estas tarjetas (no un título de sección
                        nueva, que repetía número y fecha del selector). */}
                    <div className="mb-2 flex items-baseline justify-between px-4">
                      <span className="text-[13px] font-bold uppercase tracking-[0.08em] text-gray-700 dark:text-gray-300">
                        {t("inThisIssue")}
                      </span>
                      <span className="text-xs font-bold text-[#BD0E0D] tabular-nums">
                        {mobileSlideIndex + 1} / {mobileArticles.length}
                      </span>
                    </div>
                    {/* Flechas en el margen, fuera de la tarjeta (si no, pisaban
                        las etiquetas): 16 px más afuera que el default.
                        Teléfono: sin flechas; la tarjeta siguiente asoma a la
                        derecha (la lista de slick desborda su caja y recorta
                        este contenedor) y useSwipeHint invita a deslizar. */}
                    <div
                      ref={swipeHintRef}
                      className="relative px-4 max-md:overflow-hidden max-md:pr-[13%] max-md:[&_.slick-list]:!overflow-visible max-md:[&_.left-arrow]:!hidden max-md:[&_.right-arrow]:!hidden [&_.slick-track]:!flex [&_.slick-slide]:!h-auto [&_.slick-slide>div]:h-full [&_.left-arrow]:!-left-4 [&_.right-arrow]:!-right-4"
                    >
                      <Slider key={shownEdition.id} {...mobileCarouselSettings}>
                        {mobileArticles.map((article) => (
                          <div key={article.id} className="h-full w-full pr-3 md:px-2">
                            {hasImage(article) ? (
                              <MiniArticleCardGrid
                                article={article}
                                maxBadges={3}
                                surface
                              />
                            ) : (
                              <TextArticleCard
                                article={article}
                                className="px-6"
                              />
                            )}
                          </div>
                        ))}
                      </Slider>
                    </div>
                  </>
                ) : (
                  <div className="bg-gray-50 dark:bg-gray-800 border-l-4 border-[#BD0E0D] rounded-r-lg shadow-md my-6 overflow-hidden">
                    <div className="p-6">
                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0">
                          <div className="w-12 h-12 bg-[#BD0E0D]/10 dark:bg-[#BD0E0D]/30 rounded-full flex items-center justify-center">
                            <svg
                              className="w-6 h-6 text-[#BD0E0D]"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                              />
                            </svg>
                          </div>
                        </div>
                        <div className="flex-1">
                          <h3 className="text-gray-800 dark:text-gray-200 font-bold text-lg mb-2">
                            {t("noArticlesInEdition")}
                          </h3>
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <svg
                              className="w-5 h-5 animate-spin text-[#BD0E0D]"
                              fill="none"
                              viewBox="0 0 24 24"
                            >
                              <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                              ></circle>
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                              ></path>
                            </svg>
                            <p className="text-sm">{t("translatorsWorking")}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="bg-[#BD0E0D]/5 dark:bg-[#BD0E0D]/10 px-6 py-3 border-t border-[#BD0E0D]/10 dark:border-[#BD0E0D]/30">
                      <p className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-2">
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                        {t("checkBackSoon")}
                      </p>
                    </div>
                  </div>
                )}
              </div>
              </>
              )}

            </div>
            </div>
            </div>

            {/* Mientras cargan los artículos se reserva su lugar, para que las
                novedades de abajo no salten. */}
            {loading && <div className="hidden lg:block min-h-[560px]" />}

            {/* FRANJA 2 — los demás artículos, en una fila con flechas.
                Con "Editorial und Inhalt" abierto y una fila corta (o vacía),
                la nube del Heft llena lo que sobra a la derecha. */}
            {cloudInRow && (
              <div className={`hidden gap-6 lg:flex ${switchingClass}`}>
                {rowArticles.map((article) => (
                  <div
                    key={article.id}
                    className="w-[calc((100%-48px)/3)] shrink-0 xl:w-[calc((100%-72px)/4)]"
                  >
                    {hasImage(article) ? (
                      <MiniArticleCardGrid article={article} maxBadges={3} />
                    ) : (
                      <TextArticleCard article={article} />
                    )}
                  </div>
                ))}
                {renderCloud("min-w-0 flex-1 self-center")}
              </div>
            )}
            {!loading && !cloudInRow && rowArticles.length > 0 && (
              <div className={`hidden lg:block ${switchingClass}`}>
                <ArticleStrip
                  key={`${shownEdition.id}-${activeTag?.type}-${activeTag?.id}-${showInhalt}`}
                  articles={rowArticles}
                  renderArticle={(article) =>
                    hasImage(article) ? (
                      <MiniArticleCardGrid
                        article={article}
                        maxBadges={3}
                      />
                    ) : (
                      <TextArticleCard article={article} />
                    )
                  }
                />
              </div>
            )}

            {/* Nube de temas/regiones/autorías del Heft (filtra los artículos
                de arriba), dentro del lomo, debajo de la fila. Solo desktop.
                Con "Editorial und Inhalt" abierto y la fila corta, va en el
                hueco de la fila (ver FRANJA 2). */}
            {!loading && cloud.length > 0 && !cloudInRow && renderCloud()}

            {/* Cierre del lomo: la línea dobla, corre por debajo de la fila de
                artículos y termina a la derecha en el enlace a todos */}
            {!loading && articles.length > 0 && (
              <div className="-mt-4 hidden h-8 items-center lg:flex">
                <span
                  aria-hidden="true"
                  className="-ml-3 h-0.5 flex-1 bg-[#BD0E0D]"
                />
                <Link
                  href={`/${locale}/editions/${shownEdition.id}`}
                  className="group/all ml-3 inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-[#BD0E0D] hover:underline"
                >
                  {t("dossierAllArticles", {
                    count: articles.length,
                    number: shownEdition.number,
                  })}
                  <span
                    aria-hidden="true"
                    className="transition-transform group-hover/all:translate-x-0.5"
                  >
                    →
                  </span>
                </Link>
              </div>
            )}
            </div>

            {/* FRANJA 3 — novedades. Cada sección que no tiene nada no ocupa
                columna, y las demás se reparten el ancho. */}
            <div
              className={`w-full flex flex-col gap-6 lg:grid lg:gap-8 lg:items-start ${newsColumns}`}
            >
              <AktuellesPreview
                onCountChange={setAktuellesCount}
                large={oneNewsSection && bannerColumns <= 1}
              />
              <Events onCountChange={setEventsCount} />
              <SlideBanner
                maxColumns={bannerSlots}
                hero={!bothNewsSections}
                onColumnsChange={setBannerColumns}
                className={
                  bothNewsSections
                    ? "lg:[&>*]:col-span-2 xl:[&>*]:col-span-1"
                    : ""
                }
              />
            </div>

            {/* FRANJA 5 — dossiers anteriores. Solo desktop. */}
            {previousEditions.length > 0 && (
              <section className="hidden lg:block">
                <QuietSectionHeader
                  variant="chip"
                  className="mb-4"
                  title={locale === "de" ? "Frühere Ausgaben" : "Números anteriores"}
                />
                <div className="relative px-8">
                  <Slider key={shownEdition.id} {...editionsCarouselSettings}>
                    {previousEditions.map((ed) => (
                      <div key={ed.id} className="p-1.5">
                        <Link
                          href={`/${locale}/editions/${ed.id}`}
                          className="group block"
                        >
                          <div className="relative aspect-[3/4] overflow-hidden border border-gray-200 bg-gray-100 dark:bg-gray-800 dark:border-gray-700 group-hover:border-gray-300 dark:group-hover:border-gray-600 group-hover:shadow-md transition-all">
                            <Image
                              src={ed.coverImage}
                              alt={`ila ${ed.number}`}
                              fill
                              sizes="180px"
                              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                          </div>
                          <p className="mt-1.5 text-xs font-bold text-gray-700 dark:text-gray-300 text-center">
                            ila {ed.number}
                          </p>
                        </Link>
                      </div>
                    ))}
                  </Slider>
                </div>
              </section>
            )}

            <DossierPreload
              editions={[
                editions[currentEditionIndex + 1],
                editions[currentEditionIndex - 1],
              ].filter(isReady)}
              locale={locale}
              coverSizes={COVER_SIZES}
            />
          </div>
        )}
      </div>
      {lockedArticle && (
        <LockedArticlePrompt
          article={lockedArticle}
          onClose={() => setLockedArticle(null)}
        />
      )}
    </>
  );
}
