"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { FaBookmark } from "react-icons/fa";
import { loadMyFavorites, setMyFavorite } from "./myFavorites";
import { takePendingFavorite } from "./pendingFavorite";

// Al iniciar sesión, guarda el artículo que quedó pendiente y avisa.
export default function PendingFavoriteSaver() {
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const locale = useLocale();
  const t = useTranslations("favorites");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!userId) return;
    const articleId = takePendingFavorite();
    if (!articleId) return;
    (async () => {
      const mine = await loadMyFavorites(userId);
      if (!mine.has(articleId)) {
        const res = await fetch("/api/articles/favorites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ articleId }),
        });
        if (!res.ok) throw new Error(`favorites: ${res.status}`);
        setMyFavorite(articleId, true);
      }
      setSaved(true);
    })().catch((err) =>
      console.error("No se pudo guardar el favorito pendiente:", err),
    );
  }, [userId]);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 8000);
    return () => clearTimeout(timer);
  }, [saved]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[72px] z-[60] flex justify-center px-3 lg:top-[212px]"
    >
      {saved && (
        <p className="pointer-events-auto flex items-center gap-3 border border-gray-200 bg-white px-4 py-3 text-[15px] text-gray-900 shadow-lg dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100">
          <FaBookmark aria-hidden="true" className="shrink-0 text-[#BD0E0D]" />
          {t("savedNotice")}
          <Link
            href={`/${locale}/dashboard-users`}
            onClick={() => setSaved(false)}
            className="font-bold underline underline-offset-4 hover:text-[#BD0E0D]"
          >
            {t("savedLink")}
          </Link>
        </p>
      )}
    </div>
  );
}
