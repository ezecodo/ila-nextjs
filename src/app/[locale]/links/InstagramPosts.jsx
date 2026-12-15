"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { FaSearch } from "react-icons/fa";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BD0E0D]";
import {
  creditOf,
  monthYear,
  plainText,
} from "../dashboard/ila-stories/storyText";
import {
  ArticleTemplate,
  IssueTemplate,
  TextTemplate,
} from "../dashboard/ila-stories/StoryTemplates";

async function loadPosts(query, page, signal) {
  const params = new URLSearchParams({ q: query, page });
  const res = await fetch(`/api/social-posts/published?${params}`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return { ...(await res.json()), query, page };
}

// La misma imagen que se vio en Instagram, hecha con la misma plantilla.
function Post({ post }) {
  const t = useTranslations("instagramPosts");
  const [ratio, setRatio] = useState(null);
  const { article, lang } = post;

  // La plantilla necesita la proporción de la foto para elegir la composición.
  const photo = article && !article.usesCover ? article.image : null;
  useEffect(() => {
    if (!photo) return;
    const img = new window.Image();
    img.onload = () => setRatio(img.naturalWidth / img.naturalHeight);
    img.onerror = () => setRatio(1.5);
    img.src = photo;
    return () => {
      img.onload = img.onerror = null;
    };
  }, [photo]);

  const content = useMemo(() => {
    const props = {
      kind: "post",
      final: true,
      red: post.background === "red",
      issue: { ...post.issue, date: monthYear(post.issue.published, lang) },
    };
    if (!article) return <IssueTemplate {...props} />;
    if (photo && !ratio) return null;
    const shown = {
      ...article,
      lang,
      ratio,
      credit: article.captions.map(creditOf).find(Boolean) || "",
      opening: [plainText(article.previewText), plainText(article.content)]
        .filter(Boolean)
        .join("\n\n"),
    };
    return article.usesCover ? (
      <TextTemplate {...props} article={shown} />
    ) : (
      <ArticleTemplate {...props} article={shown} />
    );
  }, [post, article, lang, photo, ratio]);

  return (
    <a
      href={`/${lang}${post.path}?ig=links`}
      aria-label={
        article
          ? t("readArticle", { title: article.title })
          : t("seeIssue", { title: post.issue.title })
      }
      className={`block aspect-[4/5] overflow-hidden bg-gray-200 shadow-[0_1px_3px_rgba(0,0,0,0.12)] transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 dark:bg-gray-800 ${focusRing}`}
    >
      <span aria-hidden="true" className="block">
        {content}
      </span>
    </a>
  );
}

// Quien viene de un post toca acá la misma imagen y llega al artículo. Los más
// nuevos primero; los anteriores, con "Mehr anzeigen" o por título.
export default function InstagramPosts() {
  const t = useTranslations("instagramPosts");
  const [search, setSearch] = useState("");
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState("loading"); // "loading" | "ready" | "error"
  const [any, setAny] = useState(false); // ¿hay algún post publicado?
  const [searchable, setSearchable] = useState(false); // ¿más de una página?
  const query = search.trim();

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    const timer = setTimeout(
      () => {
        loadPosts(query, 1, controller.signal)
          .then((data) => {
            setResult(data);
            if (data.total) setAny(true);
            if (data.pages > 1) setSearchable(true);
            setStatus("ready");
          })
          .catch((err) => {
            if (err.name !== "AbortError") setStatus("error");
          });
      },
      query ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  async function loadMore() {
    setStatus("loading");
    try {
      const next = await loadPosts(result.query, result.page + 1);
      setResult((r) =>
        r.query === next.query && r.page === next.page - 1
          ? { ...next, posts: [...r.posts, ...next.posts] }
          : r,
      );
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }

  // Mientras carga la primera vez, el lugar reservado (así la página no salta);
  // si no hay ningún post publicado, la sección no existe.
  if (!any) {
    if (status !== "loading" || result) return null;
    return (
      <div aria-hidden="true" className="space-y-4">
        <div className="h-5 w-48 animate-pulse bg-gray-200 dark:bg-gray-800" />
        <div className="grid grid-cols-2 gap-3">
          <div className="aspect-[4/5] animate-pulse bg-gray-200 dark:bg-gray-800" />
          <div className="aspect-[4/5] animate-pulse bg-gray-200 dark:bg-gray-800" />
        </div>
      </div>
    );
  }

  // Un solo post va a todo el ancho: solo a media columna parece que falta algo.
  const single = !query && result.total === 1;

  return (
    <section>
      <div className="mb-4">
        <h2 className="flex items-center gap-2.5 text-[17px] font-bold leading-tight text-gray-900 dark:text-white">
          <span aria-hidden="true" className="h-4 w-1 bg-[#BD0E0D]" />
          {t("title")}
        </h2>
        <p className="mt-1 pl-[14px] text-[13px] leading-snug text-gray-600 dark:text-gray-400">
          {t(single ? "hintOne" : "hint")}
        </p>
      </div>
      {searchable && (
        <div className="relative mb-4">
          <FaSearch
            aria-hidden="true"
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
          />
          <input
            type="search"
            aria-label={t("searchLabel")}
            placeholder={t("searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-12 w-full rounded-none border border-gray-300 bg-white pl-9 pr-3 text-base text-gray-900 placeholder:text-gray-500 focus:border-[#BD0E0D] focus:outline-none focus:ring-1 focus:ring-[#BD0E0D] dark:border-gray-700 dark:bg-gray-900 dark:text-white"
          />
        </div>
      )}
      <div className={`grid gap-3 ${single ? "grid-cols-1" : "grid-cols-2"}`}>
        {result.posts.map((post) => (
          <Post key={post.id} post={post} />
        ))}
      </div>
      <p
        role="status"
        className="text-[14px] text-gray-700 empty:hidden dark:text-gray-300"
      >
        {status === "error"
          ? t("error")
          : result.posts.length
            ? ""
            : t(status === "ready" ? "none" : "loading")}
      </p>
      {result.page < result.pages && (
        <button
          type="button"
          onClick={loadMore}
          disabled={status === "loading"}
          className={`mt-4 min-h-12 w-full border border-gray-300 bg-white text-[15px] font-semibold text-gray-900 transition-colors hover:border-gray-500 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-900 dark:text-white ${focusRing}`}
        >
          {t(status === "loading" ? "loading" : "more")}
        </button>
      )}
    </section>
  );
}
