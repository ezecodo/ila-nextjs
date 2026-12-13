import Image from "next/image";

// Portada del dossier como un Heft: pliegue del lomo a la izquierda, cantos de
// las hojas a la derecha y abajo, y sombra de apoyo. Las hojas y la sombra se
// corren sólo hacia la derecha, para que el borde izquierdo de la tapa quede
// alineado con la cabecera del dossier; el padding les reserva el lugar.
const PAGES =
  "1px 1px 0 #c9c9c9, 2px 2px 0 #ffffff, 3px 3px 0 #c4c4c4, 4px 4px 0 #ffffff, 5px 5px 0 #b5b5b5, 6px 6px 0 #f1f1f1, 14px 18px 22px -10px rgba(0,0,0,0.45)";

const FOLD =
  "linear-gradient(to right, rgba(0,0,0,0.3) 0, rgba(0,0,0,0.06) 1%, rgba(255,255,255,0.3) 2.2%, rgba(0,0,0,0.2) 3.4%, rgba(0,0,0,0.06) 5%, transparent 9%)";

export default function MagazineCover({ src, alt, sizes, onLoad }) {
  return (
    <div className="pr-[6px] pb-[6px]">
      <div className="relative" style={{ boxShadow: PAGES }}>
        <Image
          src={src}
          alt={alt}
          width={480}
          height={640}
          sizes={sizes}
          className="block h-auto w-full object-cover"
          priority
          onLoad={onLoad}
          onError={onLoad}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: FOLD }}
        />
      </div>
    </div>
  );
}
