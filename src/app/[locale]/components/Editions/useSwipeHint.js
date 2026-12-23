import { useEffect, useRef, useState } from "react";

const FIRST_DELAY = 600; // desde que el carrusel queda a la vista
const REPEAT_DELAY = 4000; // descanso entre una insinuación y la siguiente
const SWIPE_PX = 30; // recorrido horizontal que cuenta como deslizar

// Qué se mueve en cada tipo de fila, y qué fotos tienen que estar cargadas.
// Nunca el elemento que ya mueve la fila: slick traslada la pista, y en las
// filas nativas el encaje (scroll-snap) mide el <li>, por eso va su contenido.
const KINDS = {
  slick: {
    targets: (node) =>
      node.querySelectorAll(".slick-slide").length > 1
        ? node.querySelectorAll(".slick-list")
        : [],
    images: ".slick-current img",
  },
  rail: {
    targets: (node) =>
      node.querySelectorAll(":scope > ul > li").length > 1
        ? node.querySelectorAll(":scope > ul > li > *")
        : [],
    images: ":scope > ul > li:first-child img",
  },
};

/**
 * Invitación a deslizar (solo teléfono): mientras el carrusel está a la vista,
 * la fila se corre un poco, asoma la tarjeta siguiente y vuelve. Se repite
 * hasta que el lector desliza de verdad; tocar para bajar por la página no
 * cuenta (solo la pausa). En la próxima carga empieza de nuevo. Nunca si pidió
 * menos movimiento. Devuelve el ref para el contenedor del carrusel.
 * `kind`: "slick" (tarjetas del Heft) o "rail" (RailFrame, scroll nativo).
 */
export function useSwipeHint(kind = "slick") {
  const [node, setNode] = useState(null);
  const swiped = useRef(false);

  useEffect(() => {
    if (!node || swiped.current) return;
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let timer;
    let animations = [];
    const { targets, images } = KINDS[kind];
    let visible = false;
    let start = null; // dónde empezó el toque

    const schedule = (delay) => {
      clearTimeout(timer);
      if (visible && !start && !swiped.current) timer = setTimeout(play, delay);
    };

    // Con la foto sin cargar no se vería: espera. (Al aviso de cookies no se lo
    // espera: quien no lo cierra no vería nunca la insinuación.)
    const ready = () =>
      [...node.querySelectorAll(images)].every((i) => i.complete);

    function play() {
      const moving = [...targets(node)];
      if (!ready() || !moving[0]?.animate) {
        schedule(500);
        return;
      }
      animations = moving.map((el) =>
        el.animate(
          [
            { transform: "translateX(0)", easing: "ease-out" },
            { transform: "translateX(-56px)", offset: 0.4 },
            {
              transform: "translateX(-56px)",
              offset: 0.5,
              easing: "ease-in-out",
            },
            { transform: "translateX(0)" },
          ],
          { duration: 1100 },
        ),
      );
      animations[0].onfinish = () => schedule(REPEAT_DELAY);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) schedule(FIRST_DELAY);
        else clearTimeout(timer);
      },
      { threshold: 0.6 },
    );

    const onStart = (e) => {
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      clearTimeout(timer);
      animations.forEach((a) => a.cancel());
    };
    const onMove = (e) => {
      if (!start) return;
      const dx = Math.abs(e.touches[0].clientX - start.x);
      const dy = Math.abs(e.touches[0].clientY - start.y);
      if (dx > SWIPE_PX && dx > dy) {
        swiped.current = true;
        observer.disconnect();
      }
    };
    const onEnd = () => {
      start = null;
      schedule(REPEAT_DELAY);
    };

    // En captura: slick puede frenar la propagación de estos eventos
    const listeners = [
      ["touchstart", onStart],
      ["touchmove", onMove],
      ["touchend", onEnd],
      ["touchcancel", onEnd],
    ];
    const options = { passive: true, capture: true };
    listeners.forEach(([name, fn]) => node.addEventListener(name, fn, options));
    observer.observe(node);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
      animations.forEach((a) => a.cancel());
      listeners.forEach(([name, fn]) =>
        node.removeEventListener(name, fn, options),
      );
    };
  }, [node, kind]);

  return setNode;
}
