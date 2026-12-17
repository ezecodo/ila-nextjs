"use client";

import { useEffect, useState } from "react";

// ¿Está encendido "Escuchar" para el Digital-Abo (interruptor del Cuarto,
// flags.listen.digitalabo)? Lo usan los módulos que venden el Digital-Abo para
// mostrar "Artikel anhören" solo si de verdad viene incluido: si se apaga en
// el Cuarto, desaparece también de la oferta. Un solo pedido por página aunque
// lo usen varios módulos. No mira si el navegador tiene voz: es la oferta, no
// el botón.
let request = null;
const load = () => {
  if (!request) {
    request = fetch("/api/feature-flags")
      .then((r) => (r.ok ? r.json() : null))
      .then((flags) => !!flags?.listen?.digitalabo)
      .catch(() => {
        request = null; // reintentar en la próxima página
        return false;
      });
  }
  return request;
};

export default function useAboListenOn() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    load().then((value) => alive && setOn(value));
    return () => {
      alive = false;
    };
  }, []);
  return on;
}
