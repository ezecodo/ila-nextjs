// Separa lo que alguien escribe en el buscador:
// - `terms`: lo que un artículo tiene que contener, todo, en cualquier campo.
//   Un texto entre comillas cuenta como un solo término (frase exacta).
// - `phrase`: la búsqueda entera tal cual, para ordenar primero los artículos que la
//   tienen así escrita. `null` si es una sola palabra o si se usaron comillas.

const MAX_TERMS = 8;

// Palabras que están en casi todos los artículos: no distinguen nada y alargan la consulta.
const STOPWORDS = new Set(
  (
    "der die das den dem des ein eine einer einem einen eines und oder in im am an auf " +
    "aus bei mit nach von vom zu zum zur über für " +
    "el la los las un una unos unas de del al y e o u en con por para sobre"
  ).split(" "),
);

const QUOTED = /["„“”«»]([^"„“”«»]+)["„“”«»]/g;
const QUOTE_CHARS = /["„“”«»]/g;
const EDGES = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;

export function parseSearch(raw) {
  const query = (raw || "").normalize("NFC").replace(/\s+/g, " ").trim();
  if (!query) return { terms: [], phrase: null };

  const quoted = [];
  const rest = query
    .replace(QUOTED, (_, text) => {
      if (text.trim()) quoted.push(text.trim());
      return " ";
    })
    .replace(QUOTE_CHARS, " ")
    .trim();

  // Una sola palabra se busca tal cual se escribió.
  if (!quoted.length && rest && !rest.includes(" "))
    return { terms: [rest], phrase: null };

  const words = rest
    .split(" ")
    .map((w) => w.replace(EDGES, ""))
    .filter(Boolean);
  const meaningful = words.filter((w) => !STOPWORDS.has(w.toLowerCase()));
  const chosen = meaningful.length || quoted.length ? meaningful : words;

  const seen = new Set();
  const terms = [...quoted, ...chosen]
    .filter((t) => {
      const key = t.toLowerCase();
      return seen.has(key) ? false : seen.add(key);
    })
    .slice(0, MAX_TERMS);

  // Solo signos ("???"): buscar literalmente, como antes.
  if (!terms.length) return { terms: [query], phrase: null };
  return { terms, phrase: quoted.length ? null : rest };
}
