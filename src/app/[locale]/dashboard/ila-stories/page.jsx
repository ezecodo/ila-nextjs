"use client";

// ila Stories — propuesta para el equipo: cualquier artículo del archivo (por
// dossier o con el buscador) como imagen para Instagram, para guardar o compartir.
// Plantillas en StoryTemplates.jsx, imagen final en exportImage.js, registro de lo
// publicado en usePosts.js y Posts.jsx.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  FaArrowUp,
  FaCheck,
  FaDownload,
  FaSearch,
  FaShareAlt,
} from "react-icons/fa";
import { compactHeader } from "../../components/compactHeader";
import { loadPhoto, nodeToJpg } from "./exportImage";
import { PostsOverview, PostStatus, usePostDate } from "./Posts";
import { ArticleTemplate, IssueTemplate, TextTemplate } from "./StoryTemplates";
import { creditOf, monthYear, plainText } from "./storyText";
import usePosts from "./usePosts";

const SOURCE_URL =
  "https://www.aljazeera.com/news/2026/10/27/the-whatsapp-general-behind-lulas-election-comeback-in-brazil";
const PAGE_SIZE = 20;
const SITE = "https://www.ila-web.de";
// Más de lo que entra en una historia: la plantilla desvanece el resto.
const OPENING_MAX = 2500;

const Select = dynamic(() => import("react-select"), { ssr: false });

const selectStyles = {
  control: (base, { isFocused }) => ({
    ...base,
    borderRadius: 0,
    minHeight: 44,
    borderColor: isFocused ? "#BD0E0D" : "#9ca3af",
    boxShadow: isFocused ? "0 0 0 1px #BD0E0D" : "none",
    "&:hover": { borderColor: isFocused ? "#BD0E0D" : "#6b7280" },
  }),
  menu: (base) => ({ ...base, borderRadius: 0, zIndex: 30 }),
  option: (base, { isFocused, isSelected }) => ({
    ...base,
    color: isSelected ? "#fff" : "#1f2937",
    backgroundColor: isSelected ? "#BD0E0D" : isFocused ? "#fef2f2" : "#fff",
  }),
};

async function getJson(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const names = (list) => (list || []).map((x) => x.name);

// Muchos temas no tienen nombre en español: se dejan afuera, no se mezcla idioma.
const namesES = (list) => (list || []).map((x) => x.nameES).filter(Boolean);

const hashtags = (words, lang) =>
  [
    ...new Set([
      "ila",
      lang === "es" ? "AméricaLatina" : "Lateinamerika",
      ...words,
    ]),
  ]
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean)
    .slice(0, 8)
    .map((w) => `#${w}`)
    .join(" ");

// Instagram admite 2200 caracteres: si el Vorspann no entra, se corta al final
// de una oración.
const CAPTION_MAX = 2200;

function cutAtSentence(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, Math.max(0, max));
  const end = Math.max(
    ...[". ", "! ", "? ", ".\n"].map((x) => cut.lastIndexOf(x)),
  );
  return end > 0 ? cut.slice(0, end + 1) : "";
}

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 50)
    .replace(/^-+|-+$/g, "");

const toIssue = (edition, latest) => ({
  id: edition.id,
  number: edition.number,
  title: edition.title,
  cover: edition.coverImage,
  published: edition.datePublished,
  date: monthYear(edition.datePublished),
  words: [...names(edition.regions), ...names(edition.topics)],
  latest,
});

// Sin foto propia se usa la portada del dossier (`usesCover`); los artículos
// online sin foto no tienen nada que mostrar y quedan afuera.
function toArticles(list, issueOf) {
  return (list || [])
    .map((a) => {
      const issue = issueOf(a) || {
        published: a.publicationDate,
        date: monthYear(a.publicationDate),
      };
      const photo = a.images?.[0]?.url;
      return {
        id: a.id,
        lang: "de",
        title: a.title,
        subtitle: a.subtitle || "",
        intro: plainText(a.previewText),
        authors: names(a.authors).join(", "),
        words: [...names(a.regions), ...names(a.topics)],
        image: photo || issue.cover,
        usesCover: !photo,
        path: a.legacyPath,
        issue,
        // Solo traducciones aprobadas, igual que en la web. El Vorspann en
        // español llega con el detalle del artículo.
        es: a.translationStatus === "approved" &&
          a.titleES && {
            lang: "es",
            title: a.titleES,
            subtitle: a.subtitleES || "",
            intro: "",
            words: [...namesES(a.regions), ...namesES(a.topics)],
            issue: { ...issue, date: monthYear(issue.published, "es") },
          },
      };
    })
    .filter((a) => a.image);
}

// Descripción para el post, en el idioma elegido para el contenido.
function captionFor(article, issue) {
  if (!article) {
    return `${issue.latest ? "Die neue ila ist da" : "Aus dem ila-Archiv"}: ${issue.title} (Nr. ${issue.number}, ${issue.date}).\n\n👉 Link in Bio\n\n${hashtags(issue.words)}`;
  }
  const head = [article.title, article.subtitle].filter(Boolean).join("\n\n");
  const es = article.lang === "es";
  const { authors } = article;
  const where = es
    ? issue.number
      ? `en la ila ${issue.number}`
      : "en www.ila-web.de"
    : issue.number
      ? `in der ila ${issue.number}`
      : "auf www.ila-web.de";
  const source = es
    ? `Un artículo${authors ? ` de ${authors}` : ""} ${where}.\n👉 Enlace en la bio`
    : `Ein Beitrag${authors ? ` von ${authors}` : ""} ${where}.\n👉 Link in Bio`;
  const tail = `\n\n${source}\n\n${hashtags(article.words, article.lang)}`;
  const intro = cutAtSentence(
    article.intro,
    CAPTION_MAX - head.length - tail.length - 2,
  );
  return `${head}${intro ? `\n\n${intro}` : ""}${tail}`;
}

// Botones unidos para elegir entre dos opciones (formato, fondo, idioma).
function Segment({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="flex">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`-ml-px flex h-10 items-center gap-2 border px-3.5 text-sm first:ml-0 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BD0E0D] ${
            value === o.value
              ? "border-gray-800 bg-gray-800 font-semibold text-white"
              : "border-gray-400 bg-white text-gray-700 hover:bg-gray-100"
          }`}
        >
          {o.swatch && (
            <span
              className={`h-4 w-4 flex-none border border-gray-400 ${o.swatch}`}
            />
          )}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function IlaStoriesPage() {
  const { status } = useSession();
  const router = useRouter();
  const t = useTranslations("ilaStories");

  const [issues, setIssues] = useState(null);
  const [issueId, setIssueId] = useState(null);
  const [issueArticles, setIssueArticles] = useState(null); // null = cargando
  const [search, setSearch] = useState("");
  const [found, setFound] = useState(null); // { query, page, articles, total }
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [listError, setListError] = useState(false);
  // Se guarda el artículo entero: sigue a la vista aunque cambie la lista.
  const [chosen, setArticle] = useState(null);
  const [lang, setLang] = useState("de"); // solo vale si el artículo está en español
  const [kind, setKind] = useState("story");
  const [background, setBackground] = useState("light"); // del post
  const [ratios, setRatios] = useState({}); // por URL de imagen
  const [details, setDetails] = useState({}); // por artículo e idioma
  const [captions, setCaptions] = useState({});
  const [copied, setCopied] = useState(null); // "ok" | "error"
  const [photo, setPhoto] = useState(null); // la foto incrustada: { url, src, ratio }
  const [image, setImage] = useState(null); // { key, file } | { key, error }
  const [attempt, setAttempt] = useState(0);
  const [shared, setShared] = useState(null); // "ok" | "error"
  const finalRef = useRef(null);
  const listRef = useRef(null);
  const previewRef = useRef(null);
  const [view, setView] = useState("create"); // "create" | "posts"
  // ?view=posts abre directo la Übersicht (p. ej. desde el módulo de links).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("view") === "posts")
      setView("posts");
  }, []);
  const {
    posts,
    error: postsError,
    reload: reloadPosts,
    record,
    ...postActions
  } = usePosts();
  const postDate = usePostDate();

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  useEffect(() => {
    const controller = new AbortController();
    getJson("/api/editions?fields=card&published=true", controller.signal)
      .then((editions) => {
        setIssues(editions.map((e, i) => toIssue(e, i === 0)));
        setIssueId(editions[0].id);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setError(true);
      });
    return () => controller.abort();
  }, []);

  const issueById = useMemo(
    () => new Map((issues || []).map((i) => [i.id, i])),
    [issues],
  );
  const selectedIssue = issueById.get(issueId) || null;

  useEffect(() => {
    if (!selectedIssue) return;
    const controller = new AbortController();
    setIssueArticles(null);
    setListError(false);
    getJson(
      `/api/articles/list?editionId=${selectedIssue.id}&limit=200&fields=card&lang=de`,
      controller.signal,
    )
      .then((d) =>
        setIssueArticles(toArticles(d.articles, () => selectedIssue)),
      )
      .catch((err) => {
        if (err.name !== "AbortError") setListError(true);
      });
    return () => controller.abort();
  }, [selectedIssue]);

  const query = search.trim();
  const searching = query.length >= 2;

  const findArticles = useCallback(
    async (text, page, signal) => {
      const d = await getJson(
        `/api/articles/search?fields=card&locale=de&limit=${PAGE_SIZE}&page=${page}&query=${encodeURIComponent(text)}`,
        signal,
      );
      return {
        query: text,
        page,
        pages: d.totalPages,
        total: d.totalArticles,
        articles: toArticles(d.articles, (a) => issueById.get(a.edition?.id)),
      };
    },
    [issueById],
  );

  useEffect(() => {
    setFound(null);
    setListError(false);
    if (!searching || !issueById.size) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      findArticles(query, 1, controller.signal)
        .then(setFound)
        .catch((err) => {
          if (err.name !== "AbortError") setListError(true);
        });
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, searching, findArticles, issueById]);

  // Con las columnas apiladas (teléfono, tablet) la vista previa queda debajo de la
  // lista: al elegir se baja hasta ella, si no parece que no pasó nada.
  const goTo = (ref) => {
    if (window.matchMedia("(min-width: 1024px)").matches) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() =>
      ref.current?.scrollIntoView({
        behavior: calm ? "auto" : "smooth",
        block: "start",
      }),
    );
  };
  const choose = (a) => {
    setArticle(a);
    goTo(previewRef);
  };

  async function loadMore() {
    setLoadingMore(true);
    try {
      const next = await findArticles(found.query, found.page + 1);
      // Si mientras tanto cambió la búsqueda, estos resultados ya no van.
      setFound((f) =>
        f?.query === next.query && f.page === next.page - 1
          ? { ...next, articles: [...f.articles, ...next.articles] }
          : f,
      );
    } catch {
      setListError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  // El pie de foto completo y el cuerpo solo vienen en el detalle del artículo.
  useEffect(() => {
    if (!chosen) return;
    const controller = new AbortController();
    getJson(`/api/articles/${chosen.id}`, controller.signal)
      .then((d) => {
        const img = d.images?.find((i) => i.url === chosen.image);
        const credit = creditOf(img?.title) || creditOf(img?.alt);
        const version = (preview, content) => {
          const intro = plainText(preview);
          return {
            intro,
            opening: [intro, plainText(content)]
              .filter(Boolean)
              .join("\n\n")
              .slice(0, OPENING_MAX),
          };
        };
        setDetails((all) => ({
          ...all,
          [chosen.id]: {
            de: { ...version(d.previewText, d.content), credit },
            es: {
              ...version(d.previewTextES, d.contentES),
              credit: creditOf(img?.titleES) || creditOf(img?.altES) || credit,
            },
          },
        }));
      })
      .catch((err) => {
        // Sin el detalle la imagen sale igual, sin crédito ni texto del artículo.
        if (err.name !== "AbortError")
          setDetails((all) => ({ ...all, [chosen.id]: {} }));
      });
    return () => controller.abort();
  }, [chosen]);

  // El artículo en el idioma elegido, con lo que ya llegó del detalle.
  const article = useMemo(() => {
    if (!chosen) return null;
    const version =
      lang === "es" && chosen.es ? { ...chosen, ...chosen.es } : chosen;
    return {
      ...version,
      opening: version.intro,
      ...details[chosen.id]?.[version.lang],
    };
  }, [chosen, lang, details]);

  const issue = article ? article.issue : selectedIssue;
  const articles = searching ? found?.articles : issueArticles;
  const captionKey = article
    ? `${article.id}-${article.lang}`
    : `issue-${issueId}`;
  const caption = issue
    ? (captions[captionKey] ?? captionFor(article, issue))
    : "";
  const guide = kind === "story" ? t("linkGuide") : null;

  // Lo que la redacción pega en Instagram: el enlace o la descripción.
  // `?ig=story` cuenta las visitas que llegan desde la historia (InstagramVisit).
  const link = `${
    article
      ? `${SITE}/${article.lang}${article.path}`
      : `${SITE}/de/editions/${issueId}`
  }?ig=story`;
  const toCopy = kind === "story" ? link : caption;

  useEffect(() => {
    setCopied(null);
    setShared(null);
  }, [toCopy, kind]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(toCopy);
      setCopied("ok");
    } catch {
      setCopied("error");
    }
  }

  // La herramienta entra entera en la pantalla con el header compacto.
  const loaded = !!issues;
  useEffect(() => {
    if (loaded) compactHeader();
  }, [loaded]);

  // Imagen final. Se prepara sola al elegir: el menú "Compartir" solo se abre si
  // el archivo ya está listo en el momento del toque.
  const photoUrl = article ? article.image : issue?.cover;
  const detailReady = !chosen || !!details[chosen.id];
  const imageKey = `${captionKey}|${kind}|${background}|${attempt}`;
  const finalReady = detailReady && !!photo && photo.url === photoUrl;

  useEffect(() => {
    if (!photoUrl) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      loadPhoto(photoUrl, controller.signal)
        .then(setPhoto)
        .catch((err) => {
          if (err.name !== "AbortError")
            setPhoto({ url: photoUrl, error: true });
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [photoUrl, attempt]);

  const fileName = issue
    ? `ila-${issue.number || "online"}-${slug(article?.title || issue.title)}-${
        kind === "story" ? "story" : "post"
      }.jpg`
    : "";

  useEffect(() => {
    if (!finalReady) return;
    if (photo.error) {
      setImage({ key: imageKey, error: true });
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      nodeToJpg(finalRef.current, fileName)
        .then((file) => active && setImage({ key: imageKey, file }))
        .catch((err) => {
          console.error("ila Stories:", err);
          if (active) setImage({ key: imageKey, error: true });
        });
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [finalReady, photo, imageKey, fileName]);

  const file = image?.key === imageKey ? image.file : null;
  const imageError = image?.key === imageKey && image.error;
  // En la computadora el menú del sistema no lleva a Instagram: ahí se guarda.
  const canShare =
    !!file &&
    window.matchMedia("(pointer: coarse)").matches &&
    !!navigator.canShare?.({ files: [file] });

  // Guardar o compartir queda anotado; publicar lo confirma la persona, porque el
  // teléfono no avisa si terminó de subirlo.
  const recordPost = () =>
    record({
      ...(article ? { articleId: article.id } : { editionId: issueId }),
      kind,
      lang: article?.lang || "de",
      background,
    });

  const currentPost = posts?.find(
    (p) =>
      p.kind === kind &&
      (article
        ? p.articleId === article.id && p.lang === article.lang
        : p.editionId === issueId),
  );

  // Última vez que se publicó cada artículo o número, para la lista.
  const publishedOn = useMemo(() => {
    const map = new Map();
    for (const p of posts || []) {
      const key = p.articleId ? `a${p.articleId}` : `e${p.editionId}`;
      if (p.publishedAt && !(map.get(key) > p.publishedAt))
        map.set(key, p.publishedAt);
    }
    return map;
  }, [posts]);

  const publishedMark = (key) =>
    publishedOn.has(key) && (
      <span className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-gray-800">
        <FaCheck aria-hidden="true" size={11} className="flex-none" />
        {t("publishedOn", { date: postDate(publishedOn.get(key)) })}
      </span>
    );

  function saveImage() {
    recordPost();
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function shareImage() {
    setShared(null);
    // Sin `await`: en Safari esperar acá haría perder el permiso del toque.
    const copying = navigator.clipboard?.writeText(toCopy).then(
      () => setCopied("ok"),
      () => setCopied("error"),
    );
    try {
      await navigator.share({ files: [file] });
      recordPost();
      await copying;
      setShared("ok");
    } catch (err) {
      if (err.name !== "AbortError") setShared("error");
    }
  }

  const template = (final) => {
    const props = {
      kind,
      final,
      red: background === "red",
      linkGuide: guide,
      issue: final && !article ? { ...issue, cover: photo.src } : issue,
    };
    if (!article) return <IssueTemplate {...props} />;
    const shown = {
      ...article,
      image: final ? photo.src : article.image,
      ratio:
        (photo?.url === article.image && photo.ratio) ||
        ratios[article.image] ||
        1.5,
    };
    return article.usesCover ? (
      <TextTemplate {...props} article={shown} />
    ) : (
      <ArticleTemplate {...props} article={shown} />
    );
  };

  const row = (active) =>
    `flex w-full items-center gap-3 border-b border-gray-200 px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#BD0E0D] ${
      active
        ? "bg-red-50 shadow-[inset_4px_0_0_#BD0E0D]"
        : "bg-white hover:bg-gray-50"
    }`;

  const button =
    "flex min-h-12 w-full flex-none items-center justify-center gap-2 px-4 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BD0E0D]";
  const primary = `${button} bg-[#BD0E0D] text-white hover:bg-[#a50c0b] disabled:bg-gray-200 disabled:text-gray-600`;
  const secondary = `${button} border border-gray-800 bg-white hover:bg-gray-100`;

  return (
    <>
      {/* La imagen final, a tamaño real y fuera de la pantalla. */}
      {finalReady && !photo.error && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed top-0"
          style={{ left: -20000 }}
        >
          <div ref={finalRef} style={{ width: 1080 }}>
            {template(true)}
          </div>
        </div>
      )}

      {/* Mesa de trabajo: ocupa el alto del panel (`main` tiene alto fijo)
          menos los 71 px del header compacto, así entra entera en la pantalla; la lista y la descripción hacen scroll adentro. */}
      <section className="mx-auto flex max-w-[1600px] flex-col border border-gray-300 bg-white text-gray-800 lg:h-[calc(100%-71px)] lg:min-h-[520px]">
        <header className="flex flex-none flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-gray-300 px-4 py-2">
          <h1 className="font-oswald text-2xl font-semibold">ila Stories</h1>
          <div className="order-last flex w-full gap-6 sm:order-none sm:mr-auto sm:w-auto">
            {["create", "posts"].map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => {
                  setView(v);
                  if (v === "posts") reloadPosts();
                }}
                className={`min-h-10 border-b-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BD0E0D] ${
                  view === v
                    ? "border-[#BD0E0D] font-semibold"
                    : "border-transparent text-gray-600 hover:text-[#BD0E0D]"
                }`}
              >
                {t(v === "create" ? "viewCreate" : "viewPosts")}
              </button>
            ))}
          </div>
          <a
            href="#ila-stories-about"
            className="hidden text-sm text-gray-600 underline underline-offset-4 hover:text-[#BD0E0D] md:inline"
          >
            {t("aboutLink")}
          </a>
        </header>

        {view === "posts" && (
          <PostsOverview posts={posts} error={postsError} {...postActions} />
        )}

        {view === "create" && error && (
          <p role="alert" className="p-4 text-red-700">
            {t("loadError")}
          </p>
        )}
        {view === "create" && !error && !issue && (
          <p className="p-4 text-gray-600">{t("loading")}</p>
        )}

        {view === "create" && issue && (
          <div className="grid min-h-0 flex-1 lg:grid-cols-[270px_minmax(0,1fr)_270px] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)_340px]">
            <div
              ref={listRef}
              className="flex min-h-0 min-w-0 scroll-mt-[64px] flex-col border-b border-gray-300 lg:border-b-0 lg:border-r"
            >
              <div className="flex-none space-y-2 border-b border-gray-300 p-4">
                <div className="relative">
                  <FaSearch
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
                    size={14}
                  />
                  <input
                    type="search"
                    id="ila-stories-search"
                    aria-label={t("searchLabel")}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t("searchPlaceholder")}
                    className="h-11 w-full rounded-none border border-gray-400 bg-white pl-9 pr-3 placeholder:text-gray-500 focus:border-[#BD0E0D] focus:outline-none focus:ring-1 focus:ring-[#BD0E0D]"
                  />
                </div>
                {!searching && (
                  <Select
                    inputId="ila-stories-issue"
                    instanceId="ila-stories-issue"
                    aria-label={t("issueLabel")}
                    styles={selectStyles}
                    options={issues}
                    value={selectedIssue}
                    getOptionValue={(i) => String(i.id)}
                    getOptionLabel={(i) =>
                      `${i.number} · ${i.title} (${i.date})`
                    }
                    onChange={(i) => {
                      setIssueId(i.id);
                      setArticle(null);
                    }}
                    noOptionsMessage={() => t("noIssue")}
                  />
                )}
              </div>
              <div className="max-h-80 min-h-0 flex-1 overflow-y-auto lg:max-h-none">
                {!searching && (
                  <button
                    type="button"
                    onClick={() => choose(null)}
                    aria-pressed={!article}
                    className={row(!article)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={selectedIssue.cover}
                      alt=""
                      className="w-[72px] flex-none px-3"
                    />
                    <span className="min-w-0">
                      <span className="block font-oswald text-lg font-semibold leading-tight">
                        {t(
                          selectedIssue.latest ? "announceIssue" : "showIssue",
                        )}
                      </span>
                      <span className="block truncate text-sm text-gray-600">
                        ila {selectedIssue.number} · {selectedIssue.title}
                      </span>
                      {publishedMark(`e${selectedIssue.id}`)}
                    </span>
                  </button>
                )}
                <p
                  role="status"
                  className={
                    listError || !articles || searching || !articles.length
                      ? "px-4 py-3 text-sm text-gray-600"
                      : "sr-only"
                  }
                >
                  {listError
                    ? t("listError")
                    : !articles
                      ? t(searching ? "searching" : "loading")
                      : searching
                        ? t("results", { count: found.total })
                        : articles.length
                          ? ""
                          : t("noArticles")}
                </p>
                {articles?.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => choose(a)}
                    aria-pressed={a.id === article?.id}
                    className={row(a.id === article?.id)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={a.image}
                      alt=""
                      loading="lazy"
                      className="h-14 w-[72px] flex-none bg-gray-100 object-cover object-top"
                      onLoad={(e) => {
                        const { naturalWidth: w, naturalHeight: h } =
                          e.currentTarget;
                        if (w && h)
                          setRatios((r) => ({ ...r, [a.image]: w / h }));
                      }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 break-words font-oswald font-semibold leading-tight">
                        {a.title}
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-gray-600">
                        {a.authors}
                      </span>
                      {searching && (
                        <span className="block truncate text-sm text-gray-600">
                          ila {a.issue.number || "online"} · {a.issue.date}
                        </span>
                      )}
                      {publishedMark(`a${a.id}`)}
                    </span>
                    {a.es && (
                      <span
                        title={t("alsoSpanish")}
                        className="flex-none self-start bg-gray-200 px-1.5 text-xs font-semibold text-gray-700"
                      >
                        <span aria-hidden="true">ES</span>
                        <span className="sr-only">{t("alsoSpanish")}</span>
                      </span>
                    )}
                  </button>
                ))}
                {searching && found && found.page < found.pages && (
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={loadingMore}
                    className="w-full px-3 py-4 font-semibold text-[#BD0E0D] hover:bg-gray-50 disabled:text-gray-500"
                  >
                    {t(loadingMore ? "searching" : "loadMore")}
                  </button>
                )}
              </div>
            </div>

            <div
              ref={previewRef}
              className="flex min-h-0 min-w-0 scroll-mt-[56px] flex-col bg-gray-100"
            >
              <button
                type="button"
                onClick={() => goTo(listRef)}
                className="flex min-h-11 items-center gap-2 border-b border-gray-300 bg-white px-4 text-left text-sm font-semibold text-[#BD0E0D] lg:hidden"
              >
                <FaArrowUp aria-hidden="true" size={12} />
                {t("chooseOther")}
              </button>
              <div className="flex flex-none flex-wrap justify-center gap-x-5 gap-y-2 border-b border-gray-300 bg-white p-4">
                <Segment
                  label={t("format")}
                  value={kind}
                  onChange={setKind}
                  options={[
                    { value: "story", label: t("story") },
                    { value: "post", label: t("post") },
                  ]}
                />
                {/* Sin foto propia el fondo es la portada: no hay color que elegir. */}
                {kind === "post" && !article?.usesCover && (
                  <Segment
                    label={t("background")}
                    value={background}
                    onChange={setBackground}
                    options={[
                      {
                        value: "light",
                        label: t("backgroundLight"),
                        swatch: "bg-white",
                      },
                      {
                        value: "red",
                        label: t("backgroundRed"),
                        swatch: "bg-[#BD0E0D]",
                      },
                    ]}
                  />
                )}
                {chosen?.es && (
                  <Segment
                    label={t("language")}
                    value={lang}
                    onChange={setLang}
                    options={[
                      { value: "de", label: "Deutsch" },
                      { value: "es", label: "Español" },
                    ]}
                  />
                )}
              </div>
              {/* La imagen se ajusta al alto y al ancho libres: siempre entera. */}
              <div
                className={`min-h-0 lg:h-auto lg:flex-1 ${kind === "story" ? "h-[clamp(380px,calc(100svh-250px),600px)]" : "h-[clamp(340px,calc(100svh-300px),460px)]"}`}
                style={{ containerType: "size" }}
              >
                <div className="flex h-full items-center justify-center">
                  <div
                    className="shadow-lg"
                    style={{
                      width: `min(100cqw - 40px, (100cqh - 40px) * ${kind === "story" ? 0.5625 : 0.8})`,
                    }}
                  >
                    {template(false)}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto border-t border-gray-300 p-4 lg:border-l lg:border-t-0">
              {kind === "story" ? (
                <div className="flex-1 space-y-3">
                  <p className="text-sm leading-relaxed">{t("storyHint")}</p>
                  <p className="break-all bg-gray-100 p-3 text-sm">{link}</p>
                </div>
              ) : (
                <>
                  <label
                    htmlFor="ila-stories-caption"
                    className="flex-none font-semibold"
                  >
                    {t("caption")}
                  </label>
                  <textarea
                    id="ila-stories-caption"
                    lang={article?.lang || "de"}
                    className="min-h-64 w-full flex-1 resize-none rounded-none border border-gray-400 p-3 text-sm leading-relaxed focus:border-[#BD0E0D] focus:outline-none focus:ring-1 focus:ring-[#BD0E0D] lg:min-h-40"
                    value={caption}
                    onChange={(e) =>
                      setCaptions((c) => ({
                        ...c,
                        [captionKey]: e.target.value,
                      }))
                    }
                  />
                </>
              )}
              {article?.usesCover && (
                <p className="text-sm leading-relaxed text-gray-600">
                  {t("usesCover")}
                </p>
              )}
              <button type="button" onClick={copy} className={secondary}>
                <span aria-live="polite">
                  {t(
                    copied === "ok"
                      ? "captionCopied"
                      : kind === "story"
                        ? "linkCopy"
                        : "captionCopy",
                  )}
                </span>
              </button>
              {copied === "error" && (
                <p role="alert" className="text-sm text-red-700">
                  {t("captionCopyError")}
                </p>
              )}
              {imageError ? (
                <>
                  <p role="alert" className="text-sm text-red-700">
                    {t("imageError")}
                  </p>
                  <button
                    type="button"
                    onClick={() => setAttempt((n) => n + 1)}
                    className={secondary}
                  >
                    {t("imageRetry")}
                  </button>
                </>
              ) : (
                <>
                  {canShare && (
                    <button
                      type="button"
                      onClick={shareImage}
                      className={primary}
                    >
                      <FaShareAlt aria-hidden="true" size={15} />
                      {t("share")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={saveImage}
                    disabled={!file}
                    className={canShare ? secondary : primary}
                  >
                    {file && <FaDownload aria-hidden="true" size={15} />}
                    {t(file ? "imageSave" : "imagePreparing")}
                  </button>
                </>
              )}
              {shared && (
                <p role="status" className="text-sm leading-relaxed">
                  {t(
                    shared === "error"
                      ? "shareError"
                      : kind === "story"
                        ? "sharedStory"
                        : "sharedPost",
                  )}
                </p>
              )}
              {postsError === "save" && (
                <p role="alert" className="text-sm text-red-700">
                  {t("postSaveError")}
                </p>
              )}
              <PostStatus post={currentPost} {...postActions} />
            </div>
          </div>
        )}
      </section>

      {/* La presentación de la propuesta, solo en pantallas grandes */}
      <div
        id="ila-stories-about"
        className="mx-auto hidden md:block mt-10 max-w-6xl bg-white px-4 py-10 text-gray-800 sm:px-8"
      >
        <header className="max-w-3xl">
          <p className="font-semibold text-[#BD0E0D]">{t("status")}</p>
          <h2 className="mt-2 text-balance font-oswald text-4xl font-semibold leading-tight sm:text-5xl">
            {t("title")}
          </h2>
          <p className="mt-4 text-lg leading-relaxed">{t("lead")}</p>
        </header>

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
          <h2 className="font-oswald text-3xl font-semibold">
            {t("howTitle")}
          </h2>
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
    </>
  );
}
