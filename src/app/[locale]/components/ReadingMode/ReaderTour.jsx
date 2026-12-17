"use client";

import StepTour from "../DigiAboOffer/StepTour";

// Recorrido del modo lectura (primeros pasos del DIGIabo): tamaño de letra,
// ancho (no existe en el teléfono), colores y «Anhören» (si está disponible).
const ORDER = ["font", "width", "theme", "listen"];

export default function ReaderTour({ rootRef }) {
  return (
    <StepTour
      rootRef={rootRef}
      attr="data-reader-tour"
      order={ORDER}
      seenKey="ila-reader-tour-seen"
      titleKey="reader_tour_title"
      textPrefix="reader_tour_"
    />
  );
}
