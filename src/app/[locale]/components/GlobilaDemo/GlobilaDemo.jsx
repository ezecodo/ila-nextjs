"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  countryColors,
  countryNames,
  countryCoordinates,
} from "../GlobeMap/countryData";

// Muestra de GLOBila para la oferta del Digital-Abo: el mismo globo (la misma
// foto de la Tierra, halo celeste, círculos "ila" con el color de cada país y
// ficha oscura con filete verde), pero dibujado en un <canvas> 2D, sin la
// librería 3D: ~125 KB de foto + ~25 KB de fronteras, funciona en cualquier
// teléfono. Hace un recorrido solo (vuela de país en país y muestra cuántos
// artículos hay y el último); al tocarlo, la persona toma el control.
// Los datos salen de /api/globila/preview (solo lo ya publicado).
//
// variant "full": llena su contenedor (diapositiva del pase), con ficha.
// variant "tile": globo chico de tamaño fijo (`size`); avisa el país con
// `onFocus({ name, total })` para que la baldosa lo muestre en su texto.

const EARTH_SRC = "/digital-abo/globila-earth.jpg";
const BORDERS_SRC = "/data/globila-demo-borders.json";
const TOUR = [
  "MEX",
  "CUB",
  "COL",
  "BRA",
  "ARG",
  "CHL",
  "PER",
  "GTM",
  "VEN",
  "BOL",
  "NIC",
  "URY",
  "ECU",
  "HND",
];
const HOLD_MS = 3600;
const FLY_MS = 1700;
const IDLE_RESUME_MS = 9000;
const DEG = Math.PI / 180;
const LIGHT = (() => {
  const v = [-0.45, 0.5, 0.74];
  const n = Math.hypot(...v);
  return v.map((c) => c / n);
})();

// Datos compartidos entre instancias (la baldosa y el pase en la misma página)
let earthPromise = null;
const loadEarth = () => {
  if (!earthPromise) {
    earthPromise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const { data } = ctx.getImageData(0, 0, c.width, c.height);
        resolve({ data, w: c.width, h: c.height });
      };
      img.onerror = () => {
        earthPromise = null;
        reject(new Error("earth texture"));
      };
      img.src = EARTH_SRC;
    });
  }
  return earthPromise;
};
let bordersPromise = null;
const loadBorders = () => {
  if (!bordersPromise) {
    bordersPromise = fetch(BORDERS_SRC)
      .then((r) => r.json())
      .then((borders) => {
        // caja de cada país: para el zoom al volar (país chico = más zoom)
        const out = {};
        for (const [code, rings] of Object.entries(borders)) {
          let minX = 180,
            maxX = -180,
            minY = 90,
            maxY = -90;
          for (const r of rings)
            for (const [x, y] of r) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          out[code] = { rings, span: Math.max(maxX - minX, maxY - minY) };
        }
        return out;
      })
      .catch(() => {
        bordersPromise = null;
        return {};
      });
  }
  return bordersPromise;
};
const previewCache = new Map();
const loadPreview = (code, locale) => {
  const key = `${locale}:${code}`;
  if (!previewCache.has(key)) {
    previewCache.set(
      key,
      fetch(`/api/globila/preview?code=${code}&locale=${locale}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => {
          previewCache.delete(key);
          return null;
        }),
    );
  }
  return previewCache.get(key);
};

// zoom al país sin perder la forma de globo: siempre se ve parte del borde
const zoomFor = (span) => Math.min(1.5, Math.max(1.12, 1 + 9 / (span || 20)));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrap180 = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

// Texto legible sobre el color del círculo (como el globo real)
const readable = (hex) => {
  const c = hex.replace("#", "");
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? "#111" : "#fff";
};

const pointInRing = (x, y, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
};

export default function GlobilaDemo({
  variant = "full",
  size = 120,
  onFocus,
  onInteract,
  // sin la ayuda "Globus drehen…" (el video de Instagram no se toca)
  showHint = true,
  // "fit" (video): el globo entero arriba, sin zoom, y la ficha debajo
  fit = false,
  className = "",
}) {
  const t = useTranslations("globilaDemo");
  const locale = useLocale();
  const full = variant === "full";
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const cardRef = useRef(null);
  const [focus, setFocus] = useState(null); // { code, total, latest } | null
  const [userMode, setUserMode] = useState(false); // la persona tomó el control
  const [ready, setReady] = useState(false);
  // Expedición, como en GLOBila: "+" en un artículo → vuela a la pila
  const [pile, setPile] = useState([]); // [{ id, title, edition }]
  // con poco ancho, la pila muestra solo la cuenta (no tapa el país)
  const [roomy, setRoomy] = useState(false);
  const pileRef = useRef(null);
  const userModeRef = useRef(false);
  const api = useRef({}); // funciones del bucle para los manejadores
  const onFocusRef = useRef(onFocus);
  const onInteractRef = useRef(onInteract);
  onFocusRef.current = onFocus;
  onInteractRef.current = onInteract;

  const name = useCallback(
    (code) => countryNames[code]?.[locale] || countryNames[code]?.de || code,
    [locale],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const futura =
      getComputedStyle(wrap).getPropertyValue("--font-futura").trim() ||
      "Futura, Arial, sans-serif";

    let earth = null;
    let borders = {};
    let alive = true;
    let W = 0; // tamaño interno del canvas
    let H = 0;
    let cssW = 0;
    let cssH = 1;
    let scale = 1; // px internos por px de CSS
    let img = null;
    let buf32 = null;
    // cámara: centro (lon/lat en grados) y zoom
    const cam = { lon: -68, lat: -8, k: 1 };
    let fly = null; // { from, to, start, dur, bump }
    let active = null; // país enfocado
    let hover = null;
    let tourIdx = 0;
    let holdUntil = 0;
    let touring = !reduce;
    let lastUser = 0;
    let visible = false;
    let raf = 0;
    let lastDraw = 0;
    let dirty = true;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      cssW = Math.max(1, rect.width);
      cssH = Math.max(1, rect.height);
      setRoomy(cssW >= 600);
      // resolución acotada: el globo se calcula punto por punto
      const maxInternal = full ? 560 : 300;
      scale = Math.min(window.devicePixelRatio || 1, 2, maxInternal / cssW);
      W = Math.max(1, Math.round(cssW * scale));
      H = Math.max(1, Math.round(cssH * scale));
      canvas.width = W;
      canvas.height = H;
      img = ctx.createImageData(W, H);
      buf32 = new Uint32Array(img.data.buffer);
      dirty = true;
    };

    // centro del globo en x: en el pase, corrido a la derecha para que la
    // ficha (fija a la izquierda) nunca tape el país
    // En pantallas angostas (teléfono) la ficha va abajo y el globo sube.
    // Angosto pero apaisado (el pase dentro del hero de /order/abo): la ficha
    // sigue a la izquierda, más pegada al borde, y el globo se corre más.
    const narrow = () => full && cssW < 560 && cssW < cssH * 1.25;
    const squat = () => full && cssW < 560 && !narrow();
    const fitted = full && fit;
    const CX = () =>
      fitted
        ? W / 2
        : W / 2 + (full && !narrow() ? W * (squat() ? 0.22 : 0.16) : 0);
    const CY = () =>
      fitted ? H * 0.27 : H / 2 - (narrow() ? H * 0.17 : 0);
    const radius = () =>
      fitted
        ? Math.min(W * 0.45, H * 0.255)
        : Math.min(W, H) * (full ? 0.4 : 0.46) * cam.k;

    // lon/lat → pantalla (px internos); z > 0 = cara visible
    const project = (lon, lat) => {
      const l = lon * DEG;
      const p = lat * DEG;
      const l0 = cam.lon * DEG;
      const p0 = cam.lat * DEG;
      const cosp = Math.cos(p);
      const dl = l - l0;
      const x = cosp * Math.sin(dl);
      const y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * cosp * Math.cos(dl);
      const z = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * cosp * Math.cos(dl);
      const R = radius();
      return { x: CX() + x * R, y: CY() - y * R, z, nx: x, ny: y };
    };

    // pantalla (px internos) → lon/lat, o null fuera del globo
    const unproject = (sx, sy) => {
      const R = radius();
      const x = (sx - CX()) / R;
      const y = (CY() - sy) / R;
      const r2 = x * x + y * y;
      if (r2 > 1) return null;
      const z = Math.sqrt(1 - r2);
      const p0 = cam.lat * DEG;
      const lat = Math.asin(y * Math.cos(p0) + z * Math.sin(p0));
      const lon =
        cam.lon * DEG + Math.atan2(x, z * Math.cos(p0) - y * Math.sin(p0));
      return { lon: wrap180(lon / DEG), lat: lat / DEG };
    };

    const countryAt = (lon, lat) => {
      for (const [code, { rings }] of Object.entries(borders)) {
        if (!countryCoordinates[code]) continue;
        if (rings.some((r) => pointInRing(lon, lat, r))) return code;
      }
      return null;
    };

    const drawEarth = () => {
      buf32.fill(0);
      if (!earth) return;
      const R = radius();
      const cx = CX();
      const cy = CY();
      const p0 = cam.lat * DEG;
      const sinP = Math.sin(p0);
      const cosP = Math.cos(p0);
      const l0 = cam.lon * DEG;
      const { data: tex, w: TW, h: TH } = earth;
      const [Lx, Ly, Lz] = LIGHT;
      const y0 = Math.max(0, Math.floor(cy - R));
      const y1 = Math.min(H - 1, Math.ceil(cy + R));
      for (let py = y0; py <= y1; py++) {
        const y = (cy - py - 0.5) / R;
        const yy = 1 - y * y;
        if (yy <= 0) continue;
        const half = Math.sqrt(yy) * R;
        const x0 = Math.max(0, Math.floor(cx - half));
        const x1 = Math.min(W - 1, Math.ceil(cx + half));
        const row = py * W;
        for (let px = x0; px <= x1; px++) {
          const x = (px + 0.5 - cx) / R;
          const r2 = x * x + y * y;
          if (r2 >= 1) continue;
          const z = Math.sqrt(1 - r2);
          const lat = Math.asin(y * cosP + z * sinP);
          const lon = l0 + Math.atan2(x, z * cosP - y * sinP);
          let u = (lon / (2 * Math.PI) + 0.5) % 1;
          if (u < 0) u += 1;
          const tx = (u * TW) | 0;
          const ty = Math.min(TH - 1, ((0.5 - lat / Math.PI) * TH) | 0);
          const ti = (ty * TW + tx) * 4;
          // luz suave + halo celeste en el borde (como el shader del globo real)
          const lam = x * Lx + y * Ly + z * Lz;
          const shade = 0.32 + 0.9 * (lam > 0 ? lam : 0);
          const rim = Math.pow(1 - z, 2.6) * 0.75;
          let r = tex[ti] * shade;
          let g = tex[ti + 1] * shade;
          let b = tex[ti + 2] * shade;
          r += (77 - r) * rim;
          g += (153 - g) * rim;
          b += (255 - b) * rim;
          // borde antialias
          const edge = Math.min(1, (1 - Math.sqrt(r2)) * R * 1.2);
          const a = (255 * edge) | 0;
          buf32[row + px] =
            (a << 24) |
            ((b > 255 ? 255 : b | 0) << 16) |
            ((g > 255 ? 255 : g | 0) << 8) |
            (r > 255 ? 255 : r | 0);
        }
      }
    };

    const drawCountry = (code, strong) => {
      const c = borders[code];
      if (!c) return;
      const color = countryColors[code] || "#89B881";
      const R = radius();
      ctx.beginPath();
      for (const ring of c.rings) {
        ring.forEach(([lon, lat], i) => {
          const q = project(lon, lat);
          let { x, y } = q;
          if (q.z < 0) {
            // detrás del horizonte: se apoya en el borde del disco
            const n = Math.hypot(q.nx, q.ny) || 1;
            x = CX() + (q.nx / n) * R;
            y = CY() - (q.ny / n) * R;
          }
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
      }
      ctx.globalAlpha = strong ? 0.5 : 0.3;
      ctx.fillStyle = color;
      ctx.fill("evenodd");
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = 1.4 * scale;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.globalAlpha = 1;
    };

    const drawMarkers = () => {
      const now = performance.now();
      for (const code of Object.keys(borders)) {
        const at = countryCoordinates[code];
        if (!at) continue;
        const q = project(at.lon, at.lat);
        if (q.z < 0.12) continue;
        const fade = Math.min(1, (q.z - 0.12) / 0.25);
        const color = countryColors[code] || "#89B881";
        const big = code === active || code === hover;
        ctx.globalAlpha = fade;
        if (big) {
          // círculo "ila" del globo real, con pulso
          const m = (full ? 12 : 9) * scale;
          const pulse = (now % 1600) / 1600;
          ctx.beginPath();
          ctx.arc(q.x, q.y, m + pulse * 10 * scale, 0, Math.PI * 2);
          ctx.strokeStyle = color;
          ctx.globalAlpha = fade * (1 - pulse) * 0.8;
          ctx.lineWidth = 2 * scale;
          ctx.stroke();
          ctx.globalAlpha = fade;
          ctx.beginPath();
          ctx.arc(q.x, q.y, m, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.shadowColor = "rgba(0,0,0,0.5)";
          ctx.shadowBlur = 4 * scale;
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.lineWidth = 1.6 * scale;
          ctx.strokeStyle = "#fff";
          ctx.stroke();
          ctx.fillStyle = readable(color);
          ctx.font = `800 ${(full ? 11.5 : 8.5) * scale}px ${futura}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("ila", q.x, q.y + 0.6 * scale);
        } else {
          ctx.beginPath();
          ctx.arc(q.x, q.y, (full ? 3.6 : 2.4) * scale, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
          ctx.lineWidth = 1 * scale;
          ctx.strokeStyle = "rgba(255,255,255,0.9)";
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };

    const drawGlow = () => {
      const R = radius();
      const g = ctx.createRadialGradient(
        CX(),
        CY(),
        R * 0.96,
        CX(),
        CY(),
        R * 1.16,
      );
      g.addColorStop(0, "rgba(77,153,255,0.55)");
      g.addColorStop(1, "rgba(77,153,255,0)");
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
    };

    const placeCard = () => {
      const card = cardRef.current;
      if (!card) return;
      const at = active && countryCoordinates[active];
      if (!at) return;
      const q = project(at.lon, at.lat);
      const rect = wrap.getBoundingClientRect();
      // fija a la izquierda (al lado de la flecha del pase), centrada en
      // altura; el país queda a la derecha, a la vista
      const ch = card.offsetHeight;
      if (fitted) {
        // debajo del globo entero
        const cw = card.offsetWidth;
        const left = Math.max(12, (rect.width - cw) / 2);
        card.style.transform = `translate(${left}px, ${Math.max(rect.height * 0.55, rect.height - ch)}px)`;
      } else if (narrow()) {
        const cw = card.offsetWidth;
        const left = Math.max(12, (rect.width - cw) / 2);
        card.style.transform = `translate(${left}px, ${Math.max(12, rect.height - ch - 34)}px)`;
      } else {
        const top = Math.max(12, (rect.height - ch) / 2 - 12);
        card.style.transform = `translate(${squat() ? 14 : 64}px, ${top}px)`;
      }
      card.style.opacity = q.z > 0.2 ? "1" : "0";
    };

    const draw = () => {
      if (!img) return;
      drawEarth();
      ctx.putImageData(img, 0, 0);
      if (hover && hover !== active) drawCountry(hover, false);
      if (active) drawCountry(active, true);
      drawMarkers();
      drawGlow();
      if (full) placeCard();
    };

    const setActive = (code) => {
      active = code;
      const label = code ? name(code) : null;
      if (!code) {
        setFocus(null);
        onFocusRef.current?.(null);
        return;
      }
      setFocus({ code, total: null, latest: [] });
      onFocusRef.current?.({ name: label, total: null });
      loadPreview(code, locale).then((d) => {
        if (!alive || active !== code || !d) return;
        setFocus({ code, total: d.total, latest: d.latest || [] });
        onFocusRef.current?.({ name: label, total: d.total });
      });
    };

    const flyTo = (code, now) => {
      const at = countryCoordinates[code];
      if (!at) return;
      loadPreview(code, locale); // que la ficha llegue con el vuelo
      const to = {
        lon: at.lon,
        lat: at.lat - (full ? 3 : 0),
        // en la baldosa, sin zoom: el globo se ve siempre redondo
        k: full && !fitted ? zoomFor(borders[code]?.span) : 1,
      };
      const dist = Math.hypot(wrap180(to.lon - cam.lon), to.lat - cam.lat);
      if (reduce) {
        Object.assign(cam, to);
        setActive(code);
        dirty = true;
        return;
      }
      setActive(null);
      fly = {
        from: { ...cam },
        to,
        start: now,
        dur: FLY_MS,
        bump: full && !fitted ? Math.min(0.55, dist / 90) : 0,
        code,
      };
    };

    const step = (now) => {
      raf = requestAnimationFrame(step);
      if (!visible || document.hidden) return;
      // ~30 cuadros por segundo alcanzan y cuidan la batería
      if (now - lastDraw < 32) return;
      lastDraw = now;

      if (fly) {
        const p = Math.min(1, (now - fly.start) / fly.dur);
        const e = ease(p);
        cam.lon = fly.from.lon + wrap180(fly.to.lon - fly.from.lon) * e;
        cam.lat = fly.from.lat + (fly.to.lat - fly.from.lat) * e;
        cam.k =
          fly.from.k +
          (fly.to.k - fly.from.k) * e -
          fly.bump * Math.sin(Math.PI * p);
        dirty = true;
        if (p >= 1) {
          const code = fly.code;
          fly = null;
          setActive(code);
          holdUntil = now + HOLD_MS;
        }
      } else if (touring && borders && Object.keys(borders).length) {
        // deriva lenta mientras muestra un país: el globo nunca queda quieto
        cam.lon -= 0.04;
        dirty = true;
        if (now >= holdUntil) {
          flyTo(TOUR[tourIdx % TOUR.length], now);
          tourIdx++;
        }
      } else if (userMode && !reduce && now - lastUser > IDLE_RESUME_MS) {
        api.current.resume?.();
      }
      if (active || hover) dirty = true; // pulso del círculo
      if (dirty) {
        draw();
        dirty = false;
      }
    };

    // estado del modo usuario visible para el bucle
    let userMode = false;
    const takeControl = () => {
      lastUser = performance.now();
      if (!userMode) {
        userMode = true;
        userModeRef.current = true;
        touring = false;
        fly = null;
        setUserMode(true);
        onInteractRef.current?.();
      }
    };
    api.current.takeControl = takeControl;
    api.current.resume = () => {
      userMode = false;
      userModeRef.current = false;
      setUserMode(false);
      touring = !reduce;
      holdUntil = 0;
      hover = null;
    };

    // ── punteros ──
    let drag = null;
    const toInternal = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H,
      };
    };
    const onDown = (e) => {
      const p = toInternal(e);
      if (!unproject(p.x, p.y)) return; // fuera del globo: nada
      drag = {
        x: e.clientX,
        y: e.clientY,
        lon: cam.lon,
        lat: cam.lat,
        moved: false,
        id: e.pointerId,
      };
      canvas.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e) => {
      if (drag && e.pointerId === drag.id) {
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) > 5) {
          drag.moved = true;
          takeControl();
        }
        if (drag.moved) {
          const R = radius() / scale;
          cam.lon = drag.lon - dx / R / DEG;
          cam.lat = Math.max(-60, Math.min(60, drag.lat + dy / R / DEG));
          lastUser = performance.now();
          dirty = true;
        }
        return;
      }
      if (e.pointerType !== "mouse") return;
      const p = toInternal(e);
      const ll = unproject(p.x, p.y);
      const code = ll ? countryAt(ll.lon, ll.lat) : null;
      if (code !== hover) {
        hover = code;
        canvas.style.cursor = code ? "pointer" : ll ? "grab" : "default";
        dirty = true;
      }
    };
    const onUp = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const wasTap = !drag.moved;
      drag = null;
      if (!wasTap) return;
      const p = toInternal(e);
      const ll = unproject(p.x, p.y);
      const code = ll ? countryAt(ll.lon, ll.lat) : null;
      takeControl();
      if (code) flyTo(code, performance.now());
    };
    const onLeave = () => {
      if (hover) {
        hover = null;
        dirty = true;
      }
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", () => (drag = null));
    canvas.addEventListener("pointerleave", onLeave);

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    // Solo carga y anima con el globo a la vista
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !earth) {
          Promise.all([loadEarth(), loadBorders()])
            .then(([e, b]) => {
              if (!alive) return;
              earth = e;
              borders = b;
              setReady(true);
              if (reduce) {
                cam.k = 1.1;
                setActive("BRA");
              }
              dirty = true;
            })
            .catch(() => {});
        }
      },
      { rootMargin: "100px" },
    );
    io.observe(wrap);
    raf = requestAnimationFrame(step);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
    };
    // name/locale cambian solo con el idioma: se rearma el globo
  }, [full, fit, locale, name]);

  const countryName = focus ? name(focus.code) : "";
  // el pase y la baldosa tienen su propio gesto de deslizar: el globo lo frena
  const stop = (e) => e.stopPropagation();

  // copia que vuela del botón "+" a la pila (como flyToPile del GlobeMap)
  const flyToPile = (fromEl, title) => {
    const wrap = wrapRef.current;
    const pileEl = pileRef.current;
    if (!wrap || !fromEl || !pileEl) return;
    const w = wrap.getBoundingClientRect();
    const a = fromEl.getBoundingClientRect();
    const b = pileEl.getBoundingClientRect();
    const clone = document.createElement("div");
    clone.textContent = title;
    clone.style.cssText = `position:absolute;left:${a.left - w.left - 150}px;top:${a.top - w.top - 4}px;width:170px;padding:4px 6px;z-index:30;pointer-events:none;font-size:11px;line-height:1.2;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:rgba(10,10,10,.92);border:2px solid #89B881;box-shadow:0 8px 24px rgba(0,0,0,.5);`;
    wrap.appendChild(clone);
    const dx = b.left + b.width / 2 - (a.left - 65);
    const dy = b.top + 14 - a.top;
    const anim = clone.animate(
      [
        { transform: "translate(0,0) scale(1)", opacity: 1 },
        {
          transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(.75)`,
          opacity: 0.95,
          offset: 0.6,
        },
        { transform: `translate(${dx}px, ${dy}px) scale(.2)`, opacity: 0.2 },
      ],
      { duration: 700, easing: "cubic-bezier(0.5, -0.3, 0.3, 1)" },
    );
    anim.onfinish = () => {
      clone.remove();
      pileEl.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(1.08)" },
          { transform: "scale(1)" },
        ],
        { duration: 300, easing: "ease-out" },
      );
    };
  };
  const pileRefIds = useRef(new Set());
  pileRefIds.current = new Set(pile.map((x) => x.id));
  const inPile = (id) => pile.some((x) => x.id === id);
  const addToPile = (a, el) => {
    if (inPile(a.id)) {
      setPile((p) => p.filter((x) => x.id !== a.id));
      return;
    }
    flyToPile(el, a.title);
    // la pila aparece con el primero: se agrega cuando ya existe el destino
    setPile((p) => [...p, { id: a.id, title: a.title, edition: a.edition }]);
  };

  // Recorrido solo: en cada país se suma un artículo a la expedición
  useEffect(() => {
    if (!full || !focus?.latest?.length || userModeRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const a = focus.latest[0];
    const id = setTimeout(() => {
      if (userModeRef.current) return;
      if (pileRefIds.current.has(a.id)) return;
      const btn = cardRef.current?.querySelector(`[data-add="${a.id}"]`);
      flyToPile(btn, a.title);
      setPile((p) =>
        p.some((x) => x.id === a.id)
          ? p
          : [...p, { id: a.id, title: a.title, edition: a.edition }],
      );
    }, 1500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, full]);

  const shownCount = Math.min(focus?.latest?.length || 0, fit ? 3 : 4);

  return (
    <div
      ref={wrapRef}
      role="img"
      aria-label={t("aria")}
      onTouchStart={stop}
      onTouchEnd={stop}
      className={`relative select-none ${full ? "h-full w-full" : ""} ${className}`}
      style={full ? undefined : { width: size, height: size }}
    >
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${
          ready ? "opacity-100" : "opacity-0"
        }`}
        style={{ touchAction: "pan-y" }}
      />

      {full && (
        <>
          <style>{`
            .globila-row { animation: globilaRow 0.45s cubic-bezier(0.16, 1, 0.3, 1) both; }
            @keyframes globilaRow {
              from { opacity: 0; transform: translateX(-8px); }
              to { opacity: 1; transform: none; }
            }
            @media (prefers-reduced-motion: reduce) {
              .globila-row { animation: none; }
            }
          `}</style>
          {/* Ficha del país: la misma del globo real */}
          <div
            ref={cardRef}
            className="pointer-events-none absolute left-0 top-0 w-[240px] transition-opacity duration-300 sm:w-[270px]"
            style={{ opacity: 0 }}
            aria-live="polite"
          >
            {focus && (
              <div className="pointer-events-auto border border-white/15 border-t-2 border-t-[#89B881] bg-[rgba(10,10,10,0.92)] px-4 py-3 shadow-[0_10px_25px_rgba(0,0,0,0.35)] backdrop-blur">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-white">
                    <span
                      className="text-sm font-bold text-[#557a4c]"
                      style={{
                        fontFamily: "var(--font-futura), Arial, sans-serif",
                      }}
                    >
                      ila
                    </span>
                  </span>
                  <span className="text-base font-bold text-white">
                    {countryName}
                  </span>
                </div>
                <div className="my-2 h-px bg-white/15" />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[22px] font-bold leading-none tabular-nums text-white">
                    {focus.total ?? "…"}
                  </span>
                  <span className="text-xs text-gray-400">{t("articles")}</span>
                </div>
                {/* los últimos artículos, entrando de a uno: que se vea la lista */}
                {focus.latest.length > 0 && (
                  <ul className="mt-2 space-y-1.5 border-l border-white/15 pl-2.5">
                    {focus.latest.slice(0, fit ? 3 : 4).map((a, i) => (
                      <li
                        key={a.id}
                        className="globila-row"
                        style={{ animationDelay: `${i * 140}ms` }}
                      >
                        <span className="flex items-center gap-2">
                          <a
                            href={a.href}
                            target="_blank"
                            rel="noopener"
                            className="flex min-w-0 flex-1 items-baseline gap-2 text-[12px] leading-snug text-gray-200 hover:text-white"
                          >
                            <span className="line-clamp-1 min-w-0 flex-1">
                              {a.title}
                            </span>
                            {a.edition && (
                              <span className="shrink-0 text-[10px] tabular-nums text-gray-500">
                                ila {a.edition}
                              </span>
                            )}
                          </a>
                          {/* "+" de GLOBila: a la expedición */}
                          <button
                            type="button"
                            data-add={a.id}
                            onClick={(e) => {
                              api.current.takeControl?.();
                              addToPile(a, e.currentTarget);
                            }}
                            aria-label={inPile(a.id) ? t("inPile") : t("add")}
                            title={inPile(a.id) ? t("inPile") : t("add")}
                            className={`flex h-5 w-5 shrink-0 items-center justify-center border text-[12px] font-bold leading-none transition-colors ${
                              inPile(a.id)
                                ? "border-[#557a4c] bg-[#557a4c] text-white"
                                : "border-white/30 text-white/80 hover:border-[#89B881] hover:text-white"
                            }`}
                          >
                            {inPile(a.id) ? "✓" : "+"}
                          </button>
                        </span>
                      </li>
                    ))}
                    {focus.total > shownCount && (
                      <li
                        className="globila-row text-[11px] text-gray-500"
                        style={{
                          animationDelay: `${shownCount * 140}ms`,
                        }}
                      >
                        {t("more", {
                          count: focus.total - shownCount,
                        })}
                      </li>
                    )}
                  </ul>
                )}
                <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-[#89B881]">
                  <span className="h-1.5 w-1.5 bg-[#89B881]" />
                  {t("exploreAll")}
                </div>
              </div>
            )}
          </div>

          {/* Pila de la expedición (como en GLOBila): cuenta y los últimos */}
          <div
            ref={pileRef}
            className={`absolute right-3 top-3 z-20 transition-opacity duration-300 ${roomy ? "w-[190px]" : "w-[132px]"} ${
              pile.length ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            <div className="flex items-center justify-between border border-[#89B881]/40 bg-black/75 px-2.5 py-1.5 backdrop-blur">
              <span className="text-[10px] font-bold uppercase tracking-wide text-[#89B881]">
                {t("pileTitle")}
              </span>
              <span className="flex h-5 min-w-[20px] items-center justify-center bg-[#557a4c] px-1 text-[11px] font-bold tabular-nums text-white">
                {pile.length}
              </span>
            </div>
            <ul className={`mt-1 space-y-1 ${roomy ? "" : "hidden"}`}>
              {pile
                .slice(-3)
                .reverse()
                .map((a) => (
                  <li
                    key={a.id}
                    className="globila-row flex items-start gap-1.5 border border-white/10 bg-black/70 px-2 py-1.5 backdrop-blur"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 block text-[11px] font-semibold leading-snug text-gray-100">
                        {a.title}
                      </span>
                      {a.edition && (
                        <span className="text-[9.5px] tabular-nums text-gray-500">
                          № {a.edition}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        api.current.takeControl?.();
                        setPile((p) => p.filter((x) => x.id !== a.id));
                      }}
                      aria-label={t("remove")}
                      title={t("remove")}
                      className="shrink-0 text-[11px] leading-none text-white/50 hover:text-red-300"
                    >
                      ✕
                    </button>
                  </li>
                ))}
            </ul>
          </div>

          {/* Ayuda / volver al recorrido */}
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/70">
              {showHint ? t("hint") : ""}
            </span>
            {userMode && (
              <button
                type="button"
                onClick={() => api.current.resume?.()}
                className="pointer-events-auto bg-white/90 px-2.5 py-1 text-[11px] font-bold text-[#2c4327] shadow hover:bg-white"
              >
                ↻ {t("resume")}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
