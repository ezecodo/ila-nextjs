"use client";

import { useLocale, useTranslations } from "next-intl";
import { FaCheck } from "react-icons/fa";

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BD0E0D]";
const TEXT_BUTTON = `min-h-11 text-sm underline underline-offset-4 hover:text-[#BD0E0D] disabled:opacity-50 ${FOCUS}`;

export function usePostDate() {
  const locale = useLocale();
  return (date) =>
    new Date(date).toLocaleDateString(locale, { dateStyle: "medium" });
}

// Debajo de los botones: en qué quedó la imagen que se está viendo.
export function PostStatus({ post, busy, publish }) {
  const t = useTranslations("ilaStories");
  const day = usePostDate();
  if (!post) return null;
  if (post.publishedAt)
    return (
      <div className="flex-none border-t border-gray-300 pt-3 text-sm leading-relaxed">
        <p className="flex items-baseline gap-2">
          <FaCheck aria-hidden="true" size={12} className="flex-none" />
          {t("publishedBy", {
            date: day(post.publishedAt),
            name: post.publishedBy || t("unknownPerson"),
          })}
        </p>
        <a
          href={`/${post.lang}/links`}
          target="_blank"
          rel="noopener noreferrer"
          className={`mt-1 inline-block underline underline-offset-4 hover:text-[#BD0E0D] ${FOCUS}`}
        >
          {t("onLinksPage")}
        </a>
      </div>
    );
  return (
    <div className="flex flex-none items-center justify-between gap-3 border-t border-gray-300 pt-3">
      <p className="text-sm font-semibold">{t("askPublished")}</p>
      <button
        type="button"
        disabled={busy}
        onClick={() => publish(post.id, true)}
        className={`min-h-11 flex-none border border-gray-800 px-4 text-sm font-semibold hover:bg-gray-100 disabled:opacity-50 ${FOCUS}`}
      >
        {t("markPublished")}
      </button>
    </div>
  );
}

function PostRow({ post, busy, publish, discard }) {
  const t = useTranslations("ilaStories");
  const day = usePostDate();
  const unknown = t("unknownPerson");
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-gray-200 py-4 sm:flex-nowrap">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={post.image}
        alt=""
        loading="lazy"
        className="h-16 w-20 flex-none bg-gray-100 object-cover object-top"
      />
      <div className="min-w-0 flex-1 basis-44">
        <a
          href={`/${post.lang}${post.path}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`font-oswald text-lg font-semibold leading-tight hover:underline ${FOCUS}`}
        >
          {post.title}
        </a>
        <p className="mt-1 text-sm text-gray-600">
          {t(post.kind)} · {post.lang === "es" ? "Español" : "Deutsch"} · ila{" "}
          {post.issueNumber || "online"}
        </p>
        <p className="text-sm text-gray-600">
          {post.publishedAt
            ? t("publishedBy", {
                date: day(post.publishedAt),
                name: post.publishedBy || unknown,
              })
            : t("createdBy", {
                date: day(post.createdAt),
                name: post.createdBy || unknown,
              })}
        </p>
      </div>
      {post.publishedAt ? (
        <div className="flex w-full flex-none items-center justify-between gap-6 sm:w-auto">
          <p className="text-sm font-semibold">
            {t("visits", { count: post.visits })}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => publish(post.id, false)}
            className={TEXT_BUTTON}
          >
            {t("unpublish")}
          </button>
        </div>
      ) : (
        <div className="flex w-full flex-none items-center justify-between gap-5 sm:w-auto">
          <button
            type="button"
            disabled={busy}
            onClick={() => discard(post.id)}
            className={TEXT_BUTTON}
          >
            {t("discard")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => publish(post.id, true)}
            className={`min-h-11 bg-[#BD0E0D] px-4 text-sm font-semibold text-white hover:bg-[#a50c0b] disabled:opacity-50 ${FOCUS}`}
          >
            {t("markPublished")}
          </button>
        </div>
      )}
    </li>
  );
}

// Todo lo generado: primero lo que falta publicar, después lo publicado.
export function PostsOverview({ posts, error, ...actions }) {
  const t = useTranslations("ilaStories");
  const pending = (posts || []).filter((p) => !p.publishedAt);
  const published = (posts || [])
    .filter((p) => p.publishedAt)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-4xl">
        {error && (
          <p role="alert" className="mb-4 text-red-700">
            {t(error === "load" ? "postsError" : "postSaveError")}
          </p>
        )}
        {!posts && !error && (
          <p className="text-gray-600">{t("postsLoading")}</p>
        )}
        {posts?.length === 0 && (
          <p className="max-w-prose leading-relaxed">{t("postsEmpty")}</p>
        )}
        {[
          ["pendingTitle", pending],
          ["publishedTitle", published],
        ].map(
          ([title, list]) =>
            list.length > 0 && (
              <section key={title} className="mb-10">
                <h2 className="border-b-2 border-[#BD0E0D] pb-2 font-oswald text-xl font-semibold">
                  {t(title)} ({list.length})
                </h2>
                <ul>
                  {list.map((p) => (
                    <PostRow key={p.id} post={p} {...actions} />
                  ))}
                </ul>
              </section>
            ),
        )}
      </div>
    </div>
  );
}
