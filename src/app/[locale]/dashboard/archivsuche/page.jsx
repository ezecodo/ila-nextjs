"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  badge,
  btnPrimary,
  btnRow,
  btnSecondary,
  input,
} from "../components/dashStyles";

// Archivsuche: encuentra artículos por su tema aunque usen otras palabras.
// La búsqueda la hace el servicio ila-rag — ver /api/admin/archive-search.

const STEP = 15;
const EXAMPLES = ["example1", "example2", "example3"];

function Result({ article, t }) {
  const { title, subtitle, path, issue, year, authors, excerpt } = article;
  return (
    <li className="border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-gray-600 dark:text-gray-400">
        <span className={badge}>{issue ? `ila ${issue}` : t("online")}</span>
        {year && <span>{year}</span>}
        {authors.length > 0 && (
          <span className="text-[#BD0E0D]">{authors.join(", ")}</span>
        )}
      </p>
      <h2 className="mt-2 text-[17px] font-bold leading-[1.25] text-gray-900 dark:text-gray-100">
        {path ? (
          // El índice es solo alemán: siempre la versión alemana del artículo.
          <a
            href={`/de${path}`}
            target="_blank"
            rel="noopener"
            className="hover:underline hover:decoration-[#BD0E0D] hover:decoration-2 hover:underline-offset-4"
          >
            {title}
          </a>
        ) : (
          title
        )}
      </h2>
      {subtitle && (
        <p className="mt-1 text-sm font-semibold text-gray-700 dark:text-gray-300">
          {subtitle}
        </p>
      )}
      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-gray-700 dark:text-gray-300">
        … {excerpt}
      </p>
    </li>
  );
}

export default function ArchiveSearchPage() {
  const { status } = useSession();
  const router = useRouter();
  const t = useTranslations("archiveSearch");
  const [text, setText] = useState("");
  const [searched, setSearched] = useState("");
  const [results, setResults] = useState(null);
  const [shown, setShown] = useState(STEP);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(null);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => () => request.current?.abort(), []);

  const search = async (value) => {
    const q = value.trim();
    if (!q) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setText(q);
    setSearched(q);
    setLoading(true);
    setFailed(false);
    setResults(null);
    setShown(STEP);
    try {
      const res = await fetch(
        `/api/admin/archive-search?q=${encodeURIComponent(q)}`,
        { signal: controller.signal },
      );
      if (!res.ok) throw new Error(res.status);
      setResults((await res.json()).results);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (request.current === controller) setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-3 py-4 md:px-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
        {t("title")}
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-gray-700 dark:text-gray-300">
        {t("intro")}
      </p>

      <form
        className="mt-5 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          search(text);
        }}
      >
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          autoFocus
          aria-label={t("label")}
          placeholder={t("placeholder")}
          className={`${input} min-w-0 flex-1 px-3 py-2 text-base`}
        />
        <button type="submit" disabled={!text.trim()} className={btnPrimary}>
          {t("search")}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[13px] text-gray-600 dark:text-gray-400">
          {t("examples")}
        </span>
        {EXAMPLES.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => search(t(key))}
            className={btnRow}
          >
            {t(key)}
          </button>
        ))}
      </div>

      <div className="mt-6" aria-live="polite">
        {loading && <p className="text-sm text-gray-600">{t("loading")}</p>}
        {failed && (
          <p className="border-l-4 border-[#BD0E0D] bg-white p-4 text-sm text-gray-800 dark:bg-gray-900 dark:text-gray-100">
            {t("error")}
          </p>
        )}
        {results && (
          <p className="mb-3 text-sm text-gray-600 dark:text-gray-400">
            {results.length
              ? t("closest", {
                  count: Math.min(shown, results.length),
                  query: searched,
                })
              : t("empty", { query: searched })}
          </p>
        )}
      </div>
      {results?.length > 0 && (
        <ol className="space-y-3">
          {results.slice(0, shown).map((article) => (
            <Result key={article.id} article={article} t={t} />
          ))}
        </ol>
      )}
      {results?.length > shown && (
        <button
          type="button"
          onClick={() => setShown(shown + STEP)}
          className={`${btnSecondary} mt-4 w-full sm:w-auto`}
        >
          {t("more")}
        </button>
      )}
    </div>
  );
}
