"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  FaArrowRight,
  FaCheck,
  FaColumns,
  FaFilePdf,
  FaGlobeAmericas,
  FaHeadphones,
  FaRedoAlt,
  FaRegBookmark,
} from "react-icons/fa";
import {
  DONE_SEEN_KEY,
  HIDDEN_KEY,
  RESTART_KEY,
  getFlag,
  onStepsChange,
  readSteps,
  restartSteps,
  setFlag,
} from "../../components/DigiAboOffer/firstSteps";

// "Erste Schritte mit deinem DIGIabo": cada paso se tilda SOLO cuando la
// persona usó de verdad la función (ver firstSteps.js). Favoritos y
// expediciones se leen de la base; el resto, del navegador. "Zeig's mir" lleva
// al lugar exacto; en el artículo, TourHint resalta el botón real.
// Escuchar aparece solo si está encendido para el DIGIabo (flag del Cuarto).
export default function FirstSteps({ locale, listenOn, articlePath, onTab }) {
  const t = useTranslations("firstSteps");
  // null = cargando · false = no se pudo consultar · { favorites, expeditions }
  const [server, setServer] = useState(null);
  const [local, setLocal] = useState({});
  const [hidden, setHidden] = useState(true); // hasta leer localStorage
  const [doneSeen, setDoneSeen] = useState(false);
  const [restarted, setRestarted] = useState(false);

  useEffect(() => {
    setHidden(getFlag(HIDDEN_KEY));
    setDoneSeen(getFlag(DONE_SEEN_KEY));
    setRestarted(getFlag(RESTART_KEY));
    setLocal(readSteps());
    const off = onStepsChange(() => setLocal(readSteps()));
    // al volver de otra pestaña (p. ej. después de escuchar un artículo)
    const onFocus = () => setLocal(readSteps());
    window.addEventListener("focus", onFocus);
    return () => {
      off();
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  // Lo que ya está en la base. Si una consulta falla, la tarjeta no se
  // muestra (mejor nada que tildar mal): se reintenta en la próxima visita.
  useEffect(() => {
    let alive = true;
    const json = (url) =>
      fetch(url).then((r) => {
        if (!r.ok) throw new Error(`${url}: ${r.status}`);
        return r.json();
      });
    Promise.all([
      // liviana: solo los ids de los guardados (la misma que usa "Merken")
      json("/api/articles/favorites?mine=true").then(
        (d) => d?.articleIds?.length || 0,
      ),
      json("/api/globila/collections").then((d) =>
        Array.isArray(d) ? d.length : 0,
      ),
    ])
      .then(([favorites, expeditions]) => {
        if (alive) setServer({ favorites, expeditions });
      })
      .catch(() => {
        if (alive) setServer(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const article = (tour) =>
    articlePath ? `/${locale}${articlePath}?tour=${tour}` : null;

  const steps = useMemo(() => {
    if (!server) return [];
    return [
      {
        key: "favorite",
        Icon: FaRegBookmark,
        done: (!restarted && server.favorites > 0) || !!local.favorite,
        href: article("favorite"),
      },
      listenOn && {
        key: "listen",
        Icon: FaHeadphones,
        done: !!local.listen,
        href: article("listen"),
      },
      {
        key: "reader",
        Icon: FaColumns,
        done: !!local.reader,
        href: article("reader"),
      },
      {
        key: "globila",
        Icon: FaGlobeAmericas,
        done: !!local.globila || (!restarted && server.expeditions > 0),
        href: `/${locale}/map`,
      },
      {
        key: "pdf",
        Icon: FaFilePdf,
        done: !!local.pdf,
        tab: "pdf-dossiers",
      },
    ].filter(Boolean);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server, local, restarted, listenOn, articlePath, locale]);

  const done = steps.filter((s) => s.done).length;
  const allDone = steps.length > 0 && done === steps.length;

  // la felicitación se ve una vez; la próxima visita, la tarjeta ya no está
  useEffect(() => {
    if (allDone && !doneSeen) setFlag(DONE_SEEN_KEY);
  }, [allDone, doneSeen]);

  if (!server) return null;

  // tarjeta ocultada o ya terminada: queda un enlace para volver a empezar
  if (hidden || (allDone && doneSeen)) {
    return (
      <div className="-mb-2 flex justify-end">
        <button
          type="button"
          onClick={() => {
            restartSteps();
            setLocal({});
            setHidden(false);
            setDoneSeen(false);
            setRestarted(true);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#46663f] hover:underline dark:text-[#89B881]"
        >
          <FaRedoAlt size={10} /> {t("restart")}
        </button>
      </div>
    );
  }

  if (allDone) {
    return (
      <section
        className="flex items-center gap-4 p-5 text-white"
        style={{
          background: "linear-gradient(135deg, #46663f 0%, #2c4327 100%)",
        }}
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-[#89B881] text-[#1f3a1a]">
          <FaCheck size={18} />
        </span>
        <div>
          <p className="font-oswald text-[22px] font-semibold leading-tight">
            {t("done_title")}
          </p>
          <p className="mt-0.5 text-sm text-white/85">{t("done_text")}</p>
        </div>
      </section>
    );
  }

  const pct = Math.round((done / steps.length) * 100);

  return (
    <section className="border border-[#89B881] bg-white dark:bg-gray-800">
      <div
        className="px-5 py-4 text-white"
        style={{
          background: "linear-gradient(135deg, #46663f 0%, #2c4327 100%)",
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-oswald text-[22px] font-semibold leading-tight">
            {t("title")}
          </h3>
          <button
            type="button"
            onClick={() => {
              setFlag(HIDDEN_KEY);
              setHidden(true);
            }}
            className="shrink-0 pt-1 text-xs font-semibold text-white/60 hover:text-white"
          >
            {t("hide")}
          </button>
        </div>
        <p className="mt-1 text-[13px] text-white/80">{t("intro")}</p>
        <div className="mt-3 flex items-center gap-3">
          <div
            className="h-1.5 flex-1 bg-white/20"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={done}
          >
            <div
              className="h-full bg-[#89B881] transition-[width] duration-700"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-xs font-bold tabular-nums">
            {t("progress", { done, total: steps.length })}
          </span>
        </div>
      </div>

      <ol className="divide-y divide-gray-100 dark:divide-gray-700">
        {steps.map(({ key, Icon, done: ok, href, tab }) => {
          const action = ok ? null : href ? (
            <Link
              href={href}
              className="inline-flex shrink-0 items-center gap-1.5 bg-gradient-to-r from-[#557a4c] to-[#46663f] px-3 py-1.5 text-xs font-bold text-white hover:from-[#46663f] hover:to-[#2c4327]"
            >
              {t("show")} <FaArrowRight size={9} />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => onTab(tab || "latest-dossier")}
              className="inline-flex shrink-0 items-center gap-1.5 bg-gradient-to-r from-[#557a4c] to-[#46663f] px-3 py-1.5 text-xs font-bold text-white hover:from-[#46663f] hover:to-[#2c4327]"
            >
              {t("show")} <FaArrowRight size={9} />
            </button>
          );
          return (
            <li key={key} className="flex items-center gap-3 px-5 py-3">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center ${
                  ok
                    ? "bg-[#89B881] text-[#1f3a1a]"
                    : "border border-gray-300 text-[#46663f] dark:border-gray-600 dark:text-[#89B881]"
                }`}
              >
                {ok ? <FaCheck size={12} /> : <Icon size={13} />}
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm font-bold ${
                    ok
                      ? "text-gray-400 dark:text-gray-500"
                      : "text-gray-900 dark:text-gray-100"
                  }`}
                >
                  {t(`step_${key}`)}
                  {ok && (
                    <span className="ml-2 text-xs font-semibold text-[#46663f] dark:text-[#89B881]">
                      · {t("step_done")}
                    </span>
                  )}
                </p>
                {!ok && (
                  <p className="mt-0.5 text-[13px] leading-snug text-gray-500 dark:text-gray-400">
                    {t(`step_${key}_hint`)}
                  </p>
                )}
              </div>
              {action}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
