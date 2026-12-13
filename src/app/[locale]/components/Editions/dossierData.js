// Datos de los dossiers de la home, guardados en memoria mientras dure la visita:
// volver a uno ya visto, o pasar al de al lado (precargado), no espera a la red.
// Sólo se usa desde efectos del navegador, nunca en el servidor.
const FRESH_MS = 5 * 60 * 1000;

const store = new Map(); // clave → { data, at }
const pending = new Map(); // clave → { promise, controller }

async function getJson(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

function load(key, fetcher) {
  const saved = store.get(key);
  if (saved && Date.now() - saved.at < FRESH_MS) {
    return Promise.resolve(saved.data);
  }
  if (pending.has(key)) return pending.get(key).promise;

  const controller = new AbortController();
  const promise = fetcher(controller.signal)
    .then((data) => {
      store.set(key, { data, at: Date.now() });
      return data;
    })
    .finally(() => {
      if (pending.get(key)?.controller === controller) pending.delete(key);
    });
  pending.set(key, { promise, controller });
  return promise;
}

const dossierKey = (id, locale) => `${locale}:${id}`;

// Lo que haya guardado, aunque ya esté viejo: se muestra mientras se renueva.
export const peekDossier = (id, locale) =>
  store.get(dossierKey(id, locale))?.data;

// { articles, pending }. `pending` sólo si el dossier no tiene ningún artículo:
// editorial y dossiers relacionados, que es lo que se muestra en su lugar.
export function loadDossier(id, locale) {
  return load(dossierKey(id, locale), async (signal) => {
    const { articles = [] } = await getJson(
      `/api/articles/list?editionId=${id}&limit=200&fields=card&lang=${locale}`,
      signal,
    );
    if (articles.length > 0) return { articles, pending: null };

    const optional = (url) =>
      getJson(url, signal).catch((e) => {
        if (signal.aborted) throw e;
        return null;
      });
    const [detail, related] = await Promise.all([
      optional(`/api/editions/${id}`),
      optional(
        `/api/editions/related?editionId=${id}&limit=5&readable=${locale}`,
      ),
    ]);
    return { articles, pending: { detail, related } };
  });
}

// Si falla la red no se guarda: la próxima visita (o "reintentar") lo vuelve a
// pedir. Mientras tanto se muestra el aviso.
export function markDossierFailed(id, locale) {
  const key = dossierKey(id, locale);
  if (!store.has(key)) {
    store.set(key, { data: { articles: [], pending: null, failed: true }, at: 0 });
  }
}

// Al saltar varios dossiers seguidos, corta los pedidos que ya no hacen falta.
export function keepOnlyDossiers(ids, locale) {
  const keep = new Set(ids.map((id) => dossierKey(id, locale)));
  for (const [key, { controller }] of pending) {
    if (keep.has(key) || key === EDITIONS_KEY) continue;
    pending.delete(key);
    controller.abort();
  }
}

const EDITIONS_KEY = "editions";
export const peekEditions = () => store.get(EDITIONS_KEY)?.data;

export function loadEditions() {
  return load(EDITIONS_KEY, async (signal) => {
    const raw = await getJson(
      "/api/editions?sort=desc&published=true&fields=card",
      signal,
    );
    const list = Array.isArray(raw) ? raw : raw?.editions || [];
    return [...list].sort(
      (a, b) => (b?.number ?? -Infinity) - (a?.number ?? -Infinity),
    );
  });
}
