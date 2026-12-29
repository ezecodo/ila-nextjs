// Búsqueda por significado sobre el archivo (solo textos en alemán). La hace `ila-rag`,
// un proceso aparte en la misma máquina, con su propio repositorio.
const SERVICE_URL = "http://127.0.0.1:4340/buscar";

/** Artículos del más al menos parecido: [{ articuloId, similitud, texto }]. */
export async function searchArchive(q, { limit, timeout }) {
  const res = await fetch(
    `${SERVICE_URL}?${new URLSearchParams({ q, n: String(limit) })}`,
    { cache: "no-store", signal: AbortSignal.timeout(timeout) },
  );
  if (!res.ok) throw new Error(`ila-rag respondió ${res.status}`);
  return (await res.json()).resultados;
}

// ── Para la búsqueda pública ────────────────────────────────────────────────
// Medido el 2026-12-29 con 27 búsquedas: en temas que ila no tiene (Bundesliga,
// Bitcoin…) casi ningún artículo llega a 0,46; en los que sí tiene, casi todos.
const MIN_SIMILARITY = 0.46;
const MAX_RESULTS = 8;
// Muchas búsquedas a la vez (bots) no deben ocupar el servidor: las que sobran salen
// sin esta parte. Las repetidas se contestan de memoria.
const MAX_PENDING = 3;
const CACHE_MS = 10 * 60_000;
const CACHE_SIZE = 300;
const cache = new Map();
let pending = 0;

/** Ids de los artículos que tratan del tema. Nunca falla: sin servicio devuelve []. */
export async function thematicIds(q) {
  const key = q.toLowerCase().slice(0, 300);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.ids;
  if (pending >= MAX_PENDING) return [];

  pending++;
  try {
    const found = await searchArchive(key, { limit: 30, timeout: 3000 });
    const ids = found
      .filter((r) => r.similitud >= MIN_SIMILARITY)
      .slice(0, MAX_RESULTS)
      .map((r) => r.articuloId);
    if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value);
    cache.set(key, { ids, at: Date.now() });
    return ids;
  } catch (error) {
    console.error("❌ Búsqueda por tema:", error.message);
    return [];
  } finally {
    pending--;
  }
}
