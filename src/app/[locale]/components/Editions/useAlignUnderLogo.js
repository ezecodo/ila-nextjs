"use client";

import { useEffect } from "react";

// Escritorio: el selector "501 ▾" cuelga del header justo debajo del logo
// compacto, así se lee "ila 501". El header centra su contenido según el
// ancho de la ventana, así que no hay un número fijo: se mide el "ila" del logo
// y el número se corre con relleno igual a los dos lados del botón (su borde
// izquierdo no se mueve: sigue alineado con la tapa). Con el header grande el
// logo está en otro lugar: el botón conserva el último relleno medido (por
// ancho de ventana, en sessionStorage) para no cambiar de tamaño al compactarse;
// si todavía no se midió nunca, usa DEFAULT_PADDING (el de una 13").
const BASE_PADDING = 16; // lg:px-4 del botón
const MIN_PADDING = 8;
const DEFAULT_PADDING = 36;
const storeKey = () => `ila-dossier-pad-${window.innerWidth}`;

export function useAlignUnderLogo(buttonRef, deps = []) {
  useEffect(() => {
    const header = document.querySelector("header");
    if (!header) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    let timer = 0;

    const setPad = (btn, pad) => {
      btn.style.paddingLeft = `${pad}px`;
      btn.style.paddingRight = `${pad}px`;
    };
    const reset = (btn) => {
      btn.style.paddingLeft = "";
      btn.style.paddingRight = "";
    };

    const align = () => {
      const btn = buttonRef.current;
      if (!btn) return;
      if (!desktop.matches) return reset(btn);
      // Header grande (199 px; compacto: 71): el último relleno medido
      if (header.offsetHeight > 100) {
        let saved = NaN;
        try {
          saved = parseFloat(sessionStorage.getItem(storeKey()));
        } catch {}
        return setPad(btn, Number.isFinite(saved) ? saved : DEFAULT_PADDING);
      }
      const word = [...header.querySelectorAll("svg text")].find(
        (t) => t.getBoundingClientRect().width > 0,
      );
      if (!word) return;
      // Se centra el número, no el número + la flechita ▾
      const num = [...btn.childNodes].find(
        (n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim(),
      );
      if (!num) return;
      const range = document.createRange();
      range.selectNodeContents(num);
      const n = range.getBoundingClientRect();
      const w = word.getBoundingClientRect();
      const current =
        parseFloat(getComputedStyle(btn).paddingLeft) || BASE_PADDING;
      const diff = w.left + w.width / 2 - (n.left + n.width / 2);
      const pad = Math.max(MIN_PADDING, current + diff);
      setPad(btn, pad);
      try {
        sessionStorage.setItem(storeKey(), String(pad));
      } catch {}
    };

    // El logo se achica con una transición de 300 ms: medir al terminar
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(align, 350);
    };

    const ro = new ResizeObserver(schedule);
    ro.observe(header);
    window.addEventListener("resize", schedule);
    document.fonts?.ready.then(schedule);
    schedule();

    return () => {
      clearTimeout(timer);
      ro.disconnect();
      window.removeEventListener("resize", schedule);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
