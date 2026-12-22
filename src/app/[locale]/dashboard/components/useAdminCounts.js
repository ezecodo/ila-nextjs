"use client";

import { useEffect, useState } from "react";

const SOURCES = {
  orders: ["/api/orders", "newOrdersCount"],
  abos: ["/api/subscriptions", "newSubscriptionsCount"],
  reviews: ["/api/articles/review-count", "reviewCount"],
};
const FRESH = 30_000; // ms

// Un solo pedido aunque lo usen la barra y la página de inicio a la vez
const cache = {};
function load(key) {
  const [url, field] = SOURCES[key];
  const hit = cache[key];
  if (hit && Date.now() - hit.at < FRESH) return hit.promise;
  const promise = fetch(url, { cache: "no-store" })
    .then((res) => res.json())
    .then((data) => data[field] || 0)
    .catch((err) => {
      console.error(`Error cargando contador (${key}):`, err);
      delete cache[key];
      return 0;
    });
  cache[key] = { at: Date.now(), promise };
  return promise;
}

/** Lo pendiente de la redacción. `ready`: ya llegaron los tres números. */
export default function useAdminCounts() {
  const [counts, setCounts] = useState({ orders: 0, abos: 0, reviews: 0 });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    const all = Object.keys(SOURCES).map((key) =>
      load(key).then(
        (n) => alive && setCounts((prev) => ({ ...prev, [key]: n })),
      ),
    );
    Promise.all(all).then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  return { ...counts, ready };
}
