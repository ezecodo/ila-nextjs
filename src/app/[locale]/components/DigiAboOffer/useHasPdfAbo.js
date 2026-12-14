"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";

// ¿Tiene el Digital-Abo? null mientras no se sabe.
export default function useHasPdfAbo() {
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const [hasAbo, setHasAbo] = useState(null);

  useEffect(() => {
    if (status === "loading") return;
    if (!userId) {
      setHasAbo(false);
      return;
    }
    let alive = true;
    fetch("/api/user/pdf-abo")
      .then((res) => res.json())
      .then((data) => alive && setHasAbo(Boolean(data.hasPdfAbo)))
      .catch(() => alive && setHasAbo(false));
    return () => {
      alive = false;
    };
  }, [status, userId]);

  return hasAbo;
}
