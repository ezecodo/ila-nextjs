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
  btnSecondary,
  input,
} from "../components/dashStyles";

export default function OrdersPage() {
  const t = useTranslations("orders");
  const td = useTranslations("adminDialog");
  const tCards = useTranslations("mobileCards");
  const { ask, tell, dialog } = useDialog();
  const [orders, setOrders] = useState([]);
  const [newOrdersCount, setNewOrdersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [openingId, setOpeningId] = useState(null);
  const locale = useLocale();
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [search, setSearch] = useState("");
  const [headerHeight, setHeaderHeight] = useState(0);
  const headerRef = useRef(null);

  const [showReplyBox, setShowReplyBox] = useState(false);
  const [replyMessage, setReplyMessage] = useState("");

  useEffect(() => {
    const measureHeaderHeight = () => {
      if (headerRef.current) {
        setHeaderHeight(headerRef.current.offsetHeight);
      }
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

  useEffect(() => {
    async function fetchOrders() {
      try {
        const res = await fetch("/api/orders");
        if (!res.ok) throw new Error("Error cargando pedidos");
        const data = await res.json();
        setOrders(data.orders || []);
        setNewOrdersCount(data.newOrdersCount || 0);
      } catch (err) {
        console.error("❌ Error:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchOrders();
  }, []);

  async function handleExportCsv() {
    if (exporting || newOrdersCount === 0) return;
    setExporting(true);
    try {
      const res = await fetch("/api/orders/export-csv");
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const today = new Date().toISOString().slice(0, 10);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ila-bestellungen-${today}.csv`;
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
    try {
      const res = await fetch(`/api/orders/${id}`, { method: "PATCH" });
      if (!res.ok) throw new Error("Error al actualizar el pedido");
    } catch (err) {
      console.error("❌ Error al actualizar pedido:", err);
      return {
        title: td("saveError"),
        message: td("tryAgain"),
        tone: "danger",
      };
    }
    setShowModal(false);
    refreshAdminCounts();
    try {
      const updatedData = await (await fetch("/api/orders")).json();
      setOrders(updatedData.orders || []);
      setNewOrdersCount(updatedData.newOrdersCount || 0);
    } catch (err) {
      // ya quedó guardado: solo falló refrescar la lista
      console.error("❌ Error al refrescar pedidos:", err);
    }
    return { title: td("orderDone"), tone: "success" };
  }

  async function openOrderDetails(id) {
    setOpeningId(id);
    try {
      const url = `${window.location.origin}/api/orders/${String(id)}`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error("Error cargando pedido");
      const data = await res.json();
      setSelectedOrder(data);
      setShowModal(true);
    } catch (err) {
      console.error("❌ Error en openOrderDetails:", err);
    } finally {
      setOpeningId(null);
    }
  }

  const filteredOrders = orders.filter(
    (o) =>
      o.firstName.toLowerCase().includes(search.toLowerCase()) ||
      o.lastName.toLowerCase().includes(search.toLowerCase()) ||
      o.email.toLowerCase().includes(search.toLowerCase()),
  );

  if (loading) {
    return <p className="text-center text-gray-500">{t("loading")}</p>;
  }

  return (
    <>
      <div ref={headerRef} className="absolute top-0 left-0 w-full -z-10" />

      <div className="max-w-7xl mx-auto py-4 px-3 md:py-10 md:px-6">
        {/* Header con búsqueda */}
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
              disabled={newOrdersCount === 0 || exporting}
              title={newOrdersCount === 0 ? t("exportCsvEmpty") : ""}
              className={`max-md:hidden ${btnGreen}`}
            >
              <FaDownload aria-hidden size={13} />
              {t("exportCsvButton", { count: newOrdersCount })}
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
          {filteredOrders.map((order) => (
            <MobileCard
              key={order.id}
              title={`${order.firstName} ${order.lastName}`}
              date={new Date(order.createdAt).toLocaleDateString(locale)}
              isNew={order.isNew}
              busy={openingId === order.id}
              onOpen={() => openOrderDetails(order.id)}
            >
              {order.items
                .map(
                  (i) =>
                    `ila ${i.edition?.number ?? "?"}${i.qty > 1 ? ` ×${i.qty}` : ""}`,
                )
                .join(", ")}
              {order.recipients?.length > 0 && (
                <span className="block text-gray-600 dark:text-gray-400">
                  {t("addressesBadge", { count: order.recipients.length + 1 })}
                </span>
              )}
            </MobileCard>
          ))}

          {filteredOrders.length === 0 && (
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
                <th className="px-5 py-3 text-left">{t("date")}</th>
                <th className="px-5 py-3 text-left">{tCards("status")}</th>
                <th className="px-5 py-3 text-left">{t("customer")}</th>
                <th className="px-5 py-3 text-left">{t("email")}</th>
                <th className="px-5 py-3 text-center">{t("items")}</th>
                <th className="px-5 py-3 text-center">{t("actions")}</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <tr
                  key={order.id}
                  className={`border-t border-gray-200 transition dark:border-gray-700 ${order.isNew ? "bg-[#BD0E0D]/5 hover:bg-[#BD0E0D]/10" : "hover:bg-gray-50 dark:hover:bg-gray-800"}`}
                >
                  <td
                    className={`whitespace-nowrap px-5 py-3 ${order.isNew ? "shadow-[inset_4px_0_0_#BD0E0D]" : ""}`}
                  >
                    {new Date(order.createdAt).toLocaleDateString(locale)}
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge isNew={order.isNew} />
                  </td>
                  <td className="px-5 py-3 font-medium text-gray-800 dark:text-gray-100">
                    {order.firstName} {order.lastName}
                  </td>
                  <td className="px-5 py-3 text-gray-600 dark:text-gray-300">
                    {order.email}
                  </td>
                  <td className="px-5 py-3 text-center">
                    <span className={badge}>{order.items.length}</span>
                    {order.recipients?.length > 0 && (
                      <span className={`ml-2 ${badge}`}>
                        {t("addressesBadge", {
                          count: order.recipients.length + 1,
                        })}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-center">
                    <button
                      onClick={() => openOrderDetails(order.id)}
                      className={btnRow}
                    >
                      {t("viewDetails")}
                    </button>
                  </td>
                </tr>
              ))}

              {filteredOrders.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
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
        {showModal && selectedOrder && (
          <div
            className="fixed inset-0 bg-black/60 flex items-stretch md:items-center justify-center z-[999] md:p-4"
            style={{ marginTop: `${headerHeight}px` }}
          >
            <div className="bg-white dark:bg-gray-900 border-t-4 border-[#BD0E0D] shadow-2xl max-w-3xl w-full md:max-h-[80vh] overflow-y-auto md:mx-4 relative">
              <button
                onClick={() => setShowModal(false)}
                className={`fixed md:absolute top-3 right-3 md:top-4 md:right-4 w-11 h-11 md:w-9 md:h-9 ${btnClose}`}
                aria-label="Schließen"
                title="Schließen"
              >
                ✕
              </button>

              <div className="p-6 md:p-8 pt-12">
                <h2 className="pr-10 md:pr-0 text-2xl font-bold mb-4 md:mb-6 break-words text-gray-800 dark:text-gray-100">
                  {t("orderFrom")} {selectedOrder.firstName}{" "}
                  {selectedOrder.lastName}
                </h2>
                <MobileContact
                  email={selectedOrder.email}
                  phone={selectedOrder.phone}
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Info cliente */}
                  <div className="space-y-3">
                    <p>
                      <span className="font-semibold">{t("clientEmail")}:</span>{" "}
                      {selectedOrder.email}
                    </p>
                    <p>
                      <span className="font-semibold">
                        {t("clientAddress")}:
                      </span>{" "}
                      {selectedOrder.street}, {selectedOrder.zip}{" "}
                      {selectedOrder.city}, {selectedOrder.country}
                    </p>
                    {selectedOrder.phone && (
                      <p>
                        <span className="font-semibold">
                          {t("clientPhone")}:
                        </span>{" "}
                        {selectedOrder.phone}
                      </p>
                    )}
                    {selectedOrder.message && (
                      <p className="italic text-gray-600 dark:text-gray-400">
                        "{selectedOrder.message}"
                      </p>
                    )}
                    {/* Botón + textarea de respuesta */}
                    {selectedOrder.message && (
                      <div className="mt-4">
                        {!showReplyBox && (
                          <button
                            onClick={() => setShowReplyBox(true)}
                            className={btnSecondary}
                          >
                            Responder mensaje
                          </button>
                        )}

                        {showReplyBox && (
                          <div className="mt-4 space-y-3">
                            <textarea
                              className={`w-full p-3 text-sm ${input}`}
                              rows={5}
                              value={replyMessage}
                              onChange={(e) => setReplyMessage(e.target.value)}
                              placeholder="Escribe tu respuesta…"
                            />

                            <div className="flex gap-3">
                              <button
                                onClick={async () => {
                                  if (!replyMessage.trim()) {
                                    tell({
                                      title: td("replyEmpty"),
                                      tone: "danger",
                                    });
                                    return;
                                  }

                                  try {
                                    const res = await fetch(
                                      "/api/orders/reply",
                                      {
                                        method: "POST",
                                        headers: {
                                          "Content-Type": "application/json",
                                        },
                                        body: JSON.stringify({
                                          to: selectedOrder.email,
                                          message: replyMessage,
                                          subject:
                                            "Antwort zu Ihrer ila-Bestellung",
                                        }),
                                      },
                                    );

                                    if (!res.ok)
                                      throw new Error(
                                        "Error enviando respuesta",
                                      );

                                    tell({
                                      title: td("replySent"),
                                      tone: "success",
                                    });
                                    setReplyMessage("");
                                    setShowReplyBox(false);
                                  } catch (err) {
                                    console.error(err);
                                    tell({
                                      title: td("replyError"),
                                      message: td("tryAgain"),
                                      tone: "danger",
                                    });
                                  }
                                }}
                                className={btnGreen}
                              >
                                Enviar respuesta
                              </button>

                              <button
                                onClick={() => {
                                  setReplyMessage("");
                                  setShowReplyBox(false);
                                }}
                                className={btnSecondary}
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Items */}
                  <div>
                    <h3 className="text-lg font-semibold mb-3">
                      {t("requestedItems")}
                    </h3>
                    {selectedOrder.recipients?.length > 0 ? (
                      <div className="space-y-4">
                        {/* Items para el comprador */}
                        {(() => {
                          const buyerItems = selectedOrder.items.filter(
                            (i) => !i.recipientId,
                          );
                          if (buyerItems.length === 0) return null;
                          return (
                            <div className="border border-gray-200 dark:border-gray-700 p-3 bg-gray-50 dark:bg-gray-800">
                              <h4 className="text-sm font-bold text-[#BD0E0D] dark:text-red-400 mb-2">
                                {t("buyerShipmentTitle")}
                              </h4>
                              <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                                {selectedOrder.firstName}{" "}
                                {selectedOrder.lastName} ·{" "}
                                {selectedOrder.street}, {selectedOrder.zip}{" "}
                                {selectedOrder.city}, {selectedOrder.country}
                              </p>
                              <ul className="space-y-1">
                                {buyerItems.map((item) => (
                                  <li key={item.id} className="text-sm">
                                    <span className="font-medium">
                                      ila {item.edition.number}:
                                    </span>{" "}
                                    {item.edition.title}
                                    <span className={`ml-2 ${badge}`}>
                                      x{item.qty}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          );
                        })()}

                        {/* Items para cada destinatario alternativo */}
                        {selectedOrder.recipients.map((rec, idx) => {
                          const recItems = selectedOrder.items.filter(
                            (i) => i.recipientId === rec.id,
                          );
                          return (
                            <div
                              key={rec.id}
                              className="border border-gray-200 dark:border-gray-700 p-3 bg-gray-50 dark:bg-gray-800"
                            >
                              <h4 className="text-sm font-bold text-gray-800 dark:text-gray-100 mb-2">
                                {t("recipientShipmentTitle", { n: idx + 1 })}
                              </h4>
                              <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                                {rec.salutation ? `${rec.salutation} ` : ""}
                                {rec.firstName} {rec.lastName}
                                {rec.institution ? ` · ${rec.institution}` : ""}
                                <br />
                                {rec.street}
                                {rec.addressExtra
                                  ? `, ${rec.addressExtra}`
                                  : ""}
                                , {rec.zip} {rec.city}, {rec.country}
                                {rec.phone ? ` · Tel.: ${rec.phone}` : ""}
                              </p>
                              <ul className="space-y-1">
                                {recItems.map((item) => (
                                  <li key={item.id} className="text-sm">
                                    <span className="font-medium">
                                      ila {item.edition.number}:
                                    </span>{" "}
                                    {item.edition.title}
                                    <span className={`ml-2 ${badge}`}>
                                      x{item.qty}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <ul className="space-y-2">
                        {selectedOrder.items.map((item) => (
                          <li
                            key={item.id}
                            className="p-3 border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800"
                          >
                            <span className="font-medium">
                              ila {item.edition.number}:
                            </span>{" "}
                            {item.edition.title}
                            <span className={`ml-2 ${badge}`}>x{item.qty}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                {/* Estado de procesamiento */}
                <div className="mt-8 border-t border-gray-200 dark:border-gray-700 pt-4 text-right max-md:sticky max-md:bottom-0 max-md:-mx-6 max-md:-mb-6 max-md:bg-white max-md:px-6 max-md:pb-[calc(16px+env(safe-area-inset-bottom))] max-md:dark:bg-gray-900">
                  {selectedOrder.isNew ? (
                    <button
                      onClick={() =>
                        ask({
                          title: td("orderTitle"),
                          message: td("orderText", {
                            name: `${selectedOrder.firstName} ${selectedOrder.lastName}`,
                          }),
                          confirmText: td("orderConfirm"),
                          action: () => markProcessed(selectedOrder.id),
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
                      {new Date(selectedOrder.updatedAt).toLocaleDateString(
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
                aria-label="Schließen"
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
                    "recipients",
                    "reply",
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
