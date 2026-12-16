"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

// Índice del dossier, renglón por renglón, con los vínculos a los artículos.
// Lo usan la página del dossier (/editions/[id]) y el panel "Editorial und
// Inhalt" de la portada. `contents` = parseTableOfContents(...) de
// @/lib/parseToc. Las acciones de admin (vincular/desvincular) aparecen solo si
// se pasan onManualMatch/onRemoveMatch. `expanded`/`onExpandedChange` son
// opcionales: sin ellos, el "mostrar más" se maneja solo.
export default function DossierToc({
  contents,
  articles = [],
  locale,
  isAdmin = false,
  manualMatches = {},
  onManualMatch,
  onRemoveMatch,
  onArticleClick,
  articleRefs,
  expanded,
  onExpandedChange,
  variant = "cards",
}) {
  const t = useTranslations("dossiers");
  const isES = locale === "es";
  const [ownExpanded, setOwnExpanded] = useState(false);
  const isExpanded = expanded ?? ownExpanded;
  const setIsExpanded = onExpandedChange ?? setOwnExpanded;

  // ✅ Evitar errores si parseTableOfContents() devuelve undefined
  const safeContents = Array.isArray(contents) ? contents : [];

  // ✅ Evita error de .slice si no es array
  const displayContents = isExpanded ? safeContents : safeContents.slice(0, 6);

  // Lista fina (panel de la portada): el Heft completo como en el impreso,
  // sin cajitas — secciones en rojo, página a la izquierda, sin "mostrar más".
  if (variant === "plain") {
    const titleOf = (a) =>
      isES && a.matchedArticle?.isTranslatedES && a.matchedArticle?.titleES
        ? a.matchedArticle.titleES
        : a.title;
    const authorOf = (a) =>
      a.author ? (isES ? a.author.replace(/^von\s+/i, "") : a.author) : null;
    return (
      <ol className="border-t border-gray-200 dark:border-gray-700">
        {safeContents.map((a) => {
          if (a.isSection) {
            return (
              <li
                key={a.id}
                className="pb-1 pt-5 text-[12px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400"
              >
                {a.title}
              </li>
            );
          }
          if (a.isFooter || a.isTopic || (!a.isLinked && !a.pageNumber)) {
            return (
              <li
                key={a.id}
                className="whitespace-pre-line py-1.5 text-[13px] italic leading-snug text-gray-500 dark:text-gray-400"
              >
                {a.title}
              </li>
            );
          }
          const href = a.matchedArticle?.legacyPath
            ? `/${locale}${a.matchedArticle.legacyPath}`
            : null;
          return (
            <li
              key={a.id}
              className="flex items-baseline gap-3 border-b border-gray-100 py-2 last:border-b-0 dark:border-gray-800"
            >
              <span className="w-7 shrink-0 text-right text-[12px] tabular-nums text-gray-400">
                {a.pageNumber}
              </span>
              <div className="min-w-0 flex-1 leading-snug">
                {a.isExclusive && (
                  <span className="mr-1.5 inline-block bg-[#BD0E0D] px-1 py-px align-middle text-[10px] font-semibold uppercase tracking-wide text-white">
                    {t("tocExclusiveBadge")}
                  </span>
                )}
                {href ? (
                  <a
                    href={href}
                    onClick={
                      onArticleClick ? (e) => onArticleClick(a, e) : undefined
                    }
                    className="text-[15px] font-bold text-gray-900 hover:text-[#BD0E0D] hover:underline dark:text-gray-100"
                  >
                    {titleOf(a)}
                  </a>
                ) : (
                  <span className="text-[15px] font-semibold text-gray-700 dark:text-gray-300">
                    {titleOf(a)}
                  </span>
                )}
                {authorOf(a) && (
                  <span className="ml-1.5 text-[13px] text-gray-500 dark:text-gray-400">
                    {authorOf(a)}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <div className="space-y-2">
      {displayContents.map((article) => (
        <div
          key={article.id}
          id={`article-${article.id}`}
          ref={(el) => {
            if (!articleRefs) return;
            if (!articleRefs.current) articleRefs.current = {};
            articleRefs.current[`article-${article.id}`] = el;
          }}
          className={`group p-3 rounded-lg border transition-all duration-200 ${
            article.isLinked
              ? "border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-900/10 hover:bg-red-100 dark:hover:bg-red-900/20 shadow-sm hover:shadow cursor-pointer"
              : article.isSection
                ? "border-red-300 dark:border-red-700 bg-red-100 dark:bg-red-900/20"
                : article.isTopic
                  ? "border-red-200 dark:border-red-700 bg-red-50 dark:bg-red-900/15"
                  : article.isFooter
                    ? "border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50"
                    : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700"
          }`}
        >
          {article.isLinked ? (
            <a
              href={
                article.matchedArticle?.legacyPath
                  ? `/${locale}${article.matchedArticle.legacyPath}`
                  : "#"
              }
              onClick={
                onArticleClick ? (e) => onArticleClick(article, e) : undefined
              }
              className="block"
            >
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 group-hover:text-red-700 dark:group-hover:text-red-300 leading-snug mb-1">
                    {article.isExclusive && (
                      <span className="mr-2 inline-block rounded-none bg-[#BD0E0D] px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-white">
                        {t("tocExclusiveBadge")}
                      </span>
                    )}
                    {isES &&
                    article.matchedArticle?.isTranslatedES &&
                    article.matchedArticle?.titleES
                      ? article.matchedArticle.titleES
                      : article.title}
                  </h3>

                  {(isES && article.matchedArticle?.isTranslatedES
                    ? article.matchedArticle?.subtitleES || article.subtitle
                    : article.subtitle) && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 italic leading-relaxed mb-1">
                      {isES && article.matchedArticle?.isTranslatedES
                        ? article.matchedArticle?.subtitleES || article.subtitle
                        : article.subtitle}
                    </p>
                  )}

                  <div className="flex items-center gap-2 text-xs">
                    {article.author && (
                      <span className="text-gray-700 dark:text-gray-300 font-medium">
                        {isES
                          ? article.author.replace(/^von\s+/i, "")
                          : article.author}
                      </span>
                    )}
                    {article.pageNumber && (
                      <>
                        {article.author && (
                          <span className="text-gray-400">•</span>
                        )}
                        <span className="text-gray-400 dark:text-gray-600">
                          S. {article.pageNumber}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex-shrink-0 flex items-center gap-2">
                  {/* Botón desvincular para admin si es match manual */}
                  {isAdmin && manualMatches[article.title] && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onRemoveMatch?.(article.title);
                      }}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-red-200 dark:hover:bg-red-800"
                      title="Desvincular artículo"
                    >
                      <svg
                        className="w-4 h-4 text-red-600 dark:text-red-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    </button>
                  )}
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <svg
                      className="w-4 h-4 text-red-600 dark:text-red-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </a>
          ) : null}

          {/* 🔧 Admin: vínculo automático equivocado (p. ej. dos títulos
              parecidos que llevan al mismo artículo) → reasignar a mano.
              Queda como vínculo manual, que tiene prioridad y se puede
              quitar con la ✕ para volver al automático. */}
          {article.isLinked && isAdmin && !manualMatches[article.title] && (
            <select
              className="mt-2 w-full text-xs border border-gray-300 dark:border-gray-600 rounded px-2 py-1 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200"
              value=""
              onChange={(e) => onManualMatch?.(article.title, e.target.value)}
              title="Vinculado automáticamente — elegir otro artículo"
            >
              <option value="">
                🔗 Vinculado automáticamente — cambiar artículo…
              </option>
              {articles.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          )}

          {article.isLinked ? null : (
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <h3
                  className={`leading-snug ${
                    article.isSection
                      ? "text-base font-bold text-gray-900 dark:text-gray-100 tracking-normal mb-1"
                      : article.isTopic
                        ? "text-sm font-bold text-gray-800 dark:text-gray-100 mb-1"
                        : article.isFooter
                          ? "text-xs font-normal text-gray-500 dark:text-gray-500 italic"
                          : "text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1"
                  }`}
                >
                  {(isES &&
                  article.matchedArticle?.isTranslatedES &&
                  article.matchedArticle?.titleES
                    ? article.matchedArticle.titleES
                    : article.title
                  )
                    .split("\n")
                    .map((line, i, arr) => (
                      <span key={i}>
                        {line}
                        {i < arr.length - 1 && <br />}
                      </span>
                    ))}
                </h3>

                {article.subtitle && (
                  <p className="text-xs text-gray-600 dark:text-gray-400 italic leading-relaxed mb-1">
                    {article.subtitle}
                  </p>
                )}

                <div className="flex items-center gap-2 text-xs">
                  {article.author && (
                    <span className="text-gray-700 dark:text-gray-300 font-medium">
                      {article.author}
                    </span>
                  )}
                  {article.pageNumber && (
                    <>
                      {article.author && (
                        <span className="text-gray-400">•</span>
                      )}
                      <span className="text-gray-400 dark:text-gray-600">
                        S. {article.pageNumber}
                      </span>
                    </>
                  )}
                </div>

                {/* 🔧 Selector para admin - vincular artículo manualmente */}
                {isAdmin &&
                  !article.isSection &&
                  !article.isFooter &&
                  !article.isTopic && (
                    <div className="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                      <label className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                          />
                        </svg>
                        Vincular artículo:
                      </label>
                      <select
                        className="mt-1 w-full text-xs border border-gray-300 dark:border-gray-600 rounded px-2 py-1 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200"
                        defaultValue=""
                        onChange={(e) =>
                          onManualMatch?.(article.title, e.target.value)
                        }
                      >
                        <option value="">-- Seleccionar --</option>
                        {articles.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
              </div>
            </div>
          )}
        </div>
      ))}

      {/* ✅ Evitar error con contents.length */}
      {Array.isArray(safeContents) && safeContents.length > 6 && (
        <div className="text-center pt-4">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="inline-flex items-center px-4 py-2 text-xs font-medium text-red-700 dark:text-red-300 bg-white dark:bg-gray-800 border border-red-300 dark:border-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all duration-200 shadow-sm hover:shadow rounded"
          >
            {isExpanded ? (
              <>
                <svg
                  className="w-4 h-4 mr-1.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 15l7-7 7 7"
                  />
                </svg>
                {t("showLess")}
              </>
            ) : (
              <>
                <svg
                  className="w-4 h-4 mr-1.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
                {t("showMore", { count: safeContents.length - 6 })}
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
