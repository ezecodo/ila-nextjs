"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useCart } from "../../components/Cart/CartContext";
import OrderForm from "../../components/OrderForm/OrderForm";
import IlaLoader from "../../components/IlaLoader/IlaLoader";
import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
import OrderHero from "../OrderHero";
import { FaSearch } from "react-icons/fa";
import HeftCard from "./parts/HeftCard";
import OrderSummary from "./parts/OrderSummary";
import OrderConfirmation, { type Confirmed } from "./parts/OrderConfirmation";
import CoversIn from "./parts/CoversIn";
import StickyBox from "./parts/StickyBox";
import MobileOrderBar from "./parts/MobileOrderBar";
import {
  countOf,
  estimate,
  OFFER_MIN,
  yearOf,
  type Edition,
  type EditionWithQty,
  type HeftType,
} from "./parts/pricing";

const PAGE_SIZE = 12;

// Texto donde busca el buscador: número, títulos, subtítulos, regiones y temas
const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const searchText = (e: Edition) =>
  plain(
    [
      `ila ${e.number}`,
      e.title,
      e.titleES,
      e.subtitle,
      e.subtitleES,
      ...[...(e.regions || []), ...(e.topics || [])].flatMap((x) => [
        x.name,
        x.nameES,
      ]),
    ]
      .filter(Boolean)
      .join(" "),
  );

// 👇 añade esto después de tus imports
type RecipientData = {
  salutation: string;
  firstName: string;
  lastName: string;
  institution: string;
  street: string;
  addressExtra: string;
  zip: string;
  city: string;
  country: string;
  phone: string;
};

// splits[itemKey][recipientIndex] = qty asignada a ese destinatario.
// recipientIndex: -1 = comprador, 0 = Empfänger 1, 1 = Empfänger 2
type ItemSplit = Record<number, number>;
type SplitsMap = Record<string, ItemSplit>;

type OrderFormProps = {
  cart: { key: string; item: EditionWithQty }[];
  recipients: RecipientData[];
  splits: SplitsMap;
  onAddRecipient: () => void;
  onRemoveRecipient: () => void;
  onClearRecipients: () => void;
  onRecipientChange: (
    index: number,
    field: keyof RecipientData,
    value: string,
  ) => void;
  onMove: (key: string, recipient: number, delta: number) => void;
  onCountryChange: (country: string) => void;
  onOrderSuccess: (buyer: { firstName: string; email: string }) => void;
};
// alias con tipado (OrderForm es JS)
const TypedOrderForm = OrderForm as unknown as React.FC<OrderFormProps>;

const emptyRecipient = (country: string): RecipientData => ({
  salutation: "",
  firstName: "",
  lastName: "",
  institution: "",
  street: "",
  addressExtra: "",
  zip: "",
  city: "",
  country,
  phone: "",
});

function SingleDossierOrderContent() {
  const locale = useLocale();
  const t = useTranslations("orderForm");
  const th = useTranslations("heftOrder");
  const searchParams = useSearchParams();
  const preselectEditionId = searchParams.get("editionId");
  const focusParam = searchParams.get("focus");
  const {
    items: cartItems,
    hydrated: cartHydrated,
    replaceCart,
    clearCart,
  } = useCart();
  const seededRef = useRef(false);
  const selectorRef = useRef<HTMLElement | null>(null);
  const formRef = useRef<HTMLDivElement | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [atForm, setAtForm] = useState(false);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE_SIZE);
  const [normalEditions, setNormalEditions] = useState<Edition[]>([]);
  const [offerEditions, setOfferEditions] = useState<Edition[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedNormal, setSelectedNormal] = useState<EditionWithQty[]>([]);
  const [selectedOffers, setSelectedOffers] = useState<EditionWithQty[]>([]);

  const [year, setYear] = useState<string>("all");
  const [dossierType, setDossierType] = useState<HeftType>("normal");

  // 👉 destinatarios alternativos (máx. 2 además del comprador)
  const defaultCountry = locale === "de" ? "Deutschland" : "España";
  const [activeRecipients, setActiveRecipients] = useState<number>(0);
  const [recipients, setRecipients] = useState<RecipientData[]>([
    emptyRecipient(defaultCountry),
    emptyRecipient(defaultCountry),
  ]);
  // splits: cuántas unidades de cada item van a cada destinatario
  const [splits, setSplits] = useState<SplitsMap>({});

  // País elegido fuera de Alemania: el envío no tiene precio publicado
  const [abroad, setAbroad] = useState(false);
  const [confirmed, setConfirmed] = useState<Confirmed | null>(null);

  const updateRecipient = (
    index: number,
    field: keyof RecipientData,
    value: string,
  ) => {
    setRecipients((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  // Añade `delta` unidades de un item al split del comprador (-1).
  // Si delta<0, se quita primero del comprador, luego de rec0, luego de rec1.
  const adjustSplit = (key: string, delta: number) => {
    setSplits((prev) => {
      const cur: ItemSplit = { ...(prev[key] || {}) };
      if (delta > 0) {
        cur[-1] = (cur[-1] || 0) + delta;
      } else {
        let toRemove = -delta;
        for (const idx of [-1, 0, 1]) {
          if (toRemove <= 0) break;
          const have = cur[idx] || 0;
          const take = Math.min(have, toRemove);
          cur[idx] = have - take;
          toRemove -= take;
        }
      }
      return { ...prev, [key]: cur };
    });
  };

  // Mueve `qty` unidades de un item entre destinatarios
  const moveUnits = (
    key: string,
    fromIdx: number,
    toIdx: number,
    qty: number,
  ) => {
    setSplits((prev) => {
      const cur: ItemSplit = { ...(prev[key] || {}) };
      const have = cur[fromIdx] || 0;
      const move = Math.min(have, qty);
      cur[fromIdx] = have - move;
      cur[toIdx] = (cur[toIdx] || 0) + move;
      return { ...prev, [key]: cur };
    });
  };

  // Añade un destinatario extra (hasta 2). El primero se lleva todo: lo más
  // común es mandar el pedido entero a otra persona.
  const addRecipient = () => {
    if (activeRecipients === 0) {
      setSplits((prev) =>
        Object.fromEntries(
          Object.entries(prev).map(([key, split]) => [
            key,
            { [-1]: 0, 0: Object.values(split).reduce((a, b) => a + b, 0) },
          ]),
        ),
      );
    }
    setActiveRecipients((prev) => Math.min(prev + 1, 2));
  };

  // Vuelta a "todo a mi dirección" (lo escrito queda, por si se arrepiente)
  const clearRecipients = () => {
    setActiveRecipients(0);
    setSplits((prev) =>
      Object.fromEntries(
        Object.entries(prev).map(([key, split]) => [
          key,
          { [-1]: Object.values(split).reduce((a, b) => a + b, 0) },
        ]),
      ),
    );
  };

  // Quita el último destinatario: devuelve sus items al comprador y resetea sus datos
  const removeLastRecipient = () => {
    setActiveRecipients((prev) => {
      const newCount = Math.max(prev - 1, 0);
      const removedIdx = newCount; // índice del que se quita
      // mover unidades al comprador
      setSplits((p) => {
        const next: SplitsMap = {};
        for (const [key, split] of Object.entries(p)) {
          const ns: ItemSplit = { ...split };
          if ((ns[removedIdx] || 0) > 0) {
            ns[-1] = (ns[-1] || 0) + (ns[removedIdx] || 0);
            delete ns[removedIdx];
          }
          next[key] = ns;
        }
        return next;
      });
      // resetear datos del destinatario removido
      setRecipients((p) => {
        const next = [...p];
        next[removedIdx] = emptyRecipient(defaultCountry);
        return next;
      });
      return newCount;
    });
  };

  const addToOrder = (edition: Edition, type: "normal" | "offer") => {
    const key = `${type}-${edition.id}`;
    if (type === "normal") {
      setSelectedNormal((prev) => {
        const exists = prev.find((item) => item.id === edition.id);
        if (exists) {
          return prev.map((item) =>
            item.id === edition.id ? { ...item, qty: item.qty + 1 } : item,
          );
        }
        return [...prev, { ...edition, qty: 1 }];
      });
    } else if (type === "offer") {
      setSelectedOffers((prev) => {
        const exists = prev.find((item) => item.id === edition.id);
        if (exists) {
          return prev.map((item) =>
            item.id === edition.id ? { ...item, qty: item.qty + 1 } : item,
          );
        }
        return [...prev, { ...edition, qty: 1 }];
      });
    }
    adjustSplit(key, 1);
  };

  // −1 / +1 sobre un Heft que ya está en el pedido; en 0 sale del pedido
  const updateQty = (type: HeftType, id: number, delta: number) => {
    const key = `${type}-${id}`;
    const items = type === "normal" ? selectedNormal : selectedOffers;
    const setter = type === "normal" ? setSelectedNormal : setSelectedOffers;
    const current = items.find((item) => item.id === id);
    if (!current) return;
    if (current.qty + delta <= 0) {
      setter((prev) => prev.filter((item) => item.id !== id));
      setSplits((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }
    setter((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, qty: item.qty + delta } : item,
      ),
    );
    adjustSplit(key, delta);
  };

  useEffect(() => {
    fetch("/api/editions")
      .then((res) => res.json())
      .then((data: Edition[]) => {
        // Filtrar solo las ediciones disponibles para ordenar
        const available = data.filter((e) => e.isAvailableToOrder);

        // Separar en normales (sin oferta especial) y ofertas especiales
        const normal = available.filter((e) => !e.isSpecialOffer);
        const offers = available.filter((e) => e.isSpecialOffer);
        // Lo más nuevo primero
        const newestFirst = (a: Edition, b: Edition) => b.number - a.number;
        setNormalEditions(normal.sort(newestFirst));
        setOfferEditions(offers.sort(newestFirst));

        setLoading(false);
      })
      .catch((err) => {
        console.error("Error loading editions:", err);
        setLoading(false);
      });
  }, []);

  // Sembrar selección desde el carrito (una sola vez, cuando editions y carrito están listos).
  // El form toma una "foto" del carrito al entrar; luego sincroniza de vuelta.
  useEffect(() => {
    if (loading || !cartHydrated || seededRef.current) return;
    seededRef.current = true;

    const byId = new Map<number, Edition>();
    [...normalEditions, ...offerEditions].forEach((e) => byId.set(e.id, e));

    // Combinar items del carrito con un posible ?editionId (deep-link del editorial)
    const seed = new Map<
      string,
      { edition: Edition; type: "normal" | "offer"; qty: number }
    >();
    for (const it of cartItems) {
      const edition = byId.get(it.id);
      if (!edition) continue;
      const type = edition.isSpecialOffer ? "offer" : "normal";
      seed.set(`${type}-${edition.id}`, { edition, type, qty: it.qty });
    }
    if (preselectEditionId) {
      const edition = byId.get(Number(preselectEditionId));
      if (edition) {
        const type = edition.isSpecialOffer ? "offer" : "normal";
        const key = `${type}-${edition.id}`;
        if (!seed.has(key)) seed.set(key, { edition, type, qty: 1 });
      }
    }

    if (seed.size === 0) return;

    const nextNormal: EditionWithQty[] = [];
    const nextOffers: EditionWithQty[] = [];
    const nextSplits: SplitsMap = {};
    let hasOffer = false;
    let lastType: "normal" | "offer" = "normal";

    seed.forEach(({ edition, type, qty }, key) => {
      const withQty: EditionWithQty = { ...edition, qty };
      if (type === "offer") {
        nextOffers.push(withQty);
        hasOffer = true;
      } else {
        nextNormal.push(withQty);
      }
      nextSplits[key] = { [-1]: qty };
      lastType = type;
    });

    setSelectedNormal(nextNormal);
    setSelectedOffers(nextOffers);
    setSplits(nextSplits);
    setDossierType(lastType);

    // Con ofertas por debajo del mínimo: a la pestaña de ofertas, a completarlas.
    // Si no, y se llegó con ?focus=cart (botón del carrito): en el móvil se abre
    // el pedido; en escritorio está siempre al lado, así que se baja a los datos.
    if (hasOffer && countOf(nextOffers) < OFFER_MIN) {
      setDossierType("offer");
      setTimeout(() => {
        selectorRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 300);
    } else if (focusParam === "cart") {
      if (window.matchMedia("(min-width: 1024px)").matches) {
        setTimeout(() => {
          formRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }, 300);
      } else {
        setSheetOpen(true);
      }
    }
  }, [
    loading,
    cartHydrated,
    cartItems,
    normalEditions,
    offerEditions,
    preselectEditionId,
    focusParam,
  ]);

  // Sincronizar la selección de vuelta al carrito (sólo después del seed inicial)
  useEffect(() => {
    if (!seededRef.current) return;
    const next = [
      ...selectedNormal.map((it) => ({
        id: it.id,
        type: "normal" as const,
        qty: it.qty,
      })),
      ...selectedOffers.map((it) => ({
        id: it.id,
        type: "offer" as const,
        qty: it.qty,
      })),
    ];
    replaceCart(next);
  }, [selectedNormal, selectedOffers, replaceCart]);

  // ¿Está el formulario a la vista? (la barra del móvil deja de ofrecer "Weiter")
  useEffect(() => {
    const el = formRef.current;
    if (loading || !el) return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setAtForm(entry.isIntersecting || entry.boundingClientRect.top < 0),
      { rootMargin: "0px 0px -35% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loading]);

  const index = useMemo(
    () =>
      new Map(
        [...normalEditions, ...offerEditions].map((e) => [e.id, searchText(e)]),
      ),
    [normalEditions, offerEditions],
  );

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <IlaLoader />
      </div>
    );
  }

  const sums = estimate(
    selectedNormal,
    selectedOffers,
    abroad || activeRecipients > 0,
  );
  const canCheckout = sums.count > 0 && sums.offerMissing === 0;

  // Buscar mira todos los años (y las dos pestañas muestran cuántos hay)
  const words = plain(query).split(/\s+/).filter(Boolean);
  const searching = words.length > 0;
  const matches = (e: Edition) =>
    words.every((word) => index.get(e.id)?.includes(word));
  const byType = { normal: normalEditions, offer: offerEditions };
  const found = {
    normal: searching ? normalEditions.filter(matches) : normalEditions,
    offer: searching ? offerEditions.filter(matches) : offerEditions,
  };
  const years = Array.from(new Set(byType[dossierType].map(yearOf)))
    .filter((y): y is number => y !== null)
    .sort((a, b) => b - a);
  const results =
    searching || year === "all"
      ? found[dossierType]
      : found[dossierType].filter((e) => String(yearOf(e)) === year);

  const changeType = (type: HeftType) => {
    setDossierType(type);
    setYear("all");
    setShown(PAGE_SIZE);
  };

  const selected = dossierType === "normal" ? selectedNormal : selectedOffers;
  const qtyOf = (id: number) => selected.find((i) => i.id === id)?.qty || 0;
  const changeCard = (edition: Edition, delta: number) =>
    qtyOf(edition.id) === 0
      ? addToOrder(edition, dossierType)
      : updateQty(dossierType, edition.id, delta);

  const goToForm = () => {
    setSheetOpen(false);
    // después de que la hoja del móvil devuelva el scroll a la página
    setTimeout(
      () =>
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      50,
    );
  };

  const renderSummary = (inColumn: boolean) => (
    <OrderSummary
      normal={selectedNormal}
      offers={selectedOffers}
      sums={sums}
      onChange={updateQty}
      onContinue={goToForm}
      atForm={inColumn && atForm}
    />
  );

  if (confirmed) {
    return (
      <OrderConfirmation
        order={confirmed}
        onAgain={() => {
          setConfirmed(null);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  // Hero: los Hefte más recientes que se pueden pedir, con tapa
  const heroCovers = [...normalEditions]
    .filter((e) => e.coverImage)
    .sort(
      (a, b) =>
        new Date(b.datePublished || 0).getTime() -
        new Date(a.datePublished || 0).getTime(),
    )
    .slice(0, 6)
    .map((e) => ({
      src: e.coverImage as string,
      issue: `ila ${e.number}`,
      alt: `ila ${e.number}`,
    }));

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <OrderHero
        compact
        title={t("orderTitle")}
        subtitle={th("heroText")}
        product={<CoversIn covers={heroCovers} />}
      />

      <div
        className={`mx-auto max-w-6xl px-2 pt-6 dark:text-gray-200 sm:px-4 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8 lg:pb-16 lg:pt-8 ${sums.count > 0 ? "pb-28" : "pb-14"}`}
      >
        <div className="min-w-0">
          {/* ── Elegir ── */}
          <section ref={selectorRef} className="scroll-mt-24">
            <div
              role="tablist"
              aria-label={t("orderTitle")}
              className="grid grid-cols-2 border-b-2 border-[#BD0E0D]"
            >
              {(["normal", "offer"] as const).map((type) => {
                const active = dossierType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => changeType(type)}
                    className={`px-3 py-3 text-left transition-colors sm:px-5 ${
                      active
                        ? "bg-[#BD0E0D] text-white"
                        : "bg-white text-gray-900 hover:bg-red-50 dark:bg-gray-900 dark:text-gray-100 dark:hover:bg-gray-800"
                    }`}
                  >
                    <span className="block font-oswald text-lg font-semibold leading-tight sm:text-[22px]">
                      {th(`${type}Tab`)}
                      {searching && (
                        <span className="tabular-nums">
                          {" "}
                          ({found[type].length})
                        </span>
                      )}
                    </span>
                    <span
                      className={`mt-0.5 block text-[13px] font-semibold ${active ? "text-white/90" : "text-[#BD0E0D] dark:text-red-400"}`}
                    >
                      {th(`${type}Price`)}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-[13px] leading-snug text-gray-600 dark:text-gray-400">
              {th(`${dossierType}Rules`)}
            </p>

            <div className="mt-5 flex gap-2">
              <label className="relative min-w-0 flex-1">
                <span className="sr-only">{th("search")}</span>
                <FaSearch
                  size={14}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setShown(PAGE_SIZE);
                  }}
                  placeholder={th("searchPlaceholder")}
                  className="h-12 w-full rounded-none border border-gray-300 bg-white pl-10 pr-1 text-base sm:pr-3 focus:border-[#BD0E0D] focus:outline-none focus:ring-1 focus:ring-[#BD0E0D] dark:border-gray-600 dark:bg-gray-900"
                />
              </label>
              <label className={`shrink-0 ${searching ? "hidden" : ""}`}>
                <span className="sr-only">{th("year")}</span>
                <select
                  value={year}
                  onChange={(e) => {
                    setYear(e.target.value);
                    setShown(PAGE_SIZE);
                  }}
                  className="h-12 rounded-none border border-gray-300 bg-white px-2 text-base sm:px-3 focus:border-[#BD0E0D] focus:outline-none focus:ring-1 focus:ring-[#BD0E0D] dark:border-gray-600 dark:bg-gray-900"
                >
                  <option value="all">{th("allYears")}</option>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p
              aria-live="polite"
              className="mb-3 mt-3 text-[13px] text-gray-500 dark:text-gray-400"
            >
              {th("available", { count: results.length })}
            </p>

            {results.length > 0 ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
                {results.slice(0, shown).map((edition) => (
                  <HeftCard
                    key={edition.id}
                    edition={edition}
                    type={dossierType}
                    qty={qtyOf(edition.id)}
                    onChange={(delta) => changeCard(edition, delta)}
                  />
                ))}
              </ul>
            ) : (
              <div className="border border-gray-200 bg-white px-5 py-10 text-center dark:border-gray-700 dark:bg-gray-900">
                <p className="font-bold">{th("noResults")}</p>
                {found[dossierType === "normal" ? "offer" : "normal"].length >
                  0 && (
                  <button
                    type="button"
                    onClick={() =>
                      changeType(dossierType === "normal" ? "offer" : "normal")
                    }
                    className="mt-3 min-h-11 text-sm font-bold text-[#BD0E0D] underline underline-offset-4 dark:text-red-400"
                  >
                    {th("otherTab", {
                      count:
                        found[dossierType === "normal" ? "offer" : "normal"]
                          .length,
                      tab: th(
                        dossierType === "normal" ? "offerTab" : "normalTab",
                      ),
                    })}
                  </button>
                )}
              </div>
            )}
            {results.length > shown && (
              <button
                type="button"
                onClick={() => setShown((n) => n + PAGE_SIZE)}
                className="mt-5 h-12 w-full border border-gray-300 bg-white text-sm font-bold text-gray-800 transition-colors hover:border-[#BD0E0D] hover:text-[#BD0E0D] dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
              >
                {th("showMore", { count: results.length - shown })}
              </button>
            )}
          </section>

          {/* ── Datos y envío ── */}
          <section ref={formRef} className="mt-14 scroll-mt-24">
            {!canCheckout && (
              <p className="border-l-[3px] border-[#BD0E0D] bg-white px-4 py-4 text-[15px] leading-snug shadow-sm dark:bg-gray-900">
                {sums.count === 0
                  ? th("formEmpty")
                  : th("offerMissing", { count: sums.offerMissing })}
              </p>
            )}
            {/* oculto y no desmontado: lo ya escrito no se pierde */}
            <div className={canCheckout ? "" : "hidden"}>
              <TypedOrderForm
                cart={[
                  ...selectedNormal.map((item) => ({
                    key: `normal-${item.id}`,
                    item,
                  })),
                  ...selectedOffers.map((item) => ({
                    key: `offer-${item.id}`,
                    item,
                  })),
                ]}
                recipients={recipients.slice(0, activeRecipients)}
                splits={splits}
                onAddRecipient={addRecipient}
                onRemoveRecipient={removeLastRecipient}
                onClearRecipients={clearRecipients}
                onRecipientChange={updateRecipient}
                onMove={(key, recipient, delta) =>
                  delta > 0
                    ? moveUnits(key, -1, recipient, 1)
                    : moveUnits(key, recipient, -1, 1)
                }
                onCountryChange={(country) =>
                  setAbroad(!["Deutschland", "Alemania"].includes(country))
                }
                onOrderSuccess={(buyer) => {
                  setConfirmed({
                    ...buyer,
                    items: [...selectedNormal, ...selectedOffers],
                    sums,
                  });
                  // vacía también el carrito (la selección se sincroniza sola)
                  setSelectedNormal([]);
                  setSelectedOffers([]);
                  setSplits({});
                  setActiveRecipients(0);
                  setAbroad(false);
                  clearCart();
                }}
              />
            </div>
          </section>
        </div>

        {/* ── El pedido, siempre al lado (escritorio) ── */}
        <aside className="-mt-4 hidden lg:block">
          <StickyBox>
            <div className="flex max-h-[calc(100vh-110px)] flex-col border border-gray-200 border-t-4 border-t-[#BD0E0D] bg-white shadow-sm dark:border-gray-700 dark:border-t-[#BD0E0D] dark:bg-gray-900">
              <div className="flex shrink-0 items-baseline justify-between gap-3 px-5 pb-2 pt-4">
                <h2 className="font-oswald text-[22px] font-semibold leading-tight">
                  {th("summaryTitle")}
                </h2>
                {sums.count > 0 && (
                  <span className="text-[13px] text-gray-500 dark:text-gray-400">
                    {th("count", { count: sums.count })}
                  </span>
                )}
              </div>
              {renderSummary(true)}
            </div>
          </StickyBox>
        </aside>
      </div>

      <MobileOrderBar
        sums={sums}
        open={sheetOpen}
        setOpen={setSheetOpen}
        onContinue={goToForm}
        atForm={atForm}
      >
        {renderSummary(false)}
      </MobileOrderBar>
    </div>
  );
}

export default function SingleDossierOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center py-20">
          <IlaLoader />
        </div>
      }
    >
      <SingleDossierOrderContent />
    </Suspense>
  );
}
