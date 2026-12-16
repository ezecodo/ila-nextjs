"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import LatestEdition1 from "./components/Editions/LatestEdition1";
import CarouselFromDb from "./components/Articles/CarouselFromDb/CarouselFromDb";
import DigitalAboBand from "./components/DigitalAboBand/DigitalAboBand";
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

          <DigitalAboBand />
          <CarouselFromDb placement="after" />
        </div>
      </main>
    </div>
  );
}
