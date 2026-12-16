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

// El "ila" visible del logo del header (el del móvil está oculto: ancho 0)
const logoWord = (header) =>
  [...header.querySelectorAll("svg text")].find(
    (t) => t.getBoundingClientRect().width > 0,
  );

// Centro (x) del "ila" con el header compacto, por ancho de ventana: con el
// header grande el logo está en otro lugar, y lo que cuelga debajo usa este
// para no moverse al compactarse. Lo anotan los dos hooks al medir compacto.
const logoXKey = () => `ila-logo-x-${window.innerWidth}`;
// Se guardan el centro y el borde izquierdo del "ila": "centro,izquierda"
const saveLogoX = (rect) => {
  try {
    sessionStorage.setItem(
      logoXKey(),
      `${rect.left + rect.width / 2},${rect.left}`,
    );
  } catch {}
};
const savedLogoX = () => {
  try {
    const [x, left] = (sessionStorage.getItem(logoXKey()) || "")
      .split(",")
      .map(parseFloat);
    return { x, left };
  } catch {
    return { x: NaN, left: NaN };
  }
};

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
      const word = logoWord(header);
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
      saveLogoX(w);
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

// Escritorio: el título de página (pestaña roja de QuietSectionHeader) cuelga
// del header con el texto centrado bajo el "ila" del logo, como el selector del
// dossier en la portada. Se corre la fila entera con margin-left (la línea roja
// sigue saliendo a la derecha de la pestaña). Siempre en el lugar del logo
// COMPACTO, también con el header grande (ahí el logo está en el medio y la
// pestaña quedaba suelta): así no se mueve al bajar. Un título demasiado
// largo para ir centrado se alinea con el borde izquierdo del "ila". Nunca
// pasa el margen de la página (margen ≥ 0).
export function useHangUnderLogo(rowRef, targetRef, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const header = document.querySelector("header");
    if (!header) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    let timer = 0;

    const align = () => {
      const row = rowRef.current;
      const target = targetRef.current;
      if (!row || !target) return;
      if (!desktop.matches) {
        row.style.marginLeft = "";
        return;
      }
      // Siempre en el lugar del logo compacto: con el header grande, el último
      // medido; si todavía no se midió nunca, a la izquierda (margen 0)
      let logo = { x: NaN, left: NaN };
      if (header.offsetHeight > 100) {
        logo = savedLogoX();
      } else {
        const word = logoWord(header);
        if (!word) return;
        const w = word.getBoundingClientRect();
        logo = { x: w.left + w.width / 2, left: w.left };
        saveLogoX(w);
      }
      // Cuentas que no dependen del margen actual (puede estar en transición):
      // inicio del contenido del padre + posición de la pestaña dentro de la fila
      const parent = row.parentElement;
      const contentLeft =
        parent.getBoundingClientRect().left +
        (parseFloat(getComputedStyle(parent).paddingLeft) || 0);
      const t = target.getBoundingClientRect();
      const inRow = t.left - row.getBoundingClientRect().left;
      // Centrada bajo el "ila"; si es tan larga que no entra centrada (se
      // saldría por la izquierda), su borde izquierdo con el del "ila"
      let margin = 0;
      if (Number.isFinite(logo.x)) {
        margin = logo.x - contentLeft - inRow - t.width / 2;
        if (margin < 0 && Number.isFinite(logo.left)) {
          margin = logo.left - contentLeft - inRow;
        }
      }
      row.style.marginLeft = `${Math.max(0, Math.round(margin))}px`;
    };

    // El logo cambia de tamaño con una transición de 300 ms: medir al terminar
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(align, 350);
    };

    const ro = new ResizeObserver(schedule);
    ro.observe(header);
    window.addEventListener("resize", schedule);
    document.fonts?.ready.then(schedule);
    align();
    schedule();

    return () => {
      clearTimeout(timer);
      ro.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [enabled, rowRef, targetRef]);
}
