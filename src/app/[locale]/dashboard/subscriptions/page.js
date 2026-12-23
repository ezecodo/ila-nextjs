"use client";

import { useEffect, useState, useRef } from "react";
import {
  FaCheck,
  FaDownload,
  FaSearch,
  FaQuestionCircle,
} from "react-icons/fa";
import { useLocale, useTranslations } from "next-intl";
import {
  MobileCard,
  MobileContact,
  StatusBadge,
} from "../components/MobileCards";
import { refreshAdminCounts } from "../components/useAdminCounts";
import useDialog from "../components/ConfirmDialog/useDialog";
import {
  badge,
  btnClose,
  btnGreen,
  btnRow,
  input,
} from "../components/dashStyles";

export default function SubscriptionsPage() {
  const t = useTranslations("abo.admin");
  const td = useTranslations("adminDialog");
  const { ask, tell, dialog } = useDialog();
  const tCards = useTranslations("mobileCards");
  const [subscriptions, setSubscriptions] = useState([]);
  const [newSubscriptionsCount, setNewSubscriptionsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [selectedSub, setSelectedSub] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [openingId, setOpeningId] = useState(null);
  const locale = useLocale();
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [search, setSearch] = useState("");
  const [headerHeight, setHeaderHeight] = useState(0);
  const headerRef = useRef(null);

  // Medición dinámica del header
  useEffect(() => {
    const measureHeaderHeight = () => {
      if (headerRef.current) setHeaderHeight(headerRef.current.offsetHeight);
    };
    measureHeaderHeight();
    window.addEventListener("resize", measureHeaderHeight);
    const observer = new MutationObserver(measureHeaderHeight);
    if (headerRef.current) {
      observer.observe(headerRef.current, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "style"],
      });
    }
    return () => {
      window.removeEventListener("resize", measureHeaderHeight);
      observer.disconnect();
    };
  }, []);

  // Cargar suscripciones
  useEffect(() => {
    async function fetchSubscriptions() {
      try {
        const res = await fetch("/api/subscriptions");
        if (!res.ok) throw new Error("Error cargando suscripciones");
        const data = await res.json();
        setSubscriptions(data.subscriptions || []);
        setNewSubscriptionsCount(data.newSubscriptionsCount || 0);
      } catch (err) {
        console.error("❌ Error:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchSubscriptions();
  }, []);

  async function handleExportCsv() {
    if (exporting || newSubscriptionsCount === 0) return;
    setExporting(true);
    try {
      const res = await fetch("/api/subscriptions/export-csv");
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const today = new Date().toISOString().slice(0, 10);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ila-abos-${today}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("❌ Error exportando CSV:", err);
      tell({ title: t("exportCsvError"), tone: "danger" });
    } finally {
      setExporting(false);
    }
  }

  // Devuelve el mensaje que muestra el aviso al terminar
  async function markProcessed(id) {
    let pdfAbo;
    try {
      const res = await fetch(`/api/subscriptions/${id}`, { method: "PATCH" });
      if (!res.ok) throw new Error("Error al actualizar la suscripción");
      ({ pdfAbo } = await res.json());
    } catch (err) {
      console.error("❌ Error al actualizar suscripción:", err);
      return {
        title: td("saveError"),
        message: td("tryAgain"),
        tone: "danger",
      };
    }
    setShowModal(false);
    refreshAdminCounts();
    try {
      const updatedData = await (await fetch("/api/subscriptions")).json();
      setSubscriptions(updatedData.subscriptions || []);
      setNewSubscriptionsCount(updatedData.newSubscriptionsCount || 0);
    } catch (err) {
      // ya quedó guardado: solo falló refrescar la lista
      console.error("❌ Error al refrescar suscripciones:", err);
    }
    let message;
    if (pdfAbo) {
      const key = pdfAbo.isRedeemed
        ? "digitalActive"
        : pdfAbo.emailSent
          ? "digitalInvited"
          : "digitalNotSent";
      message = td(key, { email: pdfAbo.email });
    }
    return { title: td("aboDone"), message, tone: "success" };
  }

  // Abrir detalles
  async function openSubDetails(id) {
    setOpeningId(id);
    try {
      const res = await fetch(`/api/subscriptions/${id}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Error cargando suscripción");
      const data = await res.json();
      setSelectedSub(data);
      setShowModal(true);
    } catch (err) {
      console.error("❌ Error en openSubDetails:", err);
    } finally {
      setOpeningId(null);
    }
  }

  const filteredSubs = subscriptions.filter(
    (s) =>
      s.firstName.toLowerCase().includes(search.toLowerCase()) ||
      s.lastName.toLowerCase().includes(search.toLowerCase()) ||
      s.email.toLowerCase().includes(search.toLowerCase()),
  );

  if (loading) {
    return <p className="text-center text-gray-500">{t("loading")}</p>;
  }

  return (
    <>
      <div ref={headerRef} className="absolute top-0 left-0 w-full -z-10" />

      <div className="max-w-7xl mx-auto py-4 px-3 md:py-10 md:px-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 md:mb-8 gap-3 md:gap-4">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-3">
            {t("title")}
            <button
              onClick={() => setShowHelpModal(true)}
              className="p-2 text-gray-500 hover:text-[#BD0E0D] hover:border-[#BD0E0D] border border-gray-300 dark:border-gray-600 transition-colors"
              title={t("help_modal.trigger_tooltip")}
            >
              <FaQuestionCircle className="text-base" />
            </button>
          </h1>
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <button
              onClick={handleExportCsv}
              disabled={newSubscriptionsCount === 0 || exporting}
              title={newSubscriptionsCount === 0 ? t("exportCsvEmpty") : ""}
              className={`max-md:hidden ${btnGreen}`}
            >
              <FaDownload aria-hidden size={13} />
              {t("exportCsvButton", { count: newSubscriptionsCount })}
            </button>
            <div className="relative w-full sm:w-72">
              <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder={t("searchPlaceholder")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`w-full pl-10 pr-3 py-2 text-base md:text-sm ${input}`}
              />
            </div>
          </div>
        </div>

        {/* ── Mobile: cards ───────────────────────────────────── */}
        <div className="space-y-2 md:hidden">
          {filteredSubs.map((sub) => (
            <MobileCard
              key={sub.id}
              title={`${sub.firstName} ${sub.lastName}`}
              date={new Date(sub.createdAt).toLocaleDateString(locale)}
              isNew={sub.isNew}
              busy={openingId === sub.id}
              onOpen={() => openSubDetails(sub.id)}
            >
              {tCards(`type_${sub.type}`)} ·{" "}
              {sub.format === "PDF" ? "PDF" : tCards("print")}
              {sub.isGift && ` · ${t("gift")}`}
              {sub.gift && (
                <span className="block text-gray-600 dark:text-gray-400">
                  {t("reward")}: {sub.gift.name || t("yes")}
                </span>
              )}
            </MobileCard>
          ))}

          {filteredSubs.length === 0 && (
            <p className="py-8 text-center text-gray-600 dark:text-gray-400">
              {t("noResults")}
            </p>
          )}
        </div>

        {/* ── Desktop: tabla ──────────────────────────────────── */}
        <div className="hidden md:block overflow-x-auto border border-gray-200 dark:border-gray-700">
          <table className="w-full border-collapse bg-white dark:bg-gray-900 text-sm">
            <thead>
              <tr className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 uppercase text-xs tracking-wider">
                <th className="px-4 py-3 text-left">{t("date")}</th>
                <th className="px-4 py-3 text-left">{tCards("status")}</th>
                <th className="px-4 py-3 text-left">{t("customer")}</th>
                <th className="px-4 py-3 text-left">{t("type")}</th>
                <th className="px-4 py-3 text-left">{t("reward")}</th>
                <th className="px-4 py-3 text-left">{t("gift")}</th>
                <th className="px-4 py-3 text-left">{t("actions")}</th>
              </tr>
            </thead>
            <tbody>
              {filteredSubs.map((sub) => (
                <tr
                  key={sub.id}
                  className={`border-t border-gray-200 transition dark:border-gray-700 ${sub.isNew ? "bg-[#BD0E0D]/5 hover:bg-[#BD0E0D]/10" : "hover:bg-gray-50 dark:hover:bg-gray-800"}`}
                >
                  <td
                    className={`whitespace-nowrap px-4 py-3 ${sub.isNew ? "shadow-[inset_4px_0_0_#BD0E0D]" : ""}`}
                  >
                    {new Date(sub.createdAt).toLocaleDateString(locale)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge isNew={sub.isNew} />
                  </td>
                  <td className="px-4 py-3 [overflow-wrap:anywhere]">
                    <span className="block font-medium text-gray-800 dark:text-gray-100">
                      {sub.firstName} {sub.lastName}
                    </span>
                    <span className="block text-gray-600 dark:text-gray-300">
                      {sub.email}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block font-medium text-gray-800 dark:text-gray-100">
                      {tCards(`type_${sub.type}`)}
                    </span>
                    <span className="block text-gray-600 dark:text-gray-300">
                      {sub.format === "PDF" ? "PDF" : tCards("print")}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {sub.gift ? (
                      <span className={badge}>
                        🏅 {sub.gift.name || t("yes")}
                      </span>
                    ) : (
                      <span className="text-gray-500">{t("no")}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {sub.isGift ? (
                      <>
                        <span className={badge}>🎁 {t("yes")}</span>
                        {sub.giftSubscriptionDuration && (
                          <span className="mt-1 block text-xs text-gray-600 dark:text-gray-300">
                            {sub.giftSubscriptionDuration === "ONE_YEAR"
                              ? t("oneYear")
                              : t("untilCancelled")}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-gray-500">{t("no")}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => openSubDetails(sub.id)}
                      className={btnRow}
                    >
                      {t("viewDetails")}
                    </button>
                  </td>
                </tr>
              ))}

              {filteredSubs.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-6 text-center text-gray-500 dark:text-gray-400"
                  >
                    {t("noResults")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Modal */}
        {showModal && selectedSub && (
          <div
            className="fixed inset-0 bg-black/60 flex items-stretch md:items-center justify-center z-[999] md:p-4"
            style={{ marginTop: `${headerHeight}px` }}
          >
            <div className="bg-white dark:bg-gray-900 border-t-4 border-[#BD0E0D] shadow-2xl max-w-3xl w-full md:max-h-[80vh] overflow-y-auto md:mx-4 relative">
              {/* Botón de cerrar */}
              <button
                onClick={() => setShowModal(false)}
                className={`fixed md:absolute top-3 right-3 md:top-4 md:right-4 w-11 h-11 md:w-9 md:h-9 ${btnClose}`}
                aria-label="Cerrar"
              >
                ✕
              </button>

              <div className="p-6 md:p-8 pt-12">
                <h2 className="pr-10 md:pr-0 text-2xl font-bold mb-4 md:mb-6 break-words text-gray-800 dark:text-gray-100">
                  {t("subscriptionFrom")} {selectedSub.firstName}{" "}
                  {selectedSub.lastName}
                </h2>
                <MobileContact
                  email={selectedSub.email}
                  phone={selectedSub.phone}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Información del cliente (PAGADOR) */}
                  <div className="space-y-3">
                    <p>
                      <span className="font-semibold">{t("email")}:</span>{" "}
                      {selectedSub.email}
                    </p>
                    <p>
                      <span className="font-semibold">{t("address")}:</span>{" "}
                      {selectedSub.street}, {selectedSub.zip} {selectedSub.city}
                      , {selectedSub.country}
                    </p>
                    {selectedSub.phone && (
                      <p>
                        <span className="font-semibold">{t("phone")}:</span>{" "}
                        {selectedSub.phone}
                      </p>
                    )}
                    {selectedSub.message && (
                      <p className="italic text-gray-600 dark:text-gray-400">
                        {selectedSub.message}
                      </p>
                    )}

                    {/* Premio para el pagador */}
                    {selectedSub.gift &&
                      (!selectedSub.isGift ||
                        selectedSub.giftDelivery === "to_payer") && (
                        <div className="pt-3 border-t border-gray-200 dark:border-gray-700 mt-3">
                          <p className="flex items-start gap-2">
                            <span className="font-semibold">
                              {t("reward")}:
                            </span>
                            <span className="flex-1">
                              🏅 {selectedSub.gift.name}
                              <span className="block text-xs text-gray-500 mt-1">
                                {t("rewardForPayer") ||
                                  "Prämie für den Abonnenten"}
                              </span>
                            </span>
                          </p>
                        </div>
                      )}
                  </div>

                  {/* Detalles del Abo */}
                  <div className="space-y-2">
                    <p>
                      <span className="font-semibold">{t("type")}:</span>{" "}
                      {selectedSub.type}
                    </p>
                    <p>
                      <span className="font-semibold">{t("format")}:</span>{" "}
                      {selectedSub.format}
                    </p>
                    {selectedSub.donationExtra && (
                      <p>
                        <span className="font-semibold">{t("donation")}:</span>{" "}
                        {selectedSub.donationExtra} €
                      </p>
                    )}
                    <p>
                      <span className="font-semibold">{t("gift")}:</span>{" "}
                      {selectedSub.isGift ? `🎁 ${t("yes")}` : "—"}
                    </p>
                    {selectedSub.isGift &&
                      selectedSub.giftSubscriptionDuration && (
                        <p>
                          <span className="font-semibold">
                            {t("giftSubscriptionDuration")}:
                          </span>{" "}
                          {selectedSub.giftSubscriptionDuration === "ONE_YEAR"
                            ? t("oneYear")
                            : t("untilCancelled")}
                        </p>
                      )}
                  </div>
                </div>

                {/* Si es regalo, mostrar bloque separado del DESTINATARIO */}
                {selectedSub.isGift && (
                  <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-6">
                    <h3 className="text-lg font-semibold mb-3 text-gray-800 dark:text-gray-100">
                      {t("giftRecipient")}
                    </h3>

                    <div className="space-y-2">
                      <p>
                        <span className="font-semibold">
                          {t("giftRecipientName")}:
                        </span>{" "}
                        {selectedSub.giftRecipientName}
                      </p>

                      <p>
                        <span className="font-semibold">
                          {t("giftRecipientEmail")}:
                        </span>{" "}
                        {selectedSub.giftRecipientEmail}
                      </p>

                      <p>
                        <span className="font-semibold">
                          {t("giftRecipientAddress")}:
                        </span>{" "}
                        {selectedSub.giftRecipientStreet},{" "}
                        {selectedSub.giftRecipientZip}{" "}
                        {selectedSub.giftRecipientCity},{" "}
                        {selectedSub.giftRecipientCountry}
                      </p>

                      {/* Premio SOLO si giftDelivery === "to_recipient" */}
                      {selectedSub.gift &&
                        selectedSub.giftDelivery === "to_recipient" && (
                          <div className="pt-3 border-t border-gray-200 dark:border-gray-700 mt-3">
                            <p className="flex items-start gap-2">
                              <span className="font-semibold">
                                {t("reward")}:
                              </span>
                              <span className="flex-1">
                                🎁 {selectedSub.gift.name}
                                <span className="block text-xs text-gray-500 mt-1">
                                  {t("rewardForRecipient") ||
                                    "Prämie für den Geschenkempfänger"}
                                </span>
                              </span>
                            </p>
                          </div>
                        )}
                    </div>
                  </div>
                )}

                {/* 🎁 Regalo Promocional de Diciembre */}
                {(selectedSub.promoGiftRecipientName ||
                  selectedSub.promoGiftRecipientStreet) && (
                  <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-6">
                    <h3 className="text-lg font-semibold mb-3 text-gray-800 dark:text-gray-100 flex items-center gap-2">
                      🎁 {t("promoGiftRecipient")}
                      <span className="text-xs font-normal text-gray-500 bg-red-100 dark:bg-red-900/30 px-2 py-1">
                        Promo Diciembre 2025
                      </span>
                    </h3>

                    <div className="space-y-2 bg-red-50 dark:bg-red-900/20 p-4">
                      <p>
                        <span className="font-semibold">
                          {t("giftRecipientName")}:
                        </span>{" "}
                        {selectedSub.promoGiftRecipientName}
                      </p>

                      {selectedSub.promoGiftRecipientEmail && (
                        <p>
                          <span className="font-semibold">
                            {t("giftRecipientEmail")}:
                          </span>{" "}
                          {selectedSub.promoGiftRecipientEmail}
                        </p>
                      )}

                      <p>
                        <span className="font-semibold">
                          {t("giftRecipientAddress")}:
                        </span>{" "}
                        {selectedSub.promoGiftRecipientStreet},{" "}
                        {selectedSub.promoGiftRecipientZip}{" "}
                        {selectedSub.promoGiftRecipientCity},{" "}
                        {selectedSub.promoGiftRecipientCountry}
                      </p>
                    </div>
                  </div>
                )}

                {/* Estado de procesamiento */}
                <div className="mt-8 border-t border-gray-200 dark:border-gray-700 pt-4 text-right max-md:sticky max-md:bottom-0 max-md:-mx-6 max-md:-mb-6 max-md:bg-white max-md:px-6 max-md:pb-[calc(16px+env(safe-area-inset-bottom))] max-md:dark:bg-gray-900">
                  {selectedSub.isNew ? (
                    <button
                      onClick={() =>
                        ask({
                          title: td("aboTitle"),
                          message: td("aboText", {
                            name: `${selectedSub.firstName} ${selectedSub.lastName}`,
                          }),
                          confirmText: td("orderConfirm"),
                          action: () => markProcessed(selectedSub.id),
                        })
                      }
                      className={`max-md:min-h-[48px] max-md:w-full ${btnGreen}`}
                    >
                      <FaCheck aria-hidden size={13} />
                      {t("markProcessed")}
                    </button>
                  ) : (
                    <div className="text-sm text-gray-700 dark:text-gray-300">
                      <FaCheck
                        aria-hidden
                        size={12}
                        className="inline text-gray-500"
                      />{" "}
                      <span className="font-semibold">
                        {t("processedLabel")}
                      </span>{" "}
                      {new Date(selectedSub.updatedAt).toLocaleDateString(
                        "es-ES",
                        {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        },
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal de ayuda del módulo */}
        {showHelpModal && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[999] p-4">
            <div className="bg-white dark:bg-gray-900 border-t-4 border-[#BD0E0D] shadow-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto relative">
              <button
                onClick={() => setShowHelpModal(false)}
                className={`absolute top-4 right-4 w-9 h-9 ${btnClose}`}
                aria-label="Cerrar"
              >
                ✕
              </button>

              <div className="p-6 md:p-8 pt-12">
                <h2 className="text-xl font-bold mb-6 text-gray-800 dark:text-gray-100">
                  {t("help_modal.title")}
                </h2>

                <div className="space-y-4">
                  {[
                    "status",
                    "search",
                    "export",
                    "details",
                    "gift_vs_reward",
                    "mark_processed",
                  ].map((key) => (
                    <p
                      key={key}
                      className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed"
                    >
                      {t(`help_modal.items.${key}`)}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      {dialog}
    </>
  );
}
