// Reparto de los artículos del dossier en la home.
//
// - Franja 1 (al lado de la portada): 1 artículo principal + hasta 4 compactos.
// - Resto: una fila a todo el ancho que se recorre con flechas (ArticleStrip).

// Cuántos artículos van al lado de la portada. Evita que sobre 1 solo abajo.
export function heroCount(total) {
  if (total <= 5) return total;
  if (total === 6) return 3; // 3 + 3 abajo
  return 4; // deja 3 o más para abajo
}

export const hasImage = (article) => Boolean(article?.images?.[0]?.url);

// Artículos visibles en el idioma, por prioridad (frontpagePriority > 0 primero,
// ascendente). El resto conserva el orden por fecha que trae la API.
export function visibleArticles(articles, locale) {
  const priority = (a) =>
    Number(a?.frontpagePriority) > 0 ? Number(a.frontpagePriority) : Infinity;
  return articles
    .filter((a) => locale !== "es" || (a.isTranslatedES && !a.needsReviewES))
    .sort((a, b) => {
      const [pa, pb] = [priority(a), priority(b)];
      return pa === pb ? 0 : pa - pb;
    });
}

// Escritorio: los que tienen foto van primero.
export const photosFirst = (articles) => [
  ...articles.filter(hasImage),
  ...articles.filter((a) => !hasImage(a)),
];
