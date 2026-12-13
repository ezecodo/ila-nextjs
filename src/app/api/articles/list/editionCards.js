import { prisma } from "@/lib/prisma";

// Texto visible que necesita cada tarjeta: el avance (400 caracteres, si no hay
// Vorspann) o, sin foto, el comienzo del artículo en columnas.
const TEASER_LENGTH = 600;
const OPENING_LENGTH = 3500;

const hasText = (html) =>
  (html || "").replace(/<[^>]+>|&[a-z]+;/gi, "").trim().length > 0;

// Comienzo del HTML hasta juntar `max` caracteres visibles, sin cortar etiquetas.
function htmlOpening(html, max) {
  if (!html || html.length <= max) return html;
  let out = "";
  let visible = 0;
  for (const [token] of html.matchAll(/<[^>]*>|[^<]+|</g)) {
    if (token.length > 1 && token[0] === "<") {
      out += token;
      continue;
    }
    out += token.slice(0, max - visible);
    visible += token.length;
    if (visible >= max) break;
  }
  return out;
}

const entity = { select: { id: true, name: true, nameES: true } };

// Artículos de un dossier con lo justo para las tarjetas de la portada, en un
// solo idioma. `content`/`contentES` llegan recortados: no usar para leer.
export async function findEditionCards(where, lang) {
  const isES = lang === "es";
  const articles = await prisma.article.findMany({
    where,
    orderBy: { publicationDate: "desc" },
    select: {
      id: true,
      beitragsId: true,
      title: true,
      subtitle: true,
      titleES: true,
      subtitleES: true,
      content: !isES,
      previewText: !isES,
      contentES: isES,
      previewTextES: isES,
      articleImage: true,
      legacyPath: true,
      publicationDate: true,
      frontpagePriority: true,
      isTranslatedES: true,
      needsReviewES: true,
      translationStatus: true,
      regions: entity,
      topics: entity,
      categories: entity,
      authors: { select: { id: true, name: true } },
      edition: { select: { id: true, title: true, number: true } },
    },
  });

  const contentIds = articles.flatMap((a) =>
    [a.beitragsId, a.id].filter(Boolean),
  );
  const images = await prisma.image.findMany({
    where: { contentType: "ARTICLE", contentId: { in: contentIds } },
    select: { id: true, url: true, width: true, height: true, contentId: true },
    orderBy: [{ contentId: "asc" }, { id: "asc" }],
  });

  return articles.map((article) => {
    const own = images
      .filter((img) => [article.beitragsId, article.id].includes(img.contentId))
      .map(({ id, url, width, height }) => ({ id, url, width, height }));

    const bodyKey = isES ? "contentES" : "content";
    const intro = isES ? article.previewTextES : article.previewText;
    const body = !own[0]?.url
      ? htmlOpening(article[bodyKey], OPENING_LENGTH)
      : hasText(intro)
        ? ""
        : htmlOpening(article[bodyKey], TEASER_LENGTH);

    return { ...article, [bodyKey]: body, images: own };
  });
}
