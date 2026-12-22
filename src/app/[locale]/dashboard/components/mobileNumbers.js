// Clases de las pantallas de números en el móvil; en escritorio no aplican.

/** En el contenedor de la página: letra chica y gris claro, legibles. */
export const MOBILE_TEXT =
  "max-md:[&_.text-xs]:text-[13px] max-md:[&_.text-gray-400]:text-gray-600 max-md:[&_.text-gray-500]:text-gray-600";

/** Selector de período: a todo el ancho y cómodo para el dedo. */
export const MOBILE_SEGMENT = "max-md:w-full max-md:gap-1";
export const MOBILE_SEGMENT_BUTTON =
  "max-md:min-h-[42px] max-md:flex-1 max-md:rounded-none max-md:px-1";

/** Cifra con su nombre: en un renglón en vez de una caja alta. */
export const MOBILE_FIGURE =
  "max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-3 max-md:p-3 max-md:[&>dt]:flex-1 max-md:[&>dt]:basis-0";
