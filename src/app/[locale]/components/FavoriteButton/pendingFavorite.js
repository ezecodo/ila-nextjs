// El artículo que alguien quiso guardar sin tener la sesión abierta. Se recuerda
// en este navegador durante un día (lo que vale el correo de verificación) y
// PendingFavoriteSaver lo guarda al iniciar sesión.
const KEY = "ila-pending-favorite";
const MAX_AGE = 24 * 60 * 60 * 1000;

export function rememberFavorite(articleId) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ articleId: Number(articleId), at: Date.now() }),
    );
  } catch {
    // sin almacenamiento (modo privado): se sigue sin recordarlo
  }
}

// Lo devuelve y lo olvida: se intenta una sola vez.
export function takePendingFavorite() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    localStorage.removeItem(KEY);
    const { articleId, at } = JSON.parse(raw);
    return articleId && Date.now() - at < MAX_AGE ? articleId : null;
  } catch {
    return null;
  }
}
