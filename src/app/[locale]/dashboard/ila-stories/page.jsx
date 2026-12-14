"use client";

// ila Stories — propuesta para el equipo. Se prueba con los artículos reales del
// último dossier; compartir desde el teléfono, buscador e instalación vienen
// después (ver las plantillas en StoryTemplates.jsx).

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArticleTemplate, IssueTemplate } from "./StoryTemplates";

const SOURCE_URL =
  "https://www.aljazeera.com/news/2026/10/27/the-whatsapp-general-behind-lulas-election-comeback-in-brazil";
const ISSUE = "issue";

const names = (list) => (list || []).map((x) => x.name);

// El crédito está dentro del pie de foto: "… Foto: Andreas Boueke".
const creditOf = (caption) =>
  (caption || "")
    .match(/(?:Fotos?|Grafik|Illustration|Zeichnung|Karikatur):(?!.*(?:Fotos?|Grafik|Illustration|Zeichnung|Karikatur):).*$/)?.[0]
    ?.trim() || "";

const hashtags = (words) =>
  [...new Set(["ila", "Lateinamerika", ...words])]
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean)
    .slice(0, 8)
    .map((w) => `#${w}`)
    .join(" ");

// Vorspann (HTML) como texto corrido, con una línea en blanco entre párrafos.
function plainText(html) {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(
    html.replace(/<br\s*\/?>/gi, " ").replace(/<\/(p|div|h[1-6]|li)>/gi, "\n"),
    "text/html",
  );
  return doc.body.textContent
    .replace(/\u00AD/g, "") // guiones de corte invisibles
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n\n");
}

// Instagram admite 2200 caracteres: si el Vorspann no entra, se corta al final
// de una oración.
const CAPTION_MAX = 2200;

function cutAtSentence(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, Math.max(0, max));
  const end = Math.max(...[". ", "! ", "? ", ".\n"].map((x) => cut.lastIndexOf(x)));
  return end > 0 ? cut.slice(0, end + 1) : "";
}

// Descripción para el post: contenido de ila, siempre en alemán.
function captionFor(article, issue) {
  if (!article) {
    return `Die neue ila ist da: ${issue.title} (Nr. ${issue.number}, ${issue.date}).\n\n👉 Link in Bio\n\n${hashtags(issue.words)}`;
  }
  const head = [article.title, article.subtitle].filter(Boolean).join("\n");
  const by = article.authors ? ` von ${article.authors}` : "";
  const tail = `\n\nEin Beitrag${by} in der ila ${issue.number}.\n👉 Link in Bio\n\n${hashtags(article.words)}`;
  const intro = cutAtSentence(
    article.intro,
    CAPTION_MAX - head.length - tail.length - 2,
  );
  return `${head}${intro ? `\n\n${intro}` : ""}${tail}`;
}

export default function IlaStoriesPage() {
  const { status } = useSession();
  const router = useRouter();
  const t = useTranslations("ilaStories");

  const [issue, setIssue] = useState(null);
  const [articles, setArticles] = useState([]);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState(null);
  const [kind, setKind] = useState("story");
  const [ratios, setRatios] = useState({});
  const [credits, setCredits] = useState({});
  const [captions, setCaptions] = useState({});

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    const controller = new AbortController();
    const load = async (url) => {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    };
    (async () => {
      const [edition] = await load("/api/editions?fields=card");
      const data = await load(
        `/api/articles/list?editionId=${edition.id}&limit=200&fields=card&lang=de`,
      );
      const list = (data.articles || [])
        .filter((a) => a.images?.[0]?.url)
        .map((a) => ({
          id: a.id,
          title: a.title,
          subtitle: a.subtitle || "",
          intro: plainText(a.previewText),
          authors: names(a.authors).join(", "),
          words: [...names(a.regions), ...names(a.topics)],
          image: a.images[0].url,
        }));
      setIssue({
        number: edition.number,
        title: edition.title,
        cover: edition.coverImage,
        date: new Date(edition.datePublished).toLocaleDateString("de-DE", {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }),
        words: [...names(edition.regions), ...names(edition.topics)],
      });
      setArticles(list);
      setSelected(ISSUE);
    })().catch((err) => {
      if (err.name !== "AbortError") setError(true);
    });
    return () => controller.abort();
  }, []);

  const article = useMemo(
    () => articles.find((a) => a.id === selected) || null,
    [articles, selected],
  );

  // Pie de foto completo: solo lo trae el detalle del artículo.
  useEffect(() => {
    if (!article) return;
    const controller = new AbortController();
    fetch(`/api/articles/${article.id}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const img = d?.images?.find((i) => i.url === article.image);
        setCredits((c) => ({
          ...c,
          [article.id]: creditOf(img?.title) || creditOf(img?.alt),
        }));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [article]);

  const captionKey = article ? article.id : ISSUE;
  const guide = kind === "story" ? t("linkGuide") : null;
  const ready = issue && selected !== null;

  const row = (active) =>
    `flex w-full items-center gap-3 border-b border-gray-200 px-3 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#BD0E0D] ${
      active ? "bg-red-50" : "bg-white hover:bg-gray-50"
    }`;

  return (
    <div className="mx-auto max-w-6xl bg-white px-4 py-8 text-gray-800 sm:px-8">
      <header className="max-w-3xl">
        <p className="font-semibold text-[#BD0E0D]">{t("status")}</p>
        <h1 className="mt-2 text-balance font-oswald text-4xl font-semibold leading-tight sm:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-4 text-lg leading-relaxed">{t("lead")}</p>
      </header>

      <section className="mt-12">
        <h2 className="font-oswald text-3xl font-semibold">{t("tryTitle")}</h2>
        <p className="mt-2 max-w-2xl leading-relaxed">{t("tryText")}</p>

        {error && (
          <p role="alert" className="mt-6 text-red-700">
            {t("loadError")}
          </p>
        )}
        {!error && !ready && (
          <p className="mt-6 text-gray-500">{t("loading")}</p>
        )}

        {ready && (
          <div className="mt-6 grid border border-gray-300 lg:grid-cols-[300px_minmax(0,1fr)_300px]">
            <div className="max-h-72 overflow-y-auto border-b border-gray-300 lg:max-h-[740px] lg:border-b-0 lg:border-r">
              <button
                type="button"
                onClick={() => setSelected(ISSUE)}
                aria-pressed={!article}
                className={row(!article)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={issue.cover} alt="" className="w-12 flex-none" />
                <span>
                  <span className="block font-oswald text-lg font-semibold leading-tight">
                    {t("announceIssue")}
                  </span>
                  <span className="text-sm text-gray-600">
                    ila {issue.number} · {issue.title}
                  </span>
                </span>
              </button>
              {articles.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelected(a.id)}
                  aria-pressed={a.id === selected}
                  className={row(a.id === selected)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={a.image}
                    alt=""
                    className="aspect-[3/2] w-20 flex-none object-cover"
                    onLoad={(e) => {
                      const { naturalWidth: w, naturalHeight: h } =
                        e.currentTarget;
                      if (w && h) setRatios((r) => ({ ...r, [a.id]: w / h }));
                    }}
                  />
                  <span className="min-w-0">
                    <span className="block font-oswald font-semibold leading-tight">
                      {a.title}
                    </span>
                    <span className="text-sm text-gray-600">{a.authors}</span>
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center bg-gray-100 p-6">
              <div
                className={`w-full shadow-lg ${kind === "story" ? "max-w-[330px]" : "max-w-[440px]"}`}
              >
                {article ? (
                  <ArticleTemplate
                    kind={kind}
                    issue={issue}
                    linkGuide={guide}
                    article={{
                      ...article,
                      ratio: ratios[article.id] || 1.5,
                      credit: credits[article.id],
                    }}
                  />
                ) : (
                  <IssueTemplate kind={kind} issue={issue} linkGuide={guide} />
                )}
              </div>
            </div>

            <div className="border-t border-gray-300 p-5 lg:border-l lg:border-t-0">
              <div className="flex border-b border-gray-300">
                {["story", "post"].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(k)}
                    aria-pressed={kind === k}
                    className={`-mb-px flex-1 border-b-2 py-2.5 ${
                      kind === k
                        ? "border-[#BD0E0D] font-bold text-[#BD0E0D]"
                        : "border-transparent text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    {t(k)}
                  </button>
                ))}
              </div>
              {kind === "story" ? (
                <p className="mt-5 leading-relaxed">{t("storyHint")}</p>
              ) : (
                <div className="mt-5">
                  <label
                    htmlFor="ila-stories-caption"
                    className="block font-semibold"
                  >
                    {t("caption")}
                  </label>
                  <textarea
                    id="ila-stories-caption"
                    rows={18}
                    className="mt-2 w-full border border-gray-400 p-3 text-sm leading-relaxed focus:border-[#BD0E0D] focus:outline-none focus:ring-1 focus:ring-[#BD0E0D]"
                    value={
                      captions[captionKey] ?? captionFor(article, issue)
                    }
                    onChange={(e) =>
                      setCaptions((c) => ({
                        ...c,
                        [captionKey]: e.target.value,
                      }))
                    }
                  />
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">
                    {t("captionHint")}
                  </p>
                </div>
              )}
              <p className="mt-5 border-t border-gray-200 pt-4 text-sm leading-relaxed text-gray-600">
                {t("previewOnly")}
              </p>
            </div>
          </div>
        )}
      </section>

      <section className="mt-16 bg-[#BD0E0D] px-6 py-10 text-white sm:px-10">
        <h2 className="max-w-3xl text-balance font-oswald text-3xl font-semibold leading-tight sm:text-4xl">
          {t("lulaTitle")}
        </h2>
        <div className="mt-6 grid gap-x-12 gap-y-6 text-lg leading-relaxed lg:grid-cols-2">
          <p>{t("lulaStory")}</p>
          <p>{t("lulaLesson")}</p>
        </div>
        <p className="mt-6 max-w-3xl leading-relaxed">{t("lulaCaveat")}</p>
        <a
          href={SOURCE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-block underline underline-offset-4"
        >
          {t("lulaSource")}
        </a>
      </section>

      <section className="mt-16 max-w-3xl">
        <h2 className="text-balance font-oswald text-3xl font-semibold">
          {t("empireTitle")}
        </h2>
        <p className="mt-3 text-lg leading-relaxed">{t("empireText")}</p>
      </section>

      <section className="mt-16">
        <h2 className="font-oswald text-3xl font-semibold">{t("howTitle")}</h2>
        <ol className="mt-6 grid gap-8 sm:grid-cols-3">
          {["choose", "check", "share"].map((step, i) => (
            <li key={step} className="border-t-2 border-[#BD0E0D] pt-4">
              <h3 className="font-oswald text-xl font-semibold">
                {i + 1}. {t(`${step}Title`)}
              </h3>
              <p className="mt-2 leading-relaxed">{t(`${step}Text`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16 max-w-3xl pb-8">
        <h2 className="font-oswald text-3xl font-semibold">
          {t("questionsTitle")}
        </h2>
        <dl className="mt-4 divide-y divide-gray-200 border-y border-gray-200">
          {["who", "photos", "rhythm"].map((q) => (
            <div key={q} className="py-4">
              <dt className="font-semibold">{t(`${q}Question`)}</dt>
              <dd className="mt-1 leading-relaxed">{t(`${q}Text`)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
