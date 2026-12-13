// Artículos guardados por quien tiene la sesión abierta, con un solo pedido para
// todos los botones de la página. (Uno por botón eran cientos en la portada y
// dejaban a los artículos del dossier esperando en la cola del navegador.)
let current = null; // { userId, promise, ids }
const listeners = new Set();

export function loadMyFavorites(userId) {
  if (current?.userId !== userId) {
    const entry = { userId, ids: null };
    entry.promise = fetch("/api/articles/favorites?mine=true")
      .then((res) => {
        if (!res.ok) throw new Error(`favorites: ${res.status}`);
        return res.json();
      })
      .then((data) => (entry.ids = new Set(data.articleIds)))
      .catch((err) => {
        if (current === entry) current = null; // se reintenta la próxima vez
        throw err;
      });
    current = entry;
  }
  return current.promise;
}

// Guardar o quitar en un botón actualiza los demás del mismo artículo.
export function setMyFavorite(articleId, isFavorited) {
  if (isFavorited) current?.ids?.add(articleId);
  else current?.ids?.delete(articleId);
  listeners.forEach((listener) => listener(articleId, isFavorited));
}

export function onMyFavoriteChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
