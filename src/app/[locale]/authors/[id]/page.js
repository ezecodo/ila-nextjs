"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import ArticleList from "../../components/Articles/ArticleList";
import PageTitleBar from "../../components/SectionsHeader/PageTitleBar";
import { useTranslations } from "next-intl";

export default function AuthorPage() {
  const t = useTranslations("author");
  const { id } = useParams();

  const [author, setAuthor] = useState(null);
  const [articles, setArticles] = useState([]);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    async function fetchAuthor() {
      try {
        const response = await fetch(`/api/authors/${id}`);
        if (!response.ok) throw new Error(t("loadingAuthorError"));

        const data = await response.json();
        setAuthor(data.author);
        setArticles(data.articles);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    }

    fetchAuthor();
  }, [id, t]);

  if (error) return <p className="text-red-500">{error}</p>;
  if (!author) return <p>{t("loadingAuthor")}</p>;

  return (
    <>
      {/* Nombre del autor */}
      <PageTitleBar title={author.name} />
      <div className="max-w-6xl mx-auto p-6">
        {/* Lista de artículos en estilo SearchResults */}
        {isLoading ? (
          <p className="text-gray-500">{t("loadingArticles")}</p>
        ) : articles.length > 0 ? (
          <ArticleList articlesProp={articles} />
        ) : (
          <p className="text-gray-500">{t("noArticles")}</p>
        )}
      </div>
    </>
  );
}
