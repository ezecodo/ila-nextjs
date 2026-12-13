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
  // Mejor artículo para una línea del índice: primero el título exacto; si no
  // hay, el más largo que la contenga o esté contenido en ella (el más
  // específico). Con `find` a secas, "Fußball ja – Folter nein" (ila 500) se
  // vinculaba a "Fußball" solo por aparecer antes en la lista.
  function bestTitleMatch(tocNorm, clean) {
    if (!tocNorm) return null;
    let best = null;
    let bestScore = -1;
    for (const a of articles) {
      const dbTitle = clean(a.title);
      let score = -1;
      if (dbTitle && dbTitle === tocNorm) score = 100000;
      else if (
        dbTitle &&
        (dbTitle.includes(tocNorm) || tocNorm.includes(dbTitle))
      )
        score = 1000 - Math.abs(dbTitle.length - tocNorm.length);
      if (score > bestScore) {
        best = a;
        bestScore = score;
      }
    }
    return best;
  }

  function parseTableOfContents() {
    // Siempre usar el TOC alemán para el matching (alemán → alemán funciona siempre)
    const tocForParsing = edition?.tableOfContents;
    if (!tocForParsing) return [];
    let normalized = tocForParsing;

    // 🔹 Limpiar espacios especiales
    normalized = normalized
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .replace(/\u00A0/g, " ")
      .replace(/\u2003/g, " ")
      .replace(/\u2002/g, " ")
      .trim();
    // 🧹 Eliminar etiquetas HTML si las hay
    normalized = normalized
      .replace(/<\/?[^>]+(>|$)/g, "") // quita <p>, <br>, etc.
      .replace(/&nbsp;/g, " "); // reemplaza entidades HTML

    const lines = normalized.split("\n").filter((line) => line.trim());

    const parsedArticles = [];
    let currentArticle = null;
    let beilageBuffer = [];
    let insideBeilage = false;
    let currentSection = "";
    let insideRedaktionLiest = false;

    function isArticleLine(line) {
      const trimmed = line?.trim();
      if (!trimmed) return false;

      // Evitar confundir años como 1995, 2001, etc.
      if (/^(19|20)\d{2}\b/.test(trimmed)) return false;

      // ⭐ MEJORADO: Detectar números de página vs números en el texto
      const pageMatch = trimmed.match(/^(\d{1,3})(\s*)(.+)/);

      if (!pageMatch) return false;

      const number = parseInt(pageMatch[1]);
      const spaces = pageMatch[2];
      const restOfLine = pageMatch[3];

      // 🔥 NUEVO: Verificar PRIMERO si después del número viene una palabra de tiempo/cantidad
      if (
        /^(jahre|monate|tage|wochen|stunden|minuten|sekunden|prozent|prozente|mal|personen|leute|meter|kilometer|euro|dollar|grad)b/i.test(
          restOfLine,
        )
      ) {
        return false;
      }

      // 🔥 NUEVO: Si estamos dentro de "Die Redaktion liest", ser más permisivos
      if (insideRedaktionLiest) {
        return true; // 👈 Casi cualquier línea con número es artículo aquí
      }

      // Si tiene 1 o más espacios después del número → es artículo (relajado)
      if (spaces.length >= 1) return true;

      // Si el número es pequeño (1-20) y solo tiene 1 espacio → probablemente es texto
      if (number <= 20 && spaces.length === 1) {
        return false;
      }

      // Si el número es >= 21 → probablemente es número de página
      if (number >= 21) return true;

      return true;
    }

    function isFooterLine(line) {
      return /^(titel|titelbild|titelfoto|foto|fotoserie|mit\s+bildern|bild|abbildung|das titelbild|aus\s*-?sprache|dossier)\s*[:]?/i.test(
        line,
      );
    }

    function isSectionLine(line) {
      if (isArticleLine(line)) return false;

      // 👇 Excluir explícitamente “Die Redaktion liest…” como sección
      if (/^die\s+redaktion\s+(liest|hört|hoert)/i.test(line)) {
        insideRedaktionLiest = true;
        return false;
      }

      const isKnownSection =
        /^(aktuelles|schwerpunkt|dossier|berichte|weitere berichte|beilage|kultur|solidarität|rezensionen|eine welt|wirtschaft|aus-sprache|ländernachrichten|poonal|leserinnenbriefe|buchbesprechungen|redaktion hört|redaktion hoert)/i.test(
          line,
        );

      if (isKnownSection) return true;

      const trimmedLine = line.trim();
      if (trimmedLine.length > 3 && trimmedLine === trimmedLine.toUpperCase()) {
        if (/[A-ZÄÖÜ]/.test(trimmedLine)) {
          return true;
        }
      }

      return false;
    }

    // ⭐ NUEVO: Función para acumular y cerrar buffer de líneas sueltas
    function flushTopicBuffer(topicBuffer) {
      if (topicBuffer.length === 0) return;

      const isFooter = isFooterLine(topicBuffer[0]);
      parsedArticles.push({
        id: parsedArticles.length,
        pageNumber: null,
        title: topicBuffer.join("\n"),
        subtitle: null,
        author: "",
        isLinked: false,
        matchedArticle: null,
        isSection: false,
        isFooter: isFooter,
        isTopic: !isFooter,
      });
    }

    let topicBuffer = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      // 🔸 PRIMERO verificar si es artículo (tiene número al inicio)
      if (isArticleLine(line)) {
        // Cerrar buffer de tópicos si existe
        flushTopicBuffer(topicBuffer);
        topicBuffer = [];

        // Cerrar artículo anterior si existe
        if (currentArticle) {
          parsedArticles.push(currentArticle);
          currentArticle = null;
        }

        // Si había buffer de beilage, cerrarlo
        if (insideBeilage && beilageBuffer.length) {
          parsedArticles.push({
            id: parsedArticles.length,
            pageNumber: null,
            title: beilageBuffer.join("\n"),
            subtitle: null,
            author: "",
            isLinked: false,
            matchedArticle: null,
            isSection: false,
          });
          beilageBuffer = [];
          insideBeilage = false;
        }

        const pageNumber = line.match(/^\d+/)?.[0] || null;
        const titleWithoutPage = line.replace(/^\d+\s*/, "").trim();

        const cleanTitle = (str) =>
          (str || "")
            .normalize("NFC")
            .toLowerCase()
            .replace(/\.\.\./g, "…")
            .replace(/["""„']/g, "")
            .replace(/\(([^)]*)\)/g, "$1") // 👈 Expande: Wi(e)der → Wieder
            .replace(/\s+/g, " ")
            .replace(/[^\p{L}\p{N}\s]/gu, "")
            .trim();

        // 🧩 Eliminar paréntesis del posible título
        const titleWithoutParentheses = titleWithoutPage
          .replace(/\(.*?\)/g, "")
          .trim();

        // 👀 Posible subtítulo en la línea siguiente
        const nextRaw = lines[i + 1]?.trim() || "";
        const nextLooksLikeSubtitle =
          nextRaw &&
          !isArticleLine(nextRaw) &&
          !isSectionLine(nextRaw) &&
          !isFooterLine(nextRaw) &&
          !/^von\s/i.test(nextRaw);

        const normalizedTocTitle = cleanTitle(titleWithoutParentheses);

        // 🔸 Caso especial: "Die Redaktion liest/hoert/hört …" + siguiente línea = TÍTULO real
        let matchedArticle = null;
        let subtitleToUse = null;

        // 🔥 PRIMERO: Verificar si hay un match manual
        if (manualMatches[titleWithoutPage]) {
          matchedArticle = manualMatches[titleWithoutPage];
        }

        if (
          /^die\s+redaktion\s+(liest|hört|hoert)/i.test(titleWithoutPage) &&
          nextLooksLikeSubtitle
        ) {
          const normalizedNext = cleanTitle(nextRaw);
          // buscar artículo cuyo SUBTÍTULO empiece por "die redaktion …"
          // y cuyo TÍTULO coincida con la siguiente línea
          matchedArticle = articles.find((a) => {
            const dbTitle = cleanTitle(a.title);
            const dbSubtitle = cleanTitle(a.subtitle || "");
            return (
              dbSubtitle.startsWith("die redaktion") &&
              (dbTitle === normalizedNext ||
                dbTitle.includes(normalizedNext) ||
                normalizedNext.includes(dbTitle))
            );
          });

          if (matchedArticle) {
            subtitleToUse = nextRaw; // guardamos el "Wofür es keinen Namen gibt"
            i++; // consumimos la siguiente línea
          }
        }

        // Si no hicimos match especial, probamos match normal contra el título
        if (!matchedArticle) {
          matchedArticle = bestTitleMatch(normalizedTocTitle, cleanTitle);
        }

        // 🔥 Fallback: Si no hay match por título, intentar con autor + palabras clave
        if (!matchedArticle) {
          const nextLine = lines[i + 1]?.trim() || "";
          const authorLine = nextLine.toLowerCase().startsWith("von ")
            ? nextLine
            : null;

          if (authorLine) {
            const authorName = cleanTitle(authorLine.replace(/^von\s+/i, ""));
            const titleWords = normalizedTocTitle
              .split(" ")
              .filter((w) => w.length > 4);

            matchedArticle = articles.find((a) => {
              const dbAuthor = cleanTitle(a.author || "");
              const dbTitle = cleanTitle(a.title);

              // Si el autor coincide...
              const authorMatch =
                dbAuthor.includes(authorName) || authorName.includes(dbAuthor);
              if (authorMatch && titleWords.length > 0) {
                // ...y al menos una palabra clave del título coincide
                return titleWords.some((word) => dbTitle.includes(word));
              }
              return false;
            });
          }
        }

        // La API solo devuelve artículos que el visitante puede ver
        // (admins: todos; ABO: programados incluidos). Si hay match, hay acceso.
        const isExclusive = matchedArticle?.isPublished === false;

        currentArticle = {
          id: parsedArticles.length,
          pageNumber,
          title: titleWithoutPage,
          subtitle: subtitleToUse || null, // si usamos la línea siguiente como título real, la mostramos aquí
          author: null,
          isLinked: Boolean(matchedArticle),
          isExclusive,
          matchedArticle: matchedArticle || null,
          isSection: false,
        };
        continue;
      }

      // 🔹 DESPUÉS verificar si es sección (sin número)
      if (isSectionLine(line)) {
        // Cerrar buffer de tópicos si existe
        flushTopicBuffer(topicBuffer);
        topicBuffer = [];

        // Cerrar artículo o bloque anterior
        if (currentArticle) {
          parsedArticles.push(currentArticle);
          currentArticle = null;
        }

        // Si había buffer de beilage abierto → cerrarlo
        if (insideBeilage && beilageBuffer.length) {
          parsedArticles.push({
            id: parsedArticles.length,
            pageNumber: null,
            title: beilageBuffer.join("\n"),
            subtitle: null,
            author: "",
            isLinked: false,
            matchedArticle: null,
            isSection: false,
          });
          beilageBuffer = [];
          insideBeilage = false;
        }

        // Crear la nueva sección
        // Crear la nueva sección
        parsedArticles.push({
          id: parsedArticles.length,
          pageNumber: null,
          title: line,
          subtitle: null,
          author: null,
          isLinked: false,
          matchedArticle: null,
          isSection: true,
        });
        currentSection = line;

        // 👇 REEMPLAZA ESTAS LÍNEAS
        // Si es "Die Redaktion liest" → activar modo especial
        insideRedaktionLiest = /die redaktion\s+(liest|hört|hoert)/i.test(line);

        // Si es Beilage → activar modo especial
        insideBeilage = /beilage/i.test(line);
        continue;
      }

      // 🔹 Si estamos dentro de Beilage (modo especial)
      if (insideBeilage) {
        if (isArticleLine(line)) {
          if (beilageBuffer.length) {
            parsedArticles.push({
              id: parsedArticles.length,
              pageNumber: null,
              title: beilageBuffer.join("\n"),
              subtitle: null,
              author: "",
              isLinked: false,
              matchedArticle: null,
              isSection: false,
            });
            beilageBuffer = [];
          }
          insideBeilage = false;
          i--;
          continue;
        } else {
          beilageBuffer.push(line);
          continue;
        }
      }

      // 🔹 Si estamos dentro de un artículo existente
      if (currentArticle) {
        if (line.toLowerCase().startsWith("von ")) {
          currentArticle.author = line;
          continue;
        }

        // ⭐ Si el artículo YA tiene autor O es footer, cerrar artículo y acumular en buffer
        if (currentArticle.author || isFooterLine(line)) {
          parsedArticles.push(currentArticle);
          currentArticle = null;

          // Acumular esta línea en el buffer
          topicBuffer.push(line);
          continue;
        }

        if (!currentArticle.subtitle) {
          currentArticle.subtitle = line;
        } else {
          currentArticle.subtitle += " " + line;
        }
        continue;
      }

      // 🔹 Si no hay artículo activo → acumular en buffer de tópicos
      // 🔹 Si no hay artículo activo → evaluar si podría ser un artículo sin número
      // 🔹 Si no hay artículo activo → evaluar si podría ser un artículo sin número
      if (!currentArticle && !isSectionLine(line) && !isArticleLine(line)) {
        if (currentSection && line.length > 3) {
          const cleanTitle = (str) =>
            str
              ?.normalize("NFC")
              .toLowerCase()
              .replace(/\.\.\./g, "…")
              .replace(/["""']/g, "")
              .replace(/\(([^)]*)\)/g, "$1") // 👈 Expande: Wi(e)der → Wieder
              .replace(/\s+/g, " ")
              .replace(/[^\p{L}\p{N}\s]/gu, "")
              .trim();

          const normalizedTocTitle = cleanTitle(line);
          const nextLine = lines[i + 1]?.trim() || "";
          const normalizedNextLine = cleanTitle(nextLine);

          // 👀 Caso especial: “Die Redaktion liest…” o similares
          const isRedaktionBlock =
            /^die\s+redaktion\s+(liest|hört|hoert)/i.test(line) &&
            nextLine.length > 3;

          let matchedArticle = null;

          if (isRedaktionBlock) {
            // 🧠 Invertimos la lógica: esta línea es el subtítulo, la siguiente el título
            matchedArticle = articles.find((a) => {
              const dbTitle = cleanTitle(a.title);
              const dbSubtitle = cleanTitle(a.subtitle);
              return (
                dbSubtitle.startsWith("die redaktion") &&
                (dbTitle === normalizedNextLine ||
                  dbTitle.includes(normalizedNextLine) ||
                  normalizedNextLine.includes(dbTitle))
              );
            });

            if (matchedArticle) {
              parsedArticles.push({
                id: parsedArticles.length,
                pageNumber: null,
                title: line, // “Die Redaktion liest…”
                subtitle: nextLine, // “Wofür es keinen Namen gibt”
                author: null,
                isLinked: true,
                matchedArticle,
                isSection: false,
              });
              i++; // 👈 saltar la siguiente línea, ya la usamos
              continue;
            }
          }

          // 🔸 Si no es un bloque especial, buscar normalmente por título
          if (!matchedArticle) {
            matchedArticle = articles.find((a) => {
              const dbTitle = cleanTitle(a.title);
              const dbSubtitle = cleanTitle(a.subtitle);
              return (
                dbTitle === normalizedTocTitle ||
                dbTitle.includes(normalizedTocTitle) ||
                normalizedTocTitle.includes(dbTitle) ||
                dbSubtitle === normalizedTocTitle
              );
            });
          }

          // 🔥 Fallback: Si no hay match por título, intentar con autor + palabras clave
          if (!matchedArticle) {
            const authorLine = nextLine.toLowerCase().startsWith("von ")
              ? nextLine
              : null;

            if (authorLine) {
              const authorName = cleanTitle(authorLine.replace(/^von\s+/i, ""));
              const titleWords = normalizedTocTitle
                .split(" ")
                .filter((w) => w.length > 4);

              matchedArticle = articles.find((a) => {
                const dbAuthor = cleanTitle(a.author || "");
                const dbTitle = cleanTitle(a.title);

                const authorMatch =
                  dbAuthor.includes(authorName) ||
                  authorName.includes(dbAuthor);
                if (authorMatch && titleWords.length > 0) {
                  return titleWords.some((word) => dbTitle.includes(word));
                }
                return false;
              });
            }
          }

          if (matchedArticle) {
            const isExclusive = matchedArticle.isPublished === false;
            parsedArticles.push({
              id: parsedArticles.length,
              pageNumber: null,
              title: line,
              subtitle: null,
              author: null,
              isLinked: true,
              isExclusive,
              matchedArticle,
              isSection: false,
            });
            continue;
          }
        }

        // Si no hay match, tratamos como línea suelta
        topicBuffer.push(line);
      }
    }

    // 🔹 Cerrar último buffer de tópicos si existe
    flushTopicBuffer(topicBuffer);

    // 🔹 Cerrar último artículo o bloque pendiente
    if (currentArticle) parsedArticles.push(currentArticle);
    if (insideBeilage && beilageBuffer.length) {
      parsedArticles.push({
        id: parsedArticles.length,
        pageNumber: null,
        title: beilageBuffer.join("\n"),
        subtitle: null,
        author: "",
        isLinked: false,
        matchedArticle: null,
        isSection: false,
      });
    }

    return parsedArticles;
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
    const contents = parseTableOfContents();

    // ✅ Evitar errores si parseTableOfContents() devuelve undefined
    const safeContents = Array.isArray(contents) ? contents : [];

    // ✅ Evita error de .slice si no es array
    const displayContents = isExpanded
      ? safeContents
      : safeContents.slice(0, 6);

    return (
      <div className="space-y-2">
        {displayContents.map((article) => (
          <div
            key={article.id}
            id={`article-${article.id}`}
            ref={(el) => {
              if (!articleRefs.current) articleRefs.current = {};
              articleRefs.current[`article-${article.id}`] = el;
            }}
            className={`group p-3 rounded-lg border transition-all duration-200 ${
              article.isLinked
                ? "border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-900/10 hover:bg-red-100 dark:hover:bg-red-900/20 shadow-sm hover:shadow cursor-pointer"
                : article.isSection
                  ? "border-red-300 dark:border-red-700 bg-red-100 dark:bg-red-900/20"
                  : article.isTopic
                    ? "border-red-200 dark:border-red-700 bg-red-50 dark:bg-red-900/15"
                    : article.isFooter
                      ? "border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50"
                      : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700"
            }`}
          >
            {article.isLinked ? (
              <a
                href={
                  article.matchedArticle?.legacyPath
                    ? `/${locale}${article.matchedArticle.legacyPath}`
                    : "#"
                }
                onClick={(e) => handleArticleClick(article, e)}
                className="block"
              >
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 group-hover:text-red-700 dark:group-hover:text-red-300 leading-snug mb-1">
                      {article.isExclusive && (
                        <span className="mr-2 inline-block rounded-none bg-[#BD0E0D] px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-white">
                          {t("tocExclusiveBadge")}
                        </span>
                      )}
                      {isES &&
                      article.matchedArticle?.isTranslatedES &&
                      article.matchedArticle?.titleES
                        ? article.matchedArticle.titleES
                        : article.title}
                    </h3>

                    {(isES && article.matchedArticle?.isTranslatedES
                      ? article.matchedArticle?.subtitleES || article.subtitle
                      : article.subtitle) && (
                      <p className="text-xs text-gray-600 dark:text-gray-400 italic leading-relaxed mb-1">
                        {isES && article.matchedArticle?.isTranslatedES
                          ? article.matchedArticle?.subtitleES ||
                            article.subtitle
                          : article.subtitle}
                      </p>
                    )}

                    <div className="flex items-center gap-2 text-xs">
                      {article.author && (
                        <span className="text-gray-700 dark:text-gray-300 font-medium">
                          {isES
                            ? article.author.replace(/^von\s+/i, "")
                            : article.author}
                        </span>
                      )}
                      {article.pageNumber && (
                        <>
                          {article.author && (
                            <span className="text-gray-400">•</span>
                          )}
                          <span className="text-gray-400 dark:text-gray-600">
                            S. {article.pageNumber}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex-shrink-0 flex items-center gap-2">
                    {/* Botón desvincular para admin si es match manual */}
                    {isAdmin && manualMatches[article.title] && (
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleRemoveMatch(article.title);
                        }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-red-200 dark:hover:bg-red-800"
                        title="Desvincular artículo"
                      >
                        <svg
                          className="w-4 h-4 text-red-600 dark:text-red-400"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    )}
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                      <svg
                        className="w-4 h-4 text-red-600 dark:text-red-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </div>
                  </div>
                </div>
              </a>
            ) : null}

            {/* 🔧 Admin: vínculo automático equivocado (p. ej. dos títulos
                parecidos que llevan al mismo artículo) → reasignar a mano.
                Queda como vínculo manual, que tiene prioridad y se puede
                quitar con la ✕ para volver al automático. */}
            {article.isLinked && isAdmin && !manualMatches[article.title] && (
              <select
                className="mt-2 w-full text-xs border border-gray-300 dark:border-gray-600 rounded px-2 py-1 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200"
                value=""
                onChange={(e) =>
                  handleManualMatch(article.title, e.target.value)
                }
                title="Vinculado automáticamente — elegir otro artículo"
              >
                <option value="">
                  🔗 Vinculado automáticamente — cambiar artículo…
                </option>
                {articles.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
            )}

            {article.isLinked ? null : (
              <div className="flex items-start gap-3">
                <div className="flex-1">
                  <h3
                    className={`leading-snug ${
                      article.isSection
                        ? "text-base font-bold text-gray-900 dark:text-gray-100 tracking-normal mb-1"
                        : article.isTopic
                          ? "text-sm font-bold text-gray-800 dark:text-gray-100 mb-1"
                          : article.isFooter
                            ? "text-xs font-normal text-gray-500 dark:text-gray-500 italic"
                            : "text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1"
                    }`}
                  >
                    {(isES &&
                    article.matchedArticle?.isTranslatedES &&
                    article.matchedArticle?.titleES
                      ? article.matchedArticle.titleES
                      : article.title
                    )
                      .split("\n")
                      .map((line, i, arr) => (
                        <span key={i}>
                          {line}
                          {i < arr.length - 1 && <br />}
                        </span>
                      ))}
                  </h3>

                  {article.subtitle && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 italic leading-relaxed mb-1">
                      {article.subtitle}
                    </p>
                  )}

                  <div className="flex items-center gap-2 text-xs">
                    {article.author && (
                      <span className="text-gray-700 dark:text-gray-300 font-medium">
                        {article.author}
                      </span>
                    )}
                    {article.pageNumber && (
                      <>
                        {article.author && (
                          <span className="text-gray-400">•</span>
                        )}
                        <span className="text-gray-400 dark:text-gray-600">
                          S. {article.pageNumber}
                        </span>
                      </>
                    )}
                  </div>

                  {/* 🔧 Selector para admin - vincular artículo manualmente */}
                  {isAdmin &&
                    !article.isSection &&
                    !article.isFooter &&
                    !article.isTopic && (
                      <div className="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                        <label className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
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
                              d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                            />
                          </svg>
                          Vincular artículo:
                        </label>
                        <select
                          className="mt-1 w-full text-xs border border-gray-300 dark:border-gray-600 rounded px-2 py-1 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200"
                          defaultValue=""
                          onChange={(e) =>
                            handleManualMatch(article.title, e.target.value)
                          }
                        >
                          <option value="">-- Seleccionar --</option>
                          {articles.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                </div>
              </div>
            )}
          </div>
        ))}

        {/* ✅ Evitar error con contents.length */}
        {Array.isArray(safeContents) && safeContents.length > 6 && (
          <div className="text-center pt-4">
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="inline-flex items-center px-4 py-2 text-xs font-medium text-red-700 dark:text-red-300 bg-white dark:bg-gray-800 border border-red-300 dark:border-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all duration-200 shadow-sm hover:shadow rounded"
            >
              {isExpanded ? (
                <>
                  <svg
                    className="w-4 h-4 mr-1.5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 15l7-7 7 7"
                    />
                  </svg>
                  {t("showLess")}
                </>
              ) : (
                <>
                  <svg
                    className="w-4 h-4 mr-1.5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                  {t("showMore", { count: safeContents.length - 6 })}
                </>
              )}
            </button>
          </div>
        )}
      </div>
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

        <div
          itemProp="articleBody"
          className={`article-content edition-editorial text-lg md:text-xl leading-normal text-gray-800 dark:text-gray-200 transition-opacity duration-300 ${
            isSwapping ? "opacity-0" : "opacity-100"
          }`}
        >
          {summaryToShow ? (
            /<\/?[a-z][\s\S]*>/i.test(summaryToShow) ? (
              <div dangerouslySetInnerHTML={{ __html: summaryToShow }} />
            ) : (
              summaryToShow.split("\n").map((line, i) => (
                <p key={i} className="mb-1">
                  {line}
                </p>
              ))
            )
          ) : (
            <p>{t("noSummary")}</p>
          )}
        </div>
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
