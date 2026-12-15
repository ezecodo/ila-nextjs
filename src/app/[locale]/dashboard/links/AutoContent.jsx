"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { FaInstagram, FaChevronRight } from "react-icons/fa";

// Lo que aparece en /links sin cargarlo acá: los posts marcados como publicados
// en ila Stories y el dossier actual. Sin este aviso, quien administra los links
// no ve en la tabla lo que la página sí muestra.
export default function AutoContent({ dossier, locale }) {
  const t = useTranslations("linksAdmin");
  const [posts, setPosts] = useState(null); // null = cargando
  const [total, setTotal] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/social-posts/published", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((data) => {
        setPosts(data.posts || []);
        setTotal(data.total || 0);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") setError(true);
      });
    return () => controller.abort();
  }, []);

  const shown = (posts || []).slice(0, 5);

  return (
    <section className="mt-8 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <header className="border-b border-gray-200 bg-gray-50 px-6 py-4 dark:border-gray-700 dark:bg-gray-900/40">
        <h2 className="text-base font-bold text-gray-900 dark:text-white">
          {t("autoTitle")}
        </h2>
        <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-400">
          {t("autoText")}
        </p>
      </header>

      <div className="divide-y divide-gray-200 dark:divide-gray-700">
        {/* Posts de Instagram */}
        <div className="flex gap-4 px-6 py-5">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 flex-none items-center justify-center bg-[#BD0E0D] text-white"
          >
            <FaInstagram size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-gray-900 dark:text-white">
              {t("postsTitle")}
              {posts && (
                <span className="ml-2 inline-block bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700 dark:bg-gray-700 dark:text-gray-200">
                  {total}
                </span>
              )}
            </h3>
            <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-400">
              {t("postsText")}
            </p>

            {error ? (
              <p className="mt-3 text-sm text-red-700">{t("postsError")}</p>
            ) : !posts ? (
              <p className="mt-3 text-sm text-gray-500">{t("loading")}</p>
            ) : shown.length === 0 ? (
              <p className="mt-3 text-sm text-gray-500">{t("postsNone")}</p>
            ) : (
              <ul className="mt-3 space-y-1.5">
                {shown.map((post) => (
                  <li
                    key={post.id}
                    className="flex items-baseline gap-2 text-sm text-gray-800 dark:text-gray-200"
                  >
                    <span className="w-6 flex-none text-[11px] font-semibold uppercase text-gray-500">
                      {post.lang}
                    </span>
                    <a
                      href={`/${post.lang}${post.path}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="truncate hover:text-[#BD0E0D] hover:underline"
                    >
                      {post.article
                        ? post.article.title
                        : t("issuePost", {
                            number: post.issue.number,
                            title: post.issue.title,
                          })}
                    </a>
                  </li>
                ))}
                {total > shown.length && (
                  <li className="pl-8 text-sm text-gray-500">
                    {t("andMore", { count: total - shown.length })}
                  </li>
                )}
              </ul>
            )}

            <Link
              href={`/${locale}/dashboard/ila-stories?view=posts`}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#BD0E0D] hover:underline"
            >
              {t("postsManage")}
              <FaChevronRight aria-hidden="true" size={10} />
            </Link>
          </div>
        </div>

        {/* Dossier actual */}
        {dossier && (
          <div className="flex gap-4 px-6 py-5">
            {dossier.coverImage ? (
              <img
                src={dossier.coverImage}
                alt=""
                className="aspect-[2/3] w-10 flex-none object-cover shadow-sm"
              />
            ) : (
              <span className="h-[60px] w-10 flex-none bg-gray-200" />
            )}
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-gray-900 dark:text-white">
                {t("issueTitle", {
                  number: dossier.number,
                  title: dossier.title,
                })}
              </h3>
              <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-400">
                {t("issueText")}
              </p>
              <Link
                href={`/${locale}/dashboard/editions`}
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#BD0E0D] hover:underline"
              >
                {t("issueManage")}
                <FaChevronRight aria-hidden="true" size={10} />
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
