import { useEffect, useRef, useState } from "react";

const FIRST_DELAY = 600; // desde que el carrusel queda a la vista
const REPEAT_DELAY = 4000; // descanso entre una insinuación y la siguiente
const SWIPE_PX = 30; // recorrido horizontal que cuenta como deslizar

/**
 * Invitación a deslizar (solo teléfono): mientras el carrusel está a la vista,
 * la fila se corre un poco, asoma la tarjeta siguiente y vuelve. Se repite
 * hasta que el lector desliza de verdad; tocar para bajar por la página no
 * cuenta (solo la pausa). En la próxima carga empieza de nuevo. Nunca si pidió
 * menos movimiento. Devuelve el ref para el contenedor del carrusel (slick).
 */
export function useSwipeHint() {
  const [node, setNode] = useState(null);
  const swiped = useRef(false);

  useEffect(() => {
    if (!node || swiped.current) return;
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let timer;
    let animation;
    let visible = false;
    let start = null; // dónde empezó el toque

    const schedule = (delay) => {
      clearTimeout(timer);
      if (visible && !start && !swiped.current) timer = setTimeout(play, delay);
    };

    // Con la foto sin cargar no se vería: espera. (Al aviso de cookies no se lo
    // espera: quien no lo cierra no vería nunca la insinuación.)
    const ready = () =>
      [...node.querySelectorAll(".slick-current img")].every((i) => i.complete);

    function play() {
      // Se anima la lista, no la pista: slick mueve la pista con transform
      const list = node.querySelector(".slick-list");
      if (
        !ready() ||
        !list?.animate ||
        node.querySelectorAll(".slick-slide").length < 2
      ) {
        schedule(500);
        return;
      }
      animation = list.animate(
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
      );
      animation.onfinish = () => schedule(REPEAT_DELAY);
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
      animation?.cancel();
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
      animation?.cancel();
      listeners.forEach(([name, fn]) =>
        node.removeEventListener(name, fn, options),
      );
    };
  }, [node]);

  return setNode;
}
