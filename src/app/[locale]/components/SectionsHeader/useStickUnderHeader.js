"use client";

import { useEffect } from "react";

// Pega un elemento sticky justo debajo del header (que cambia de alto al
// compactarse). El `top` se escribe directo en el elemento, no con estado de
// React: mientras el header se achica (300 ms) el ResizeObserver avisa antes de
// pintar y el elemento lo sigue en el mismo cuadro; con estado llegaba un
// cuadro tarde y asomaba una raya blanca. 1 px de solape para que el redondeo
// nunca deje una línea.
export function useStickUnderHeader(ref) {
  useEffect(() => {
    const header = document.querySelector("header");
    const el = ref.current;
    if (!header || !el) return;
    const update = () => {
      el.style.top = `${Math.floor(header.getBoundingClientRect().height) - 1}px`;
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(header);
    return () => observer.disconnect();
  }, [ref]);
}
