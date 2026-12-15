import { useCallback, useEffect, useState } from "react";

async function send(url, method, body) {
  const res = await fetch(url, {
    method,
    // Al compartir, el teléfono pasa a Instagram: el pedido tiene que llegar igual.
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

// Registro de lo generado y lo publicado (`/api/social-posts`).
export default function usePosts() {
  const [posts, setPosts] = useState(null); // null = cargando
  const [error, setError] = useState(null); // "load" | "save"
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/social-posts");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setPosts(await res.json());
      setError(null);
    } catch {
      setError("load");
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const change = async (...request) => {
    try {
      await send(...request);
      await reload();
    } catch {
      setError("save");
    }
  };
  const changeAndWait = async (...request) => {
    setBusy(true);
    await change(...request);
    setBusy(false);
  };

  return {
    posts,
    error,
    busy,
    reload,
    record: (data) => change("/api/social-posts", "POST", data),
    publish: (id, published) =>
      changeAndWait(`/api/social-posts/${id}`, "PATCH", { published }),
    discard: (id) => changeAndWait(`/api/social-posts/${id}`, "DELETE"),
  };
}
