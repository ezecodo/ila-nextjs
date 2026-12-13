"use client";

// Lugar de los artículos cuando el dossier todavía no tiene ninguno cargado: un
// Heft del archivo sin digitalizar o, si es reciente, uno recién salido.
// - Con editorial cargado: se lee el comienzo acá mismo.
// - Sin editorial: mensaje + otros dossiers que ya se pueden leer.
// No confundir con NoArticlesAvailable (hay artículos, pero sin traducir).
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import IlaLoader from "../IlaLoader/IlaLoader";
import ColumnText, { toParagraphs } from "./ColumnText";

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;
// Muchos dossiers viejos tienen "Demnächst" o "folgt" como editorial.
const MIN_EDITORIAL_LENGTH = 200;

function InlineLink({ href, children }) {
  return (
    <Link
      href={href}
      className="font-semibold text-[#BD0E0D] underline underline-offset-2 hover:text-[#8f0a09]"
    >
      {children}
    </Link>
  );
}

export default function ArticlesPending({ edition }) {
  const locale = useLocale();
  const t = useTranslations("dossiers");
  const [related, setRelated] = useState(null);
  const [detail, setDetail] = useState(undefined); // undefined = cargando

  useEffect(() => {
    const controller = new AbortController();
    const get = (url) =>
      fetch(url, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null);

    get(
      `/api/editions/related?editionId=${edition.id}&limit=5&readable=${locale}`,
    ).then((data) => !controller.signal.aborted && setRelated(data));
    get(`/api/editions/${edition.id}`).then(
      (data) => !controller.signal.aborted && setDetail(data),
    );
    return () => controller.abort();
  }, [edition.id, locale]);

  if (detail === undefined) {
    return (
      <div className="flex min-h-[400px] flex-1 items-center justify-center">
        <IlaLoader />
      </div>
    );
  }

  const editionHref = `/${locale}/editions/${edition.id}`;
  const published = edition.datePublished && new Date(edition.datePublished);
  const isArchive = !published || Date.now() - published.getTime() > YEAR_MS;
  const kind = isArchive ? "archive" : "new";
  const dossiers = related?.dossiers || [];

  const isES = locale === "es";
  const paragraphs = toParagraphs(
    isES ? detail?.isTranslatedES && detail.summaryES : detail?.summary,
  );
  const hasEditorial = paragraphs.join(" ").length >= MIN_EDITORIAL_LENGTH;
  const hasToc =
    toParagraphs(detail?.tableOfContents).join(" ").length >= 40;

  const kicker = (
    <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#BD0E0D]">
      {t(`${kind}PendingKicker`)}
      {isArchive && published && ` · ${published.getUTCFullYear()}`}
    </p>
  );

  // Dos formas de ayudar: pedir el Heft (el formulario llega con él ya elegido)
  // y donar para la digitalización.
  const orderHref = `/${locale}/order/single-dossier-order?editionId=${edition.id}&focus=cart`;
  const supportSentences = isArchive && (
    <>
      {edition.isAvailableToOrder && (
        <>
          {" "}
          {t.rich("archivePendingOrder", {
            link: (text) => <InlineLink href={orderHref}>{text}</InlineLink>,
          })}
        </>
      )}{" "}
      {t.rich("archivePendingDonate", {
        link: (text) => (
          <InlineLink href={`/${locale}/support/donations`}>{text}</InlineLink>
        ),
      })}
    </>
  );

  // Avance del archivo. Alto reservado: el dato puede llegar después.
  const progress = isArchive && (
    <div className="min-h-[34px]">
      {related?.total > 0 && (
        <>
          <div
            aria-hidden="true"
            className="h-1 w-full bg-gray-200 dark:bg-gray-700"
          >
            <div
              className="h-full bg-[#BD0E0D]"
              style={{ width: `${(related.online / related.total) * 100}%` }}
            />
          </div>
          <p className="mt-2 text-[13px] text-gray-600 dark:text-gray-400">
            {t("archivePendingProgress", {
              online: related.online,
              total: related.total,
            })}
          </p>
        </>
      )}
    </div>
  );

  if (hasEditorial) {
    return (
      <div className="flex flex-1 flex-col">
        {kicker}
        <h3 className="mt-2 font-oswald text-[28px] xl:text-[34px] font-semibold leading-[1.1] text-[#2b2b2b] dark:text-gray-100">
          {t("archiveEditorialTitle")}
        </h3>

        {/* Ocupa el alto que deja la tapa; sigue en la página del dossier. */}
        <ColumnText
          paragraphs={paragraphs}
          lang={isES ? "es" : "de"}
          className="mt-4 h-[420px] lg:h-auto lg:min-h-[240px] lg:flex-1"
        />

        <Link
          href={editionHref}
          className="group/more mt-4 inline-flex w-fit items-center gap-1.5 text-[15px] font-bold text-[#BD0E0D] hover:text-[#8f0a09]"
        >
          {t("archiveEditorialMore")}
          <span
            aria-hidden="true"
            className="transition-transform group-hover/more:translate-x-1"
          >
            →
          </span>
        </Link>

        <div className="mt-5 grid gap-5 border-t border-gray-200 pt-4 dark:border-gray-700 xl:grid-cols-[1.6fr_1fr] xl:gap-8">
          <p className="text-[14px] leading-relaxed text-gray-600 dark:text-gray-400">
            {t(isArchive ? "archiveEditorialNote" : "newPendingText")}
            {supportSentences}
          </p>
          {progress && <div className="xl:pt-2">{progress}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-8">
      <div className="max-w-[640px]">
        {kicker}
        <h3 className="mt-2 font-oswald text-[28px] xl:text-[34px] font-semibold leading-[1.1] text-[#2b2b2b] dark:text-gray-100 text-balance">
          {t(`${kind}PendingTitle`)}
        </h3>
        <p className="mb-5 mt-3 text-base leading-relaxed text-gray-700 dark:text-gray-300">
          {t(`${kind}PendingText`)}
          {hasToc && (
            <>
              {" "}
              {t.rich("archivePendingToc", {
                link: (text) => (
                  <InlineLink href={editionHref}>{text}</InlineLink>
                ),
              })}
            </>
          )}
          {supportSentences}
        </p>
        {progress}
      </div>

      {dossiers.length > 0 && (
        <div>
          <p className="mb-3 border-t border-gray-200 pt-3 text-[15px] font-bold text-gray-900 dark:border-gray-700 dark:text-gray-100">
            {t("archivePendingRelated")}
          </p>
          <div className="grid grid-cols-3 gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {dossiers.map((ed, i) => {
              const title = (isES && ed.titleES) || ed.title;
              return (
                <Link
                  key={ed.id}
                  href={`/${locale}?edition=${ed.number}`}
                  title={title}
                  className={`group min-w-0 ${
                    i === 3
                      ? "hidden lg:block"
                      : i === 4
                        ? "hidden xl:block"
                        : ""
                  }`}
                >
                  <div className="relative aspect-[5/7] overflow-hidden border border-gray-200 bg-gray-100 transition-shadow group-hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
                    <Image
                      src={ed.coverImage}
                      alt=""
                      fill
                      sizes="(max-width: 1023px) 30vw, 200px"
                      className="object-cover"
                    />
                  </div>
                  <p className="mt-2 text-[12px] font-bold text-[#BD0E0D]">
                    ila {ed.number}
                  </p>
                  <p className="line-clamp-2 break-words text-[13px] leading-snug text-gray-700 group-hover:text-[#BD0E0D] dark:text-gray-300">
                    {title}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
