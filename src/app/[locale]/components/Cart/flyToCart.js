const FLIGHT = 800; // ms
const LANDING_WIDTH = 20; // px: ancho de la tapa al llegar al ícono

const visibleCart = () =>
  [...document.querySelectorAll("[data-cart-target]")].find(
    (el) => el.getClientRects().length > 0,
  );

const nextFrame = () =>
  new Promise((resolve) => requestAnimationFrame(resolve));

const bump = (cart) =>
  cart.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.45)", offset: 0.35 },
      { transform: "scale(0.92)", offset: 0.7 },
      { transform: "scale(1)" },
    ],
    { duration: 550, easing: "ease-out" },
  );

/**
 * Al pedir un Heft, su tapa vuela hasta el carrito del header, que da un saltito
 * al recibirla: muestra dónde quedó y cuál es el próximo paso. Solo adorno: el
 * pedido ya está en el carrito, y con movimiento reducido no se anima nada.
 *
 * @param {HTMLImageElement | null | undefined} cover tapa a la vista
 */
export default async function flyToCart(cover) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // En el móvil el carrito recién aparece con el primer Heft: esperar a que esté
  let cart = visibleCart();
  for (let i = 0; !cart && i < 20; i++) {
    await nextFrame();
    cart = visibleCart();
  }
  if (!cart) return;

  const from = cover?.getBoundingClientRect();
  const src = cover?.currentSrc || cover?.src;
  if (!src || !from.width) {
    bump(cart);
    return;
  }

  const to = cart.getBoundingClientRect();
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);

  // Dos capas: una lleva lo horizontal y la otra lo vertical, cada una con su
  // ritmo. Así el camino sale curvo, como algo que se lanza.
  const track = document.createElement("div");
  track.setAttribute("aria-hidden", "true");
  track.style.cssText = `position:fixed;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;z-index:100;pointer-events:none`;
  const heft = document.createElement("img");
  heft.src = src;
  heft.alt = "";
  heft.style.cssText =
    "display:block;width:100%;height:100%;object-fit:cover;box-shadow:0 14px 30px -8px rgba(0,0,0,.5)";
  track.append(heft);
  document.body.append(track);

  try {
    track.animate(
      [{ transform: "none" }, { transform: `translateX(${dx}px)` }],
      { duration: FLIGHT, easing: "cubic-bezier(.3,0,.7,1)", fill: "forwards" },
    );
    await heft.animate(
      [
        { transform: "none", opacity: 1 },
        {
          transform: `translateY(${dy}px) scale(${LANDING_WIDTH / from.width})`,
          opacity: 0.85,
        },
      ],
      {
        duration: FLIGHT,
        easing: "cubic-bezier(.45,0,.2,1)",
        fill: "forwards",
      },
    ).finished;
  } finally {
    track.remove();
  }
  // Pudo cambiar durante el vuelo (el header de escritorio se compacta)
  const arrived = visibleCart();
  if (arrived) bump(arrived);
}
