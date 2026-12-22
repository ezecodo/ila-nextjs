// Barras inferiores del móvil (panel del Digital-Abo y panel de la redacción).
export const BOTTOM_NAV_HEIGHT = 60; // px

// --ila-bottom-nav: lo que ocupa la barra. Lo leen las otras piezas pegadas abajo
// (reproductor de expediciones, PDF de favoritos) para quedar encima.
export const BOTTOM_NAV_ROOM = `@media (max-width: 767px) {
  :root { --ila-bottom-nav: calc(${BOTTOM_NAV_HEIGHT}px + env(safe-area-inset-bottom)); }
  body { padding-bottom: var(--ila-bottom-nav); }
}`;
