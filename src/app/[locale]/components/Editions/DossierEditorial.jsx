"use client";

import { useTranslations } from "next-intl";

// Texto del editorial de un dossier: HTML si lo tiene, si no, un párrafo por
// renglón. Lo usan la página del dossier y el panel de la portada.
export default function DossierEditorial({ summary, className = "" }) {
  const t = useTranslations("dossiers");
  return (
    <div
      itemProp="articleBody"
      className={`article-content edition-editorial ${className}`}
    >
      {summary ? (
        /<\/?[a-z][\s\S]*>/i.test(summary) ? (
          <div dangerouslySetInnerHTML={{ __html: summary }} />
        ) : (
          summary.split("\n").map((line, i) => (
            <p key={i} className="mb-1">
              {line}
            </p>
          ))
        )
      ) : (
        <p>{t("noSummary")}</p>
      )}
    </div>
  );
}
