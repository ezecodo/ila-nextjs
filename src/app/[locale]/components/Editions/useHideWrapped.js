"use client";

import { useCallback, useRef } from "react";

// Para una fila flex-wrap que debe verse en UN solo renglón: oculta del todo
// (visibility + aria-hidden) los elementos que bajaron al segundo renglón
// porque no entraban. El recorte por alto (overflow-hidden) solo, dejaba
// asomar la parte de arriba de esos elementos. Se recalcula al cambiar el
// ancho o el contenido.
export function useHideWrapped() {
  const cleanup = useRef(null);

  return useCallback((el) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!el) return;

    const apply = () => {
      const items = [...el.children];
      items.forEach((c) => {
        c.style.visibility = "";
        c.removeAttribute("aria-hidden");
      });
      if (!items.length) return;
      // Con items-baseline las cajas del primer renglón no empiezan todas a
      // la misma altura: un elemento está en otro renglón si empieza por
      // debajo del final de la primera caja.
      const lineEnd = items[0].offsetTop + items[0].offsetHeight;
      const hide = (c) => {
        c.style.visibility = "hidden";
        c.setAttribute("aria-hidden", "true");
      };
      const wrapped = items.filter((c) => c.offsetTop >= lineEnd);
      wrapped.forEach(hide);
      // Si no entró ninguno, tampoco el primero (en la barra: el "/" suelto)
      if (items.length > 1 && wrapped.length === items.length - 1) {
        hide(items[0]);
      }
    };

    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(apply);
    };
    const ro = new ResizeObserver(schedule);
    ro.observe(el);
    const mo = new MutationObserver(schedule);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    document.fonts?.ready.then(schedule);
    apply();

    cleanup.current = () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      mo.disconnect();
    };
  }, []);
}
