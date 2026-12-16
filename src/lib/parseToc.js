// Índice del dossier (Inhaltsverzeichnis): lee el texto que carga la
// redacción y vincula cada renglón con su artículo. Lo usan la página del
// dossier (/editions/[id]) y el panel "Editorial und Inhalt" de la portada.
// Extraído tal cual de editions/[id]/page.js (2026-12-15).

// Mejor artículo para una línea del índice: primero el título exacto; si no
// hay, el más largo que la contenga o esté contenido en ella (el más
// específico). Con `find` a secas, "Fußball ja – Folter nein" (ila 500) se
// vinculaba a "Fußball" solo por aparecer antes en la lista.
function bestTitleMatch(articles, tocNorm, clean) {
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

export function parseTableOfContents(
  tableOfContents,
  articles = [],
  manualMatches = {},
) {
  // Siempre usar el TOC alemán para el matching (alemán → alemán funciona siempre)
  const tocForParsing = tableOfContents;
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
        matchedArticle = bestTitleMatch(
          articles,
          normalizedTocTitle,
          cleanTitle,
        );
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
                dbAuthor.includes(authorName) || authorName.includes(dbAuthor);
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
