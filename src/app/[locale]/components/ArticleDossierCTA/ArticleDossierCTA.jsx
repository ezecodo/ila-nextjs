"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { FaShoppingCart, FaCheck, FaTabletAlt } from "react-icons/fa";
import { useCart } from "../Cart/CartContext";
import DigiAboOffer from "../DigiAboOffer/DigiAboOffer";
import useHasPdfAbo from "../DigiAboOffer/useHasPdfAbo";
import MagazineMockup from "../Editions/MagazineMockup.jsx";
import RecommendShare from "../DigitalAboBand/RecommendShare";
import LatamMap from "../DigiAboOffer/LatamMap";
import { DigiAboMark } from "../../order/digital-abo/Wordmark";
import { ABO_PLACES } from "../MatomoAnalytics/aboFunnel";

// CTA al final del artículo: alude al Dossier donde aparece e invita a
// comprarlo o a suscribirse al Abo digital. Estética del DonationPopUp
// (header rojo con onda blanca + cuerpo blanco), pero inline (no modal).
//
// "Dossier" en la revista = el Schwerpunkt (tema central), NO el Heft entero.
// Si el artículo tiene la categoría "Dossier", el texto habla del Dossier y la
// lista muestra solo los otros artículos del Dossier; si no (Aktuelles,
// Kultur…), habla del Heft ("erschien in ila 499") y lista todo el número.
const DOSSIER_CATEGORY = "Dossier";
const isDossierCat = (cats) =>
  Array.isArray(cats) && cats.some((c) => c?.name === DOSSIER_CATEGORY);

export default function ArticleDossierCTA({
  edition,
  currentArticleId,
  categories,
  compact = false,
}) {
  const locale = useLocale();
  const isES = locale === "es";
  const t = useTranslations("articleDossierCta");
  const tAbo = useTranslations("digitalAbo");
  const router = useRouter();
  const { addToCart, isInCart } = useCart();
  const hasAbo = useHasPdfAbo();
  const [justAdded, setJustAdded] = useState(false);
  const [articles, setArticles] = useState([]);

  useEffect(() => {
    if (compact || !edition?.number) return;
    let aborted = false;
    fetch(`/api/articles/edition/${edition.number}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (!aborted && Array.isArray(data)) setArticles(data);
      })
      .catch(() => {});
    return () => {
      aborted = true;
    };
  }, [compact, edition?.number]);

  if (!edition?.id) return null;

  const title = isES && edition.titleES ? edition.titleES : edition.title;
  const type = edition.isSpecialOffer ? "offer" : "normal";
  const inCart = isInCart(edition.id, type);

  const isDossierArticle = isDossierCat(categories);
  const otherArticles = articles.filter((a) => a.id !== currentArticleId);
  // Artículo del Dossier: primero los otros del Dossier (= más sobre el mismo
  // tema) y debajo, separado, el resto del Heft. Si no, el Heft entero.
  const groups = (
    isDossierArticle
      ? [
          {
            key: "moreInDossier",
            items: otherArticles.filter((a) => isDossierCat(a.categories)),
          },
          {
            key: "alsoInHeft",
            items: otherArticles.filter((a) => !isDossierCat(a.categories)),
          },
        ]
      : [{ key: "moreInHeft", items: otherArticles }]
  ).filter((g) => g.items.length > 0);
  const hook =
    isDossierArticle && title
      ? t("hookDossier", { title })
      : t("hookHeft", { number: edition.number });

  const handleBuy = () => {
    addToCart(edition.id, type, 1);
    setJustAdded(true);
    setTimeout(() => {
      router.push(`/${locale}/order/single-dossier-order?focus=cart`);
    }, 450);
  };

  // Cuerpo: gancho + este Heft impreso | Digital-Abo. Quien ya lo tiene ve,
  // en lugar de la oferta, el recuadro para recomendarlo (RecommendShare).
  const canOrder = edition.isAvailableToOrder;
  const recommend = hasAbo === true;
  const body = (canOrder || hasAbo === false || recommend) && (
    <div className="bg-white dark:bg-gray-900 p-5 sm:p-7">
      <p className="text-base sm:text-xl font-bold text-gray-900 dark:text-gray-100 text-center text-balance leading-snug mb-5 sm:mb-7">
        {hook}
      </p>

      <div
        className={`grid gap-4 ${canOrder && (hasAbo === false || recommend) ? "md:grid-cols-[2fr_3fr]" : ""}`}
      >
        {canOrder && (
          <div
            className={`order-2 flex flex-col justify-center border border-gray-200 bg-gray-50 p-5 text-center dark:border-gray-700 dark:bg-gray-800/60 md:order-1`}
          >
            {/* El Heft en la mano: la tapa como revista física invita a pedirlo */}
            {edition.coverImage && (
              <div className="mx-auto mb-6 mt-1 flex justify-center">
                <MagazineMockup
                  cover={edition.coverImage}
                  issue={`ila ${edition.number}`}
                  alt={title || `ila ${edition.number}`}
                  width={150}
                  depth={8}
                  angle={-18}
                  tilt={-5}
                />
              </div>
            )}
            <p className="font-oswald text-[24px] font-semibold leading-[1.15] text-gray-900 dark:text-gray-100">
              ila {edition.number}
            </p>
            {title && (
              <p className="mt-1 text-[15px] font-semibold leading-snug text-gray-800 text-balance dark:text-gray-200">
                {title}
              </p>
            )}
            <p className="mb-5 mt-2 text-base leading-snug text-gray-700 dark:text-gray-300">
              {t("dossierBuyHint")}
            </p>
            <button
              type="button"
              onClick={handleBuy}
              className="flex min-h-12 w-full items-center justify-center gap-2.5 bg-[#BD0E0D] px-4 text-base font-bold text-white transition-colors hover:bg-[#a50c0b]"
            >
              {justAdded ? (
                <>
                  <FaCheck aria-hidden="true" className="h-4 w-4 shrink-0" />
                  {t("added")}
                </>
              ) : (
                <>
                  <FaShoppingCart
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0"
                  />
                  {inCart ? t("orderMoreButton") : t("orderButton")}
                </>
              )}
            </button>
          </div>
        )}
        <DigiAboOffer className="order-1 md:order-2" />
        {recommend && (
          <div
            className={`relative order-3 overflow-hidden bg-[#edf4ec] p-5 dark:bg-[#1e2a1c] sm:p-6 md:order-2 ${canOrder ? "" : "mx-auto w-full max-w-xl"}`}
          >
            <LatamMap
              color="#89B881"
              opacity={0.25}
              position="right top"
              className="right-2 top-2 h-[220px] w-1/2"
            />
            <div className="relative">
              <DigiAboMark glow={false} />
              <p className="mt-4 text-[12px] font-bold uppercase tracking-[0.12em] text-[#557a4c] dark:text-[#89B881]">
                {tAbo("recommendKicker")}
              </p>
              <p className="mt-1 font-oswald text-[26px] font-semibold leading-[1.1] text-[#2c4327] text-balance dark:text-[#a9d0a2]">
                {tAbo("recommendTitle")}
              </p>
              <p className="mb-5 mt-2 text-[15px] leading-snug text-gray-700 dark:text-gray-300">
                {tAbo("recommendText")}
              </p>
              <RecommendShare place={ABO_PLACES.articleEnd} />
            </div>
          </div>
        )}
      </div>
    </div>
  );

  // Variante compacta para la página de Editorial & Inhalt del Dossier. No es
  // marco "este artículo apareció en un dossier": acá se vende ESTE dossier
  // directamente, y se contrasta con el Abo digital (acceso a TODOS). Cada
  // opción lleva su propio contexto.
  if (compact) {
    return (
      <section className="mt-12 mb-4 overflow-hidden border border-gray-200 dark:border-gray-700 shadow-md">
        <div className="bg-white dark:bg-gray-900 p-5 sm:p-7">
          <p className="text-base sm:text-xl font-bold text-gray-900 dark:text-gray-100 text-center leading-snug mb-6">
            {t("dossierHook")}
          </p>

          <div className="grid gap-4 sm:grid-cols-2 max-w-2xl mx-auto">
            {edition.isAvailableToOrder && (
              <div className="flex flex-col items-center text-center gap-3 p-4 border border-gray-200 dark:border-gray-700">
                <p className="text-[13px] text-gray-600 dark:text-gray-400 leading-snug">
                  {t("dossierBuyHint")}
                </p>
                <button
                  type="button"
                  onClick={handleBuy}
                  className="group mt-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 w-full bg-red-600 text-white font-bold text-sm sm:text-base uppercase tracking-wide shadow-lg hover:bg-red-700 transition-all duration-200 hover:-translate-y-0.5"
                >
                  {justAdded ? (
                    <>
                      <FaCheck className="w-4 h-4" />
                      {t("added")}
                    </>
                  ) : (
                    <>
                      <FaShoppingCart className="w-4 h-4 group-hover:scale-110 transition-transform" />
                      {inCart ? t("orderMoreButton") : t("orderButton")}
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="flex flex-col items-center text-center gap-3 p-4 border border-gray-200 dark:border-gray-700">
              <p className="text-[13px] text-gray-600 dark:text-gray-400 leading-snug">
                {t("dossierAboHint")}
              </p>
              <Link
                href={`/${locale}/order/digital-abo`}
                className="mt-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 w-full bg-white dark:bg-gray-800 text-red-600 dark:text-red-400 font-bold text-sm sm:text-base uppercase tracking-wide border-2 border-red-600 dark:border-red-400 shadow-sm hover:bg-red-50 dark:hover:bg-gray-700 transition-all duration-200 hover:-translate-y-0.5"
              >
                <FaTabletAlt className="w-4 h-4" />
                {t("aboButton")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mt-12 mb-4 overflow-hidden border border-gray-200 dark:border-gray-700 shadow-md">
      {/* Header con la portada del Dossier de fondo + onda blanca */}
      <div className="relative p-5 sm:p-7 pb-9 sm:pb-11">
        {/* Fondo: portada del Dossier desenfocada + velo oscuro para legibilidad */}
        {edition.coverImage && (
          <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
            <Image
              src={edition.coverImage}
              alt=""
              fill
              className="object-cover scale-110 blur-[3px]"
              sizes="100vw"
            />
            <div className="absolute inset-0 bg-black/55" />
          </div>
        )}

        <div className="relative flex items-start gap-4 sm:gap-6">
          {/* Portada del dossier */}
          {edition.coverImage && (
            <Link
              href={`/${locale}/editions/${edition.id}`}
              className="shrink-0 block w-[84px] sm:w-[110px] border-x-[4px] border-t-[4px] border-white transition-transform duration-200 hover:scale-[1.03]"
              style={{ boxShadow: "0 8px 20px -10px rgba(0,0,0,0.45)" }}
            >
              <Image
                src={edition.coverImage}
                alt={title || `ila ${edition.number}`}
                width={220}
                height={293}
                className="block object-cover w-full h-auto"
              />
            </Link>
          )}

          {/* Texto hero + lista de artículos del Dossier */}
          <div className="text-white min-w-0 flex-1">
            <p className="text-xs sm:text-sm font-bold uppercase tracking-wide opacity-90">
              {isDossierArticle ? t("eyebrow") : t("eyebrowHeft")}
            </p>
            <p
              className="text-lg sm:text-2xl font-bold leading-none mt-1"
              style={{ fontFamily: "Futura, sans-serif" }}
            >
              ila {edition.number}
            </p>
            {title && (
              <p className="text-sm sm:text-lg font-light opacity-95 mt-1 leading-snug">
                {title}
              </p>
            )}

            {/* Lista de artículos (scrolleable): uno o dos grupos */}
            {groups.length > 0 && (
              <div
                className="mt-3 p-3 sm:p-4"
                style={{ backgroundColor: "rgba(255,255,255,0.14)" }}
              >
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/80 mb-1.5">
                  {t(groups[0].key, { count: groups[0].items.length })}
                </p>
                <div className="max-h-[150px] sm:max-h-[180px] overflow-y-auto pr-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-white/10 [&::-webkit-scrollbar-thumb]:bg-white/40 [&::-webkit-scrollbar-thumb]:rounded-full">
                  {groups.map((g, gi) => (
                    <div key={g.key}>
                      {gi > 0 && (
                        <p className="text-[10px] font-bold uppercase tracking-widest text-white/80 mt-3 pt-3 mb-1.5 border-t border-white/40">
                          {t(g.key, { count: g.items.length })}
                        </p>
                      )}
                      <ul className="divide-y divide-white/15">
                        {g.items.map((a) => {
                          const aTitle =
                            isES && a.isTranslatedES && a.titleES
                              ? a.titleES
                              : a.title;
                          const authorNames = a.authors
                            ?.map((au) => au.name)
                            .join(", ");
                          return (
                            <li key={a.id}>
                              <Link
                                href={`/${locale}${a.legacyPath}`}
                                className="group block py-1.5 transition-colors"
                              >
                                <span className="block text-[13px] font-bold leading-snug text-white group-hover:underline decoration-white/60 underline-offset-2">
                                  {aTitle}
                                </span>
                                {authorNames && (
                                  <span className="block text-[11px] italic leading-tight text-white/70 group-hover:text-white/90 mt-0.5">
                                    {authorNames}
                                  </span>
                                )}
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Onda suave inferior */}
        <div
          className="absolute bottom-0 left-0 w-full overflow-hidden leading-[0]"
          style={{ height: "36px" }}
        >
          <svg
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            className="relative block w-full h-full"
          >
            <path
              d="M0,50 C150,20 300,80 450,50 C600,20 750,80 900,50 C1050,20 1150,50 1200,40 L1200,120 L0,120 Z"
              className="fill-white dark:fill-gray-900"
            />
          </svg>
        </div>
      </div>

      {/* Cuerpo blanco */}
      {body}
    </section>
  );
}
