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
