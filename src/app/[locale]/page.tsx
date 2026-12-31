"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import LatestEdition1 from "./components/Editions/LatestEdition1";
import CarouselFromDb from "./components/Articles/CarouselFromDb/CarouselFromDb";
import DigitalAboBand from "./components/DigitalAboBand/DigitalAboBand";
import ArchiveMobile from "./components/Banners/SlideBanner/ArchiveMobile";
import DynamicBanner from "./components/DynamicBanner/DynamicBanner";

export default function Home() {
  const pathname = usePathname();

  useEffect(() => {
    // Lógica del scroll hash
    if (pathname === "/" && window.location.hash === "#dossiers") {
      const el = document.getElementById("dossiers");
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      }
    }
  }, [pathname]);

  return (
    <div className="w-full px-0">
      <main className="w-full">
        <div className="w-full">
          <DynamicBanner position="top" />
          <CarouselFromDb placement="top" />

          <div id="dossiers" className="scroll-mt-[120px] mt-1 lg:mt-0">
            <LatestEdition1 />
          </div>

          {/* Hasta lg: primer carrusel, Digital-Abo, los demás carruseles y el
              archivo al final. En la computadora, el abo va primero. */}
          <div className="flex flex-col lg:block">
            <div className="order-2">
              <DigitalAboBand />
            </div>
            <CarouselFromDb
              placement="after"
              firstClassName="order-1"
              restClassName="order-3"
            />
            <ArchiveMobile className="order-4 my-10" />
          </div>
        </div>
      </main>
    </div>
  );
}
