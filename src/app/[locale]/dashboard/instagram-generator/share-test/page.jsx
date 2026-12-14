"use client";

// Prueba: ¿el menú "Compartir" del teléfono entrega bien las imágenes a
// Instagram (historia, post, carrusel)? Sin datos reales y sin guardar nada.
// Si funciona, el botón pasa al generador y esta página se borra.
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

const LINK = "https://www.ila-web.de";

const CASES = [
  { key: "story", width: 1080, height: 1920, count: 1 },
  { key: "post", width: 1080, height: 1350, count: 1 },
  { key: "carousel", width: 1080, height: 1350, count: 3 },
];

// JPEG: es el formato que Instagram acepta en todos lados.
function drawSample({ key, width, height }, index, count, label) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#BD0E0D";
  ctx.fillRect(0, 0, width, height);
  // El marco toca casi el borde: si Instagram recorta, se nota enseguida
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 12;
  ctx.strokeRect(30, 30, width - 60, height - 60);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.font = "800 260px sans-serif";
  ctx.fillText("ila", width / 2, height / 2);
  ctx.font = "600 60px sans-serif";
  ctx.fillText(label, width / 2, height / 2 + 130);
  ctx.font = "400 44px sans-serif";
  ctx.fillText(
    count > 1 ? `${index + 1} / ${count}` : `${width} × ${height}`,
    width / 2,
    height / 2 + 210,
  );
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(
              new File([blob], `ila-${key}-${index + 1}.jpg`, {
                type: "image/jpeg",
              }),
            )
          : reject(new Error("toBlob")),
      "image/jpeg",
      0.92,
    ),
  );
}

export default function InstagramShareTestPage() {
  const t = useTranslations("instagramShareTest");
  const [samples, setSamples] = useState(null);
  const [result, setResult] = useState(null);

  // Las imágenes se preparan antes: el menú sólo se abre si se llama
  // directamente desde el toque, sin esperas en el medio.
  useEffect(() => {
    let active = true;
    const urls = [];
    (async () => {
      const prepared = await Promise.all(
        CASES.map(async (c) => {
          const files = await Promise.all(
            Array.from({ length: c.count }, (_, i) =>
              drawSample(c, i, c.count, t(c.key)),
            ),
          );
          return {
            key: c.key,
            files,
            canShare: !!navigator.canShare?.({ files }),
          };
        }),
      );
      if (!active) return;
      setSamples(
        prepared.map((s) => {
          const previews = s.files.map((f) => URL.createObjectURL(f));
          urls.push(...previews);
          return { ...s, previews };
        }),
      );
    })().catch(
      (e) => active && setResult({ key: "failed", detail: e.message }),
    );
    return () => {
      active = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [t]);

  const share = async ({ files }) => {
    setResult(null);
    // Sin `await`: en Safari esperar acá haría perder el permiso del toque
    const copied = navigator.clipboard
      ? navigator.clipboard.writeText(LINK).then(
          () => true,
          () => false,
        )
      : Promise.resolve(false);
    try {
      await navigator.share({ files });
      setResult({ key: "shared", copied: await copied });
    } catch (e) {
      setResult(
        e.name === "AbortError"
          ? { key: "cancelled", copied: await copied }
          : { key: "failed", detail: `${e.name}: ${e.message}` },
      );
    }
  };

  return (
    <main className="mx-auto max-w-xl p-4 text-gray-900 dark:text-gray-100">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="mt-2 text-base leading-relaxed">{t("intro")}</p>

      <div className="mt-4 min-h-12" role="status">
        {result && (
          <p className="border-l-4 border-[#BD0E0D] bg-gray-100 p-3 text-sm dark:bg-gray-800">
            {t(result.key)} {result.detail}
            {result.copied !== undefined && (
              <> {result.copied ? t("linkCopied") : t("linkNotCopied")}</>
            )}
          </p>
        )}
      </div>

      {!samples && !result && <p>{t("preparing")}</p>}
      <ul className="mt-2 space-y-6">
        {samples?.map((s) => (
          <li
            key={s.key}
            className="border border-gray-200 p-4 dark:border-gray-700"
          >
            <h2 className="text-lg font-bold">{t(s.key)}</h2>
            <div className="mt-3 flex gap-2">
              {s.previews.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={src}
                  src={src}
                  alt={`${t(s.key)} ${i + 1}`}
                  className="h-40 w-auto"
                />
              ))}
            </div>
            {s.canShare ? (
              <button
                type="button"
                onClick={() => share(s)}
                className="mt-4 min-h-12 w-full bg-[#BD0E0D] px-4 font-bold text-white hover:bg-[#a50c0b]"
              >
                {t("share")}
              </button>
            ) : (
              <p className="mt-4 text-sm font-semibold text-[#BD0E0D]">
                {t("notSupported")}
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-x-4">
              {s.previews.map((src, i) => (
                <a
                  key={src}
                  href={src}
                  download={s.files[i].name}
                  className="inline-flex min-h-11 items-center text-sm underline"
                >
                  {t("download")} {s.previews.length > 1 ? i + 1 : ""}
                </a>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
