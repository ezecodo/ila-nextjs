// Reparto de los artículos del dossier en la home, para que ninguna fila quede
// incompleta sin importar cuántos artículos haya cargados.
//
// - Franja 1 (al lado de la portada): 1 artículo principal + hasta 4 compactos.
// - Resto: filas a todo el ancho de 4 o 3 (2 solo si no queda otra).

// Cuántos artículos van al lado de la portada. Evita que sobre 1 solo abajo.
export function heroCount(total) {
  if (total <= 5) return total;
  if (total === 6) return 3; // 3 + fila de 3
  return 4; // deja 3 o más para abajo
}

// Parte `total` en filas completas de `max` o `max - 1`: rowSizes(7, 4) → [4, 3]
export function rowSizes(total, max) {
  if (total <= 0) return [];
  if (total <= max) return [total];
  const rows = Math.ceil(total / max);
  const base = Math.floor(total / rows);
  const extra = total % rows;
  return Array.from({ length: rows }, (_, i) => base + (i < extra ? 1 : 0));
}

// Clases literales para que Tailwind las detecte. Grilla de 12 columnas.
const LG_SPAN = { 1: "lg:col-span-12", 2: "lg:col-span-6", 3: "lg:col-span-4" };
const XL_SPAN = {
  1: "xl:col-span-12",
  2: "xl:col-span-6",
  3: "xl:col-span-4",
  4: "xl:col-span-3",
};

// Una clase por artículo: hasta 3 por fila en lg, hasta 4 en xl.
export function spanClasses(total) {
  const expand = (max, map) =>
    rowSizes(total, max).flatMap((n) => Array(n).fill(map[n]));
  const lg = expand(3, LG_SPAN);
  const xl = expand(4, XL_SPAN);
  return lg.map((c, i) => `${c} ${xl[i]}`);
}
