// "Erste Schritte" del DIGIabo: qué funciones ya probó la persona.
//
// Guardado mixto (decisión 2026-12-17): lo que ya está en la base se lee de ahí
// en la Übersicht (favoritos, expediciones); lo demás se anota acá, en el
// navegador, en el momento en que la persona lo usa DE VERDAD:
//   listen  → empezó a sonar un artículo (ArticleListenProvider.start)
//   reader  → se abrió el modo lectura (ReadingMode)
//   globila → abrió un país en el globo (GlobeMap.openPanel)
//   pdf     → abrió o bajó un dossier del PDF-Archiv (PdfDossiers)
//   favorite→ tocó "Artikel merken" (además de lo que diga la base)
// Es por equipo: lo hecho en el teléfono no se tilda en la computadora. Cuando
// se mida el uso en la base (roadmap DIGIabo), pasar esto a la base.

const KEY = "ila-digiabo-steps";
export const HIDDEN_KEY = "ila-digiabo-steps-hidden";
export const DONE_SEEN_KEY = "ila-digiabo-steps-done-seen";
// "Noch einmal ansehen": desde ahí cuenta solo lo que se vuelva a hacer
// (no lo que ya estaba en la base), si no la tarjeta volvería medio tildada
export const RESTART_KEY = "ila-digiabo-steps-restarted";
const EVENT = "ila-digiabo-step";
// recorridos de cada pantalla (StepTour): se vuelven a mostrar al empezar de nuevo
const TOUR_KEYS = [
  "ila-reader-tour-seen",
  "ila-pdf-tour-seen",
  "ila-pdfreader-tour-seen",
];

export function readSteps() {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(KEY) || "{}") || {};
  } catch {
    return {};
  }
}

export function markStep(step) {
  if (typeof window === "undefined") return;
  try {
    const steps = readSteps();
    if (steps[step]) return;
    steps[step] = Date.now();
    window.localStorage.setItem(KEY, JSON.stringify(steps));
    window.dispatchEvent(new CustomEvent(EVENT, { detail: step }));
  } catch {
    // sin localStorage (modo privado estricto): no se recuerda, no pasa nada
  }
}

// Avisa cuando se marca un paso en esta pestaña (p. ej. bajar un PDF desde el
// panel) o en otra (evento "storage").
export function onStepsChange(cb) {
  const onStorage = (e) => e.key === KEY && cb();
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function getFlag(key) {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function setFlag(key) {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // idem
  }
}

// Empezar los primeros pasos de nuevo: tarjeta sin tildes y los recorridos de
// cada pantalla otra vez a la vista.
export function restartSteps() {
  try {
    const ls = window.localStorage;
    [KEY, HIDDEN_KEY, DONE_SEEN_KEY, ...TOUR_KEYS].forEach((k) =>
      ls.removeItem(k),
    );
    TOUR_KEYS.forEach((k) => window.sessionStorage.removeItem(`${k}-at`));
    ls.setItem(RESTART_KEY, "1");
    window.dispatchEvent(new CustomEvent(EVENT, { detail: null }));
  } catch {
    // idem
  }
}
