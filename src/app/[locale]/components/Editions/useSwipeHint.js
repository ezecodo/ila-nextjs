import { useEffect, useState } from "react";

const SEEN_KEY = "ila-swipe-hint";

const alreadySeen = () => {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
};
const markSeen = () => {
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Sin sessionStorage: a lo sumo se repite al volver a la portada
  }
};

/**
 * Invitación a deslizar (solo teléfono): cuando el carrusel está a la vista,
 * la fila se corre un poco, asoma la tarjeta siguiente y vuelve. Una vez por
 * visita; nunca si el lector ya lo tocó o pidió menos movimiento.
 * Devuelve el ref para el contenedor del carrusel (slick).
 */
export function useSwipeHint() {
  const [node, setNode] = useState(null);

  useEffect(() => {
    if (!node || alreadySeen()) return;
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let timer;
    let animation;

    // Con el aviso de cookies encima o la foto sin cargar no se vería: espera
    const ready = () =>
      !document.getElementById("cookie-title") &&
      [...node.querySelectorAll(".slick-current img")].every((i) => i.complete);

    const play = () => {
      if (!ready()) {
        timer = setTimeout(play, 500);
        return;
      }
      // Se anima la lista, no la pista: slick mueve la pista con transform
      const list = node.querySelector(".slick-list");
      if (!list?.animate || node.querySelectorAll(".slick-slide").length < 2)
        return;
      observer.disconnect();
      markSeen();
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
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if (entry.isIntersecting) timer = setTimeout(play, 600);
      },
      { threshold: 0.6 },
    );

    const stop = () => {
      clearTimeout(timer);
      observer.disconnect();
      animation?.cancel();
      markSeen();
    };

    observer.observe(node);
    node.addEventListener("touchstart", stop, { passive: true, once: true });
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      animation?.cancel();
      node.removeEventListener("touchstart", stop);
    };
  }, [node]);

  return setNode;
}
