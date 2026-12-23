// Estilo de ila para el panel: rectángulos, colores planos, sin sombras.
// Usar estas clases en lugar de repetir las de cada botón.
const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BD0E0D]";

/** Acción principal de la pantalla (una sola a la vez). */
export const btnPrimary = `inline-flex items-center justify-center gap-2 bg-[#BD0E0D] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#a50c0b] disabled:cursor-not-allowed disabled:opacity-40 ${focus}`;

/** Acción que avanza el trabajo (exportar, marcar como listo, enviar): el verde del DIGIabo. */
export const btnGreen = `inline-flex items-center justify-center gap-2 bg-[#557a4c] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#46663f] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#557a4c]`;

/** Acciones secundarias. */
export const btnSecondary = `inline-flex items-center justify-center gap-2 border border-gray-300 px-5 py-2 text-sm font-semibold text-gray-800 transition-colors hover:border-gray-500 dark:border-gray-600 dark:text-gray-100 ${focus}`;

/** Botón que se repite en cada fila de una tabla. */
export const btnRow = `whitespace-nowrap border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-800 transition-colors hover:border-[#BD0E0D] hover:bg-[#BD0E0D] hover:text-white dark:border-gray-600 dark:text-gray-100 ${focus}`;

/** Cerrar un modal (la posición la pone cada uno). */
export const btnClose = `z-50 flex items-center justify-center border border-gray-300 bg-white text-lg text-gray-600 transition-colors hover:border-[#BD0E0D] hover:text-[#BD0E0D] dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300 ${focus}`;

export const input =
  "border border-gray-300 bg-white focus:border-[#BD0E0D] focus:outline-none focus:ring-1 focus:ring-[#BD0E0D] dark:border-gray-600 dark:bg-gray-800";

/** Dato corto dentro de una tabla (cantidad, tipo…). */
export const badge =
  "inline-block bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-200";

/** Estado de un pedido o Abo; se usan con <StatusBadge> (MobileCards.jsx). */
export const badgeNew =
  "inline-flex items-center gap-1.5 whitespace-nowrap border border-[#BD0E0D] bg-[#BD0E0D] px-2 py-0.5 text-xs font-bold text-white";
export const badgeDone =
  "inline-flex items-center gap-1.5 whitespace-nowrap border border-[#cfe3cb] bg-[#cfe3cb] px-2 py-0.5 text-xs font-semibold text-[#2c4327]";
