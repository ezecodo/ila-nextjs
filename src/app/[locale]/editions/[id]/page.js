"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";

import Image from "next/image";
import CartButton from "../../components/CartButton/CartButton";
import IlaLoader from "../../components/IlaLoader/IlaLoader";
import MiniArticleCardGrid from "../../components/Articles/MiniArticleCardGrid";
import ShareBar from "../../components/ShareBar/ShareBar";
import RelatedDossiers from "../../components/Editions/RelatedDossiers";
import ArticleDossierCTA from "../../components/ArticleDossierCTA/ArticleDossierCTA";
import { ArticleListenProvider } from "../../components/ArticleListen/ArticleListenProvider";
import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import DossierToc from "../../components/Editions/DossierToc";
import DossierEditorial from "../../components/Editions/DossierEditorial";
import { parseTableOfContents } from "@/lib/parseToc";

export default function EditionDetails() {
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [edition, setEdition] = useState(null);
  const [articles, setArticles] = useState([]);
  const [error, setError] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [manualMatches, setManualMatches] = useState({});
  const [allEditions, setAllEditions] = useState([]);
  // Edición que se muestra: se maneja en estado (no atado a la URL) para poder
  // saltar entre dossiers sin recargar la página. La URL se sincroniza aparte.
  const [activeId, setActiveId] = useState(id);
  const [isSwapping, setIsSwapping] = useState(false);
  // Cache en memoria de dossiers ya cargados (id → {edition, articles, matches}).
  // Revisitar es instantáneo y el prefetch en hover llena este mapa por adelantado.
  const editionCache = useRef(new Map());
  const t = useTranslations("dossiers");

  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";
  const params = useParams(); // Obtenemos todos los parámetros de la URL
  const locale = params.locale; // Extraemos el locale directamente de la ruta ([locale])
  const isES = locale === "es"; // Solo será true si la URL es /es/...
  const articleRefs = useRef({});

  const titleToShow =
    isES && edition?.isTranslatedES ? edition.titleES : edition?.title;

  const subtitleToShow =
    isES && edition?.isTranslatedES ? edition.subtitleES : edition?.subtitle;

  const summaryToShow =
    isES && edition?.isTranslatedES ? edition.summaryES : edition?.summary;

  const tableOfContentsToShow = edition?.tableOfContents;

  // Restaurar scroll position cuando volvemos de un artículo
  useEffect(() => {
    // Primero intentar desde searchParams (si viene de URL)
    const scrollToArticle = searchParams.get("scrollTo");

    // Si no hay en URL, intentar desde sessionStorage
    const savedArticle = sessionStorage.getItem("dossierScrollArticle");
    const savedPath = sessionStorage.getItem("dossierScrollPath");

    const articleToScroll =
      scrollToArticle ||
      (savedPath === window.location.pathname ? savedArticle : null);

    if (articleToScroll) {
      // Extraer el número del artículo (article-7 -> 7)
      const articleIndex = parseInt(articleToScroll.split("-")[1]);

      // Si el artículo está más allá de los primeros 6, expandir la lista primero
      if (articleIndex >= 6) {
        setIsExpanded(true);
      }

      // Esperar a que se renderice (más tiempo si expandimos)
      setTimeout(
        () => {
          if (articleRefs.current[articleToScroll]) {
            articleRefs.current[articleToScroll]?.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });
            // Limpiar sessionStorage después de usar
            sessionStorage.removeItem("dossierScrollArticle");
            sessionStorage.removeItem("dossierScrollPath");
          }
        },
        articleIndex >= 6 ? 300 : 100,
      );
    }
  }, [searchParams, articles]);

  // Carga (o recupera de cache) los datos de un dossier. La edición se trae
  // primero; luego artículos + matches en paralelo (ambos solo dependen de ella).
  const loadEditionData = useCallback(async (targetId) => {
    const key = String(targetId);
    if (editionCache.current.has(key)) return editionCache.current.get(key);

    const res = await fetch(`/api/editions/${targetId}`);
    if (!res.ok) throw new Error("Error al cargar la edición");
    const data = await res.json();

    const [articlesData, matchesData] = await Promise.all([
      fetch(`/api/articles/edition/${data.number}`).then((r) => r.json()),
      fetch(`/api/toc-match?editionId=${data.id}`).then((r) => r.json()),
    ]);

    const matchesMap = {};
    if (Array.isArray(matchesData)) {
      matchesData.forEach((m) => {
        matchesMap[m.tocTitle] = m.article;
      });
    }

    const payload = {
      edition: data,
      articles: Array.isArray(articlesData) ? articlesData : [],
      matches: matchesMap,
    };
    editionCache.current.set(key, payload);
    return payload;
  }, []);

  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;

    loadEditionData(activeId)
      .then((payload) => {
        if (cancelled) return;
        setEdition(payload.edition);
        setArticles(payload.articles);
        setManualMatches(payload.matches);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Error desconocido");
      })
      .finally(() => {
        if (!cancelled) setIsSwapping(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeId, locale, loadEditionData]);

  // Prefetch en hover/focus de las portadas vecinas: llena la cache por
  // adelantado para que el salto se sienta instantáneo.
  const prefetchEdition = useCallback(
    (targetId) => {
      if (!targetId) return;
      loadEditionData(targetId).catch(() => {});
    },
    [loadEditionData],
  );

  // Saltar a otro dossier sin recargar: fundido + re-fetch + URL sincronizada.
  const goToEdition = (targetId) => {
    if (!targetId || String(targetId) === String(activeId)) return;
    setIsSwapping(true);
    window.history.pushState(null, "", `/${locale}/editions/${targetId}`);
    setActiveId(String(targetId));
    if (typeof window !== "undefined")
      window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Back/forward del navegador: leer el id de la URL y sincronizar el estado.
  useEffect(() => {
    const onPop = () => {
      const m = window.location.pathname.match(/\/editions\/([^/?#]+)/);
      if (m) setActiveId(decodeURIComponent(m[1]));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Lista de ediciones (orden número desc) para navegar entre dossiers desde
  // las portadas vecinas que asoman detrás de la portada activa.
  useEffect(() => {
    fetch("/api/editions?sort=desc&published=true")
      .then((r) => r.json())
      .then((d) =>
        setAllEditions(
          (Array.isArray(d) ? d : [])
            .filter((e) => e?.coverImage)
            .sort((a, b) => b.number - a.number),
        ),
      )
      .catch(() => {});
  }, []);

  // Función para eliminar un match manual
  async function handleRemoveMatch(tocTitle) {
    try {
      const res = await fetch("/api/toc-match", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          editionId: edition.id,
          tocTitle: tocTitle,
        }),
      });

      if (res.ok) {
        setManualMatches((prev) => {
          const newMatches = { ...prev };
          delete newMatches[tocTitle];
          return newMatches;
        });
        const cached = editionCache.current.get(String(activeId));
        if (cached) delete cached.matches[tocTitle];
      }
    } catch (err) {
      console.error("Error eliminando match:", err);
    }
  }
  // Función para guardar un match manual
  async function handleManualMatch(tocTitle, articleId) {
    if (!articleId) return;

    try {
      const res = await fetch("/api/toc-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          editionId: edition.id,
          tocTitle: tocTitle,
          articleId: parseInt(articleId),
        }),
      });

      if (res.ok) {
        const match = await res.json();
        setManualMatches((prev) => ({
          ...prev,
          [tocTitle]: match.article,
        }));
        const cached = editionCache.current.get(String(activeId));
        if (cached) cached.matches[tocTitle] = match.article;
      }
    } catch (err) {
      console.error("Error guardando match:", err);
    }
  }
  // Función para manejar el click en un artículo
  function handleArticleClick(article, e) {
    e.preventDefault();
    if (article.matchedArticle?.legacyPath) {
      // Guardar la posición de scroll en sessionStorage
      sessionStorage.setItem("dossierScrollArticle", `article-${article.id}`);
      sessionStorage.setItem("dossierScrollPath", window.location.pathname);

      // Navegar al artículo con el locale correcto
      router.push(`/${locale}${article.matchedArticle.legacyPath}`);
    }
  }

  function renderTableOfContents() {
    return (
      <DossierToc
        contents={parseTableOfContents(
          edition?.tableOfContents,
          articles,
          manualMatches,
        )}
        articles={articles}
        locale={locale}
        isAdmin={isAdmin}
        manualMatches={manualMatches}
        onManualMatch={handleManualMatch}
        onRemoveMatch={handleRemoveMatch}
        onArticleClick={handleArticleClick}
        articleRefs={articleRefs}
        expanded={isExpanded}
        onExpandedChange={setIsExpanded}
      />
    );
  }

  // Vecinas: número desc → la anterior (más vieja) es index+1, la siguiente
  // (más nueva) es index-1. La anterior va a la izquierda, la siguiente a la
  // derecha. Click en cualquiera renderiza su editorial+inhalt.
  const curEdIndex = allEditions.findIndex(
    (e) => String(e.id) === String(activeId),
  );
  const olderEdition = curEdIndex >= 0 ? allEditions[curEdIndex + 1] : null;
  const newerEdition = curEdIndex > 0 ? allEditions[curEdIndex - 1] : null;

  if (error) return <p className="text-red-500">{error}</p>;
  if (!edition) {
    return (
      <div className="flex justify-center items-center py-20">
        <IlaLoader />
      </div>
    );
  }

  return (
    <ArticleListenProvider
      isAdmin={isAdmin}
      role={session?.user?.role}
      email={session?.user?.email}
      lang={locale}
      title={titleToShow}
      subtitle={subtitleToShow}
      content={summaryToShow}
    >
    <div className="max-w-6xl mx-auto p-6">
      <ShareBar
        title={`ila ${edition.number} — ${titleToShow}`}
        contentMaxWidth={1152}
        gapFromContent={120}
        align="center"
        anchorSelector="#dossier-start"
      />
      <div id="dossier-start" />
      <div className="mb-8">
        <div className="mx-auto mb-6 w-[380px] max-w-[96%] md:float-left md:mx-0 md:mr-24 md:w-[32%] md:max-w-none lg:w-[27%]">
          {/* Componente de navegación entre dossiers. El bloque flotado mide
              casi lo mismo que la portada activa, así el editorial se pega a su
              borde. La vecina anterior sale al margen izquierdo (libre) y la
              siguiente asoma como un "lomo" dentro del gutter (mr-8), sin pisar
              el texto. En mobile las vecinas se ocultan (evita overflow). */}
          <div className="relative w-full">
            {/* Anterior (más vieja) — asoma a la izquierda, detrás */}
            {olderEdition && (
              <button
                type="button"
                onClick={() => goToEdition(olderEdition.id)}
                onMouseEnter={() => prefetchEdition(olderEdition.id)}
                onFocus={() => prefetchEdition(olderEdition.id)}
                aria-label={`ila ${olderEdition.number}`}
                className="group absolute left-0 top-1/2 z-0 hidden w-[52%] -translate-x-[45%] -translate-y-1/2 hover:z-20 md:block"
              >
                <Image
                  src={olderEdition.coverImage}
                  alt={`ila ${olderEdition.number}`}
                  width={240}
                  height={320}
                  className="block w-full h-auto rounded object-cover shadow-xl -rotate-3 opacity-50 grayscale-[0.45] transition-all duration-300 group-hover:opacity-100 group-hover:grayscale-0 group-hover:-rotate-6"
                />
                <span className="absolute inset-0 flex items-center justify-start pl-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="rounded-full bg-white/90 dark:bg-gray-800/90 p-1.5 shadow-lg text-[#BD0E0D]">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </span>
                </span>
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-[#BD0E0D] text-white text-[10px] font-futura font-bold px-1.5 py-0.5 shadow whitespace-nowrap">
                  ila {olderEdition.number}
                </span>
              </button>
            )}

            {/* Siguiente (más nueva) — asoma a la derecha, detrás */}
            {newerEdition && (
              <button
                type="button"
                onClick={() => goToEdition(newerEdition.id)}
                onMouseEnter={() => prefetchEdition(newerEdition.id)}
                onFocus={() => prefetchEdition(newerEdition.id)}
                aria-label={`ila ${newerEdition.number}`}
                className="group absolute right-0 top-1/2 z-0 hidden w-[52%] translate-x-[45%] -translate-y-1/2 hover:z-20 md:block"
              >
                <Image
                  src={newerEdition.coverImage}
                  alt={`ila ${newerEdition.number}`}
                  width={240}
                  height={320}
                  className="block w-full h-auto rounded object-cover shadow-xl rotate-3 opacity-50 grayscale-[0.45] transition-all duration-300 group-hover:opacity-100 group-hover:grayscale-0 group-hover:rotate-6"
                />
                <span className="absolute inset-0 flex items-center justify-end pr-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="rounded-full bg-white/90 dark:bg-gray-800/90 p-1.5 shadow-lg text-[#BD0E0D]">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </span>
                </span>
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-[#BD0E0D] text-white text-[10px] font-futura font-bold px-1.5 py-0.5 shadow whitespace-nowrap">
                  ila {newerEdition.number}
                </span>
              </button>
            )}

            {/* Portada activa — adelante */}
            <div
              className={`relative z-10 transition-opacity duration-300 ${
                isSwapping ? "opacity-0" : "opacity-100"
              }`}
            >
              <Image
                src={edition.coverImage}
                alt={`Portada de ${edition.title}`}
                width={400}
                height={550}
                className="rounded shadow-md w-full"
              />
            </div>

            {/* Navegación entre dossiers en mobile: flechas a los lados de la
                portada (en desktop se usan las vecinas que asoman detrás). */}
            {olderEdition && (
              <button
                type="button"
                onClick={() => goToEdition(olderEdition.id)}
                aria-label={`ila ${olderEdition.number}`}
                className="md:hidden absolute left-0 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center w-10 h-10 rounded-full bg-white/90 dark:bg-gray-900/90 text-[#BD0E0D] shadow-lg active:scale-95 transition-transform"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            )}
            {newerEdition && (
              <button
                type="button"
                onClick={() => goToEdition(newerEdition.id)}
                aria-label={`ila ${newerEdition.number}`}
                className="md:hidden absolute right-0 top-1/2 z-20 translate-x-1/2 -translate-y-1/2 flex items-center justify-center w-10 h-10 rounded-full bg-white/90 dark:bg-gray-900/90 text-[#BD0E0D] shadow-lg active:scale-95 transition-transform"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            )}
          </div>
          {edition.regions.length > 0 && (
            <div className="badgesContainer mt-2">
              {edition.regions.map((region) => (
                <span key={region.id} className="regionBadge">
                  {region.name}
                </span>
              ))}
            </div>
          )}
          {edition.topics.length > 0 && (
            <div className="badgesContainer mt-2">
              {edition.topics.map((topic) => (
                <span key={topic.id} className="topicBadge">
                  {topic.name}
                </span>
              ))}
            </div>
          )}
          {edition.isAvailableToOrder && (
            <CartButton onClick={() => {}} className="mt-2" />
          )}
        </div>

        <div
          className={`overflow-hidden transition-opacity duration-300 ${
            isSwapping ? "opacity-0" : "opacity-100"
          }`}
        >
          <h1 className="text-3xl md:text-4xl mb-4 leading-snug break-words">
            <span className="font-futura font-bold text-gray-800 dark:text-gray-200">
              ila {edition.number}
            </span>{" "}
            <span
              data-tts="title"
              className="font-bold text-red-800 dark:text-red-400"
            >
              {titleToShow}
            </span>
          </h1>
          {subtitleToShow && (
            <p
              data-tts="subtitle"
              className="text-lg text-gray-600 dark:text-gray-400 italic mb-4"
            >
              {subtitleToShow}
            </p>
          )}
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            {t("publishedOn")}{" "}
            {new Date(edition.datePublished).toLocaleDateString(locale, {
              year: "numeric",
              month: "long",
              day: "numeric",
              timeZone: "UTC",
            })}
          </p>
        </div>

        <div className="flex justify-end mb-6 mt-4">
          <button
            onClick={() => {
              const element = document.querySelector("#tableOfContents h2");
              if (element) {
                const offset = -80;
                const top =
                  element.getBoundingClientRect().top + window.scrollY + offset;
                window.scrollTo({ top, behavior: "smooth" });
              }
            }}
            className="group inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-full 
    border border-red-300/70 dark:border-red-700/70 
    bg-white/70 dark:bg-gray-800/70 backdrop-blur-sm
    text-red-700 dark:text-red-300 
    hover:bg-red-600 hover:text-white dark:hover:bg-red-500 
    transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-[2px]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-4 h-4 transition-transform group-hover:-translate-y-[1px]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4v16m8-8H4"
              />
            </svg>
            {locale === "de"
              ? "Zum Inhaltsverzeichnis"
              : "Ir al índice de contenidos"}
          </button>
        </div>

        <DossierEditorial
          summary={summaryToShow}
          className={`text-lg md:text-xl leading-normal text-gray-800 dark:text-gray-200 transition-opacity duration-300 ${
            isSwapping ? "opacity-0" : "opacity-100"
          }`}
        />
        <div className="clear-both"></div>
      </div>

      {articles.length > 0 && (
        <div className="my-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex items-center justify-center w-10 h-10 bg-red-100 dark:bg-red-900 rounded-lg">
              <svg
                className="w-6 h-6 text-red-600 dark:text-red-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 10h16M4 14h10M4 18h10"
                />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              {locale === "de"
                ? "Verfügbare Beiträge"
                : "Artículos disponibles"}
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {articles.map((a) => (
              <MiniArticleCardGrid
                key={a.id}
                article={{
                  ...a,
                  images: a.image
                    ? [
                        {
                          url: a.image.url,
                          alt: isES
                            ? a.image.altES || a.image.alt
                            : a.image.alt,
                        },
                      ]
                    : [],
                  edition: {
                    number: edition.number,
                    datePublished: edition.datePublished,
                  },
                }}
              />
            ))}
          </div>
        </div>
      )}

      {tableOfContentsToShow && (
        <div id="tableOfContents" className="my-8 scroll-mt-24">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex items-center justify-center w-10 h-10 bg-red-100 dark:bg-red-900 rounded-lg">
              <svg
                className="w-6 h-6 text-red-600 dark:text-red-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              {t("tableOfContents")}
            </h2>
          </div>
          {renderTableOfContents()}
        </div>
      )}

      <ArticleDossierCTA edition={edition} compact />

      <RelatedDossiers
        editionId={edition.id}
        locale={locale}
        title={t("relatedTitle")}
        onSelect={goToEdition}
      />
    </div>
    </ArticleListenProvider>
  );
}
