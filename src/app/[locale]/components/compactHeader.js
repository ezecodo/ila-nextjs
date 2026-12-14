// Aviso para que el header de escritorio se compacte sin esperar al scroll.
// `bar`: elemento que tiene que quedar entero a la vista, debajo del header.
export const COMPACT_HEADER_EVENT = "ila:compact-header";

export const compactHeader = (bar) =>
  window.dispatchEvent(new CustomEvent(COMPACT_HEADER_EVENT, { detail: bar }));
