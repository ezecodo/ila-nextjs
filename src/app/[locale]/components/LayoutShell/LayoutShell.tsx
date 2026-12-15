"use client";

import { usePathname } from "next/navigation";
import { ReactNode } from "react";
import Header from "../Header";
import Footer from "../Footer";
import InstagramVisit from "../InstagramVisit/InstagramVisit";
import PendingFavoriteSaver from "../FavoriteButton/PendingFavoriteSaver";

export default function LayoutShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const hideLayout = pathname === "/de/links" || pathname === "/es/links";

  if (hideLayout) {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col min-h-screen overflow-x-clip">
      <Header />
      {/* pt en px: compensa el header fijo de 56px, que no crece con la escala de fuente */}
      <main className="flex-grow w-full px-2 sm:px-3 md:px-4 lg:px-6 pt-[64px] lg:pt-0">
        {children}
      </main>
      <Footer />
      <PendingFavoriteSaver />
      <InstagramVisit />
    </div>
  );
}
