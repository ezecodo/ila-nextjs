"use client";

import { useRef, type ReactNode } from "react";
import { useStickUnderHeader } from "../../../components/SectionsHeader/useStickUnderHeader";

// Columna que queda pegada bajo el header. Componente aparte porque el hook
// mide al montar, y la página muestra primero el indicador de carga.
export default function StickyBox({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useStickUnderHeader(ref);
  return (
    <div ref={ref} className="sticky pt-4">
      {children}
    </div>
  );
}
