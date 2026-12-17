// Mapa de Latinoamérica de fondo, como en el pase del Digital-Abo, en el
// color que se pida: el PNG del logo (blanco) se usa como máscara, así sirve
// sobre verde oscuro (blanco), verde claro o fondo pálido (verde). Decorativo:
// ocupa a lo ancho y alto de su contenedor posicionado, completo y sin recortar.
const SRC = "/logo/Lateinamerika_ohne_Grenzen_weiss.png";

/**
 * @param {{ color?: string, opacity?: number, className?: string, position?: string }} props
 */
export default function LatamMap({
  color = "#ffffff",
  opacity = 0.16,
  className = "",
  position = "center",
}) {
  const mask = {
    WebkitMaskImage: `url(${SRC})`,
    maskImage: `url(${SRC})`,
    WebkitMaskRepeat: "no-repeat",
    maskRepeat: "no-repeat",
    WebkitMaskSize: "contain",
    maskSize: "contain",
    WebkitMaskPosition: position,
    maskPosition: position,
  };
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute select-none ${className || "inset-6"}`}
      style={{ ...mask, backgroundColor: color, opacity }}
    />
  );
}
