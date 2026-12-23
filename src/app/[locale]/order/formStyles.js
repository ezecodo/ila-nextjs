// Estilos de campo compartidos por los formularios de pedido (Abo y Hefte).
// El color sale de variables CSS que pone el <form>:
// --abo-accent (color), --abo-tint (fondo suave), --abo-ring (halo de foco).
export const FIELD =
  "block w-full h-12 px-3.5 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-[15px] text-gray-900 dark:text-gray-100 transition-[border-color,box-shadow] hover:border-gray-400 focus:outline-none focus:border-[color:var(--abo-accent)] focus:shadow-[0_0_0_3px_var(--abo-ring)]";
export const SELECT_ARROW = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%236b7280' stroke-width='1.6'/%3E%3C/svg%3E\")",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 14px center",
  backgroundSize: "12px 8px",
};
export const LABEL =
  "block mb-1.5 text-[13px] font-semibold text-gray-800 dark:text-gray-200";
