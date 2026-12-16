"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

// Con "Editorial und Inhalt" abierto, los artículos rodean al editorial: a la
// derecha y debajo de la tapa, hasta donde termina el texto del centro. Cuántos
// entran se mide en dos pasos, antes de pintar (useLayoutEffect):
//   1) la columna derecha recibe todos y se cuentan los que terminan antes del
//      final del centro;
//   2) debajo de la tapa, lo mismo con los que siguen.
// Lo que no entra va a la fila de abajo. Si el centro cambia de alto (fotos que
// cargan, otro Heft), se vuelve a medir.
const fits = (col, limit) => {
  if (!col) return 0;
  let n = 0;
  for (const child of col.children) {
    if (child.getBoundingClientRect().bottom > limit + 8) break;
    n++;
  }
  return n;
};

// Cuántos van a la derecha. Si sobra lugar (texto largo, pocos artículos),
// no se amontonan todos a la derecha: se reparten para que las dos columnas
// terminen a una altura parecida (la de la tapa arranca más abajo). Las alturas
// se toman de las tarjetas ya dibujadas a la derecha (aproximación: debajo de la
// tapa la columna es algo más angosta; el paso 2 mide de verdad).
const GAP = 16; // gap-4
function balancedRight(rightCol, leftCol, limit) {
  const cards = [...rightCol.children];
  const fitting = fits(rightCol, limit);
  if (!leftCol || fitting < cards.length) return fitting;
  const h = cards.map((c) => c.getBoundingClientRect().height + GAP);
  const rightTop = rightCol.getBoundingClientRect().top;
  const leftTop = leftCol.getBoundingClientRect().top + 17; // borde + pt-4
  const total = h.reduce((a, b) => a + b, 0);
  let best = cards.length;
  let bestEnd = Infinity;
  let rightSum = 0;
  for (let r = 0; r <= cards.length; r++) {
    const end = Math.max(rightTop + rightSum, leftTop + (total - rightSum));
    // a igual final, más a la derecha (se ve primero)
    if (end < bestEnd - 1) {
      bestEnd = end;
      best = r;
    } else if (Math.abs(end - bestEnd) <= 1) best = r;
    if (r < cards.length) rightSum += h[r];
  }
  return Math.max(1, best);
}

export function useInhaltFit(enabled, resetKey) {
  const centerRef = useRef(null);
  const rightRef = useRef(null);
  const leftRef = useRef(null);
  const [fit, setFit] = useState({ right: null, left: null });

  // Otro Heft, otra lista o se cerró: medir de nuevo
  useLayoutEffect(() => {
    setFit({ right: null, left: null });
  }, [enabled, resetKey]);

  // Sin dependencias a propósito: mide después de cada render, pero solo
  // llama a setFit mientras falta un paso (no hay bucle).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!enabled || !centerRef.current) return;
    const limit = centerRef.current.getBoundingClientRect().bottom;
    if (fit.right === null) {
      if (!rightRef.current) return;
      setFit({
        right: balancedRight(rightRef.current, leftRef.current, limit),
        left: null,
      });
    } else if (fit.left === null) {
      setFit({ right: fit.right, left: fits(leftRef.current, limit) });
    }
  });

  // El centro cambia de alto: volver a medir
  useEffect(() => {
    if (!enabled) return;
    const el = centerRef.current;
    if (!el) return;
    let last = el.offsetHeight;
    const ro = new ResizeObserver(() => {
      if (Math.abs(el.offsetHeight - last) < 4) return;
      last = el.offsetHeight;
      setFit({ right: null, left: null });
    });
    ro.observe(el);
    return () => ro.disconnect();
  });

  // El panel avisa cuando su texto ya está (lo carga él, sin que la portada
  // se vuelva a dibujar): se mide de nuevo.
  const remeasure = useCallback(
    () =>
      setFit((f) =>
        f.right === null && f.left === null ? f : { right: null, left: null },
      ),
    [],
  );

  return { centerRef, rightRef, leftRef, fit, remeasure };
}

// Reparte la lista según lo medido. Mientras se mide, la columna que se está
// midiendo recibe todos los que quedan.
const SHORT_REST = 2;

export function splitForInhalt(list, fit) {
  if (fit.right === null) return { right: list, left: [], rest: [] };
  const right = list.slice(0, fit.right);
  const after = list.slice(fit.right);
  if (fit.left === null) return { right, left: after, rest: [] };
  // Un resto de 1–2 tarjetas no arma una fila: quedaría una tarjeta suelta
  // abajo. Se suman al pie de la columna de la tapa (es el final del Heft),
  // aunque pase un poco más abajo que el editorial.
  if (after.length - fit.left <= SHORT_REST)
    return { right, left: after, rest: [] };
  return {
    right,
    left: after.slice(0, fit.left),
    rest: after.slice(fit.left),
  };
}
