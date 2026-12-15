"use client";

import { useEffect } from "react";

// Los enlaces que ila Stories da para Instagram llevan `?ig=story` o `?ig=links`:
// se cuenta la visita y se saca de la dirección, para que recargar la página o
// pasar el enlace no cuente de nuevo.
export default function InstagramVisit() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const kind = url.searchParams.get("ig");
    if (!kind) return;
    navigator.sendBeacon(
      "/api/social-posts/visit",
      JSON.stringify({ path: decodeURI(url.pathname), kind }),
    );
    url.searchParams.delete("ig");
    window.history.replaceState(null, "", url);
  }, []);

  return null;
}
