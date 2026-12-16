"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

const GAP = 24;

// En el margen de la página, para no tapar el texto de las tarjetas.
function StripArrow({ side, onClick, label, disabled }) {
  const isPrev = side === "prev";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`absolute top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200 bg-white text-[#BD0E0D] shadow-md transition hover:border-[#BD0E0D] hover:bg-[#BD0E0D] hover:text-white disabled:pointer-events-none disabled:opacity-0 dark:border-gray-600 dark:bg-gray-800 dark:text-white ${
        isPrev ? "-left-[38px]" : "-right-[38px]"
      }`}
    >
      <svg
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2.5}
          d={isPrev ? "M15 19l-7-7 7-7" : "M9 5l7 7-7 7"}
        />
      </svg>
    </button>
  );
}

// Los demás artículos del Heft en una sola fila: 4 a la vista (3 por debajo de
// 1280px) y flechas a los lados para recorrerlos todos. Si entran todos, no
// hay flechas. El ancho de tarjeta es siempre el mismo: con 1 o 2 artículos
// no se estiran (una sola tarjeta ocupaba toda la fila, con la foto gigante).
//
// Es scroll nativo (sirve también el trackpad). Las tarjetas se montan a medida
// que se avanza: cada una descarga su foto original para medirla, y un Heft
// puede tener 60.
export default function ArticleStrip({ articles, renderArticle }) {
  const t = useTranslations("dossiers");
  const ref = useRef(null);
  const total = articles.length;
  const [view, setView] = useState({ first: 0, perView: 4, mounted: 8 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const item = el.firstElementChild;
      if (!item || !item.offsetWidth) return; // oculto en el móvil
      const step = item.offsetWidth + GAP;
      const first = Math.round(el.scrollLeft / step);
      const perView = Math.round((el.clientWidth + GAP) / step);
      setView((v) => {
        const mounted = Math.max(v.mounted, first + perView * 2);
        return v.first === first &&
          v.perView === perView &&
          v.mounted === mounted
          ? v
          : { first, perView, mounted };
      });
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, []);

  const { first, perView, mounted } = view;
  const last = Math.min(first + perView, total);
  const go = (direction) => {
    const el = ref.current;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches;
    el.scrollBy({
      left: direction * (el.clientWidth + GAP),
      behavior: smooth ? "smooth" : "auto",
    });
  };

  return (
    <section className="relative" style={{ "--lg-cols": 3, "--xl-cols": 4 }}>
      <div
        ref={ref}
        className="flex snap-x snap-mandatory gap-6 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [--cols:var(--lg-cols)] xl:[--cols:var(--xl-cols)]"
      >
        {articles.map((article, i) => (
          <div
            key={article.id}
            className="w-[calc((100%-(var(--cols)-1)*24px)/var(--cols))] shrink-0 snap-start"
          >
            {i < mounted && renderArticle(article)}
          </div>
        ))}
      </div>

      {total > perView && (
        <>
          <StripArrow
            side="prev"
            onClick={() => go(-1)}
            label={t("moreArticlesPrev")}
            disabled={first === 0}
          />
          <StripArrow
            side="next"
            onClick={() => go(1)}
            label={t("moreArticlesNext")}
            disabled={last >= total}
          />
          <div className="mt-4 flex items-center gap-4">
            <div className="relative h-0.5 flex-1 bg-gray-200 dark:bg-gray-700">
              <div
                className="absolute inset-y-0 bg-[#BD0E0D] transition-[left] duration-200"
                style={{
                  left: `${(first / total) * 100}%`,
                  width: `${(perView / total) * 100}%`,
                }}
              />
            </div>
            <span className="text-[13px] tabular-nums text-gray-500 dark:text-gray-400">
              {t("moreArticlesRange", { from: first + 1, to: last, total })}
            </span>
          </div>
        </>
      )}
    </section>
  );
}
