"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";

// Etiqueta con la cantidad de artículos (o dossiers) al pasar el mouse por un
// autor, región, etc. Se dibuja en <body> con posición fija: dentro de la
// tarjeta la cortaban los contenedores que recortan (nombres truncados,
// carruseles con desplazamiento).
const counts = new Map();

export default function HoverInfo({
  id,
  name,
  entityType,
  className,
  context,
}) {
  const t = useTranslations("hoverInfo");
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  const key = `${entityType}/${id}/${context || "articles"}`;
  const [count, setCount] = useState(() => counts.get(key) ?? null);

  const handleMouseEnter = async () => {
    const rect = ref.current?.getBoundingClientRect();
    if (rect) setPos({ x: rect.left + rect.width / 2, y: rect.top });
    if (counts.has(key)) return setCount(counts.get(key));

    try {
      const response = await fetch(
        `/api/count/${entityType}/${id}?context=${context || "articles"}`,
      );
      if (!response.ok) throw new Error("Error al obtener la cantidad");

      const data = await response.json();
      counts.set(key, data.count ?? 0);
      setCount(data.count ?? 0);
    } catch (error) {
      console.error(`❌ Error obteniendo cantidad de ${entityType}:`, error);
      setCount("error");
    }
  };

  const backgroundColor =
    {
      authors: "#BD0E0D",
      regions: "#f0ad4e",
      topics: "#5bc0de",
      categories: "#BD0E0D",
      editions: "#BD0E0D",
    }[entityType] || "#333";

  const label =
    count === null
      ? t("loading")
      : count === "error"
        ? t("error")
        : context === "editions"
          ? t("editions", { count })
          : t("articles", { count });

  return (
    <span
      ref={ref}
      className={`relative ${className || ""}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setPos(null)}
    >
      {name}
      {pos &&
        createPortal(
          <span
            role="tooltip"
            className="pointer-events-none fixed z-[1000] -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-none px-2 py-1 text-[11px] font-bold text-white shadow-lg"
            style={{ left: pos.x, top: pos.y - 6, backgroundColor }}
          >
            {label}
          </span>,
          document.body,
        )}
    </span>
  );
}
