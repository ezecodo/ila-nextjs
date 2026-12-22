"use client";

import React, { useState, useEffect } from "react";
import {
  FaEnvelope,
  FaUpload,
  FaTrash,
  FaCheck,
  FaClock,
  FaPaperPlane,
  FaFileUpload,
  FaSearch,
  FaTimes,
  FaUserCheck,
  FaUsers,
  FaInbox,
  FaBell,
  FaPencilAlt,
  FaQuestionCircle,
} from "react-icons/fa";
// IMPORTA TU SISTEMA DE TRADUCCIÓN AQUÍ.
// Ejemplo para next-intl:
import { useTranslations, useLocale } from "next-intl";

// Definición de colores personalizados
const BRAND_RED = "#BD0E0D";
const BRAND_RED_HOVER = "#A30C0B";
const BRAND_GREEN = "#89B881";
const BRAND_GREEN_HOVER = "#76A36F";

export default function PdfAboAdmin() {
  // Hook de traducción apuntando al namespace 'pdf_abo'
  const t = useTranslations("pdf_abo");
  // Hook para obtener el idioma actual ('es' o 'de') para las fechas
  const locale = useLocale();

  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [csvFile, setCsvFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [filter, setFilter] = useState("all");
  const [toasts, setToasts] = useState([]);
  const [editingDate, setEditingDate] = useState(null); // { id, value }
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [isSendingReminders, setIsSendingReminders] = useState(false);
  const [emailModalInvitation, setEmailModalInvitation] = useState(null); // invitación siendo editada
  const [emailInputValue, setEmailInputValue] = useState("");
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  const showToast = (key, type = "success", values = {}) => {
    const id = Date.now();
    // Usamos la función de traducción para los mensajes dinámicos
    const message = t(key, values);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 4000);
  };

  useEffect(() => {
    fetchInvitations();
  }, []);

  const fetchInvitations = async () => {
    try {
      const res = await fetch("/api/admin/pdf-abo-invitations");
      const data = await res.json();
      setInvitations(data);
    } catch (error) {
      console.error("Error al cargar invitaciones:", error);
      showToast("toasts.load_error", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleAddEmail = async (e) => {
    e.preventDefault();
    if (!newEmail.trim()) return;

    try {
      const res = await fetch("/api/admin/pdf-abo-invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: newEmail.trim().toLowerCase(), name: newName.trim() || null }),
      });

      if (res.ok) {
        setNewEmail("");
        setNewName("");
        fetchInvitations();
        setShowAddModal(false);
        showToast("toasts.added");
      } else {
        showToast("toasts.add_error", "error");
      }
    } catch (error) {
      console.error("Error:", error);
      showToast("toasts.connection_error", "error");
    }
  };

  const handleCsvUpload = async () => {
    if (!csvFile) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", csvFile);

    try {
      const res = await fetch("/api/admin/pdf-abo-invitations/upload-csv", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const result = await res.json();
        showToast("toasts.csv_success", "success", {
          added: result.added,
          duplicates: result.duplicates,
        });
        setCsvFile(null);
        fetchInvitations();
      } else {
        showToast("toasts.csv_error", "error");
      }
    } catch (error) {
      console.error("Error:", error);
      showToast("toasts.csv_error", "error");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm(t("toasts.confirm_delete"))) return;
    try {
      const res = await fetch(`/api/admin/pdf-abo-invitations/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchInvitations();
        showToast("toasts.deleted");
      } else {
        showToast("toasts.delete_error", "error");
      }
    } catch (error) {
      console.error("Error:", error);
      showToast("toasts.connection_error", "error");
    }
  };

  const handleSaveDate = async (id, newDate) => {
    try {
      const res = await fetch(`/api/admin/pdf-abo-invitations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startDate: newDate }),
      });
      if (res.ok) {
        setInvitations((prev) =>
          prev.map((inv) => inv.id === id ? { ...inv, startDate: newDate } : inv)
        );
        setEditingDate(null);
        showToast("toasts.date_saved");
      } else {
        showToast("toasts.save_error", "error");
      }
    } catch {
      showToast("toasts.connection_error", "error");
    }
  };

  const openEmailModal = (inv) => {
    setEmailModalInvitation(inv);
    setEmailInputValue(inv.email);
  };

  const handleSaveEmail = async (e) => {
    e.preventDefault();
    if (!emailModalInvitation) return;
    const trimmed = emailInputValue.trim().toLowerCase();
    if (!trimmed) return;

    setIsSavingEmail(true);
    try {
      const res = await fetch(
        `/api/admin/pdf-abo-invitations/${emailModalInvitation.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: trimmed }),
        },
      );

      if (res.ok) {
        const updated = await res.json();
        const wasRedeemed = emailModalInvitation.isRedeemed;
        setInvitations((prev) =>
          prev.map((inv) =>
            inv.id === updated.id ? { ...inv, email: updated.email } : inv,
          ),
        );
        setEmailModalInvitation(null);
        showToast("toasts.email_saved");

        // Si todavía no se había registrado, no la reenviamos solos: le
        // preguntamos al admin si quiere mandar la invitación a la
        // dirección nueva (reusa el mismo endpoint del botón ✈️ Reenviar).
        if (
          !wasRedeemed &&
          confirm(t("toasts.confirm_send_invitation", { email: updated.email }))
        ) {
          handleResend(updated.id, updated.email);
        }
      } else if (res.status === 409) {
        showToast("toasts.email_duplicate", "error");
      } else {
        showToast("toasts.email_error", "error");
      }
    } catch (error) {
      console.error("Error:", error);
      showToast("toasts.connection_error", "error");
    } finally {
      setIsSavingEmail(false);
    }
  };

  const handleResend = async (id, email) => {
    try {
      const res = await fetch(`/api/admin/pdf-abo-invitations/${id}/resend`, {
        method: "POST",
      });
      if (res.ok) {
        showToast("toasts.resend_success", "success", { email });
      } else {
        showToast("toasts.resend_error", "error");
      }
    } catch (error) {
      console.error("Error:", error);
      showToast("toasts.connection_error", "error");
    }
  };

  const handleRemindAll = async () => {
    setIsSendingReminders(true);
    try {
      const res = await fetch("/api/admin/pdf-abo-invitations/remind-all", {
        method: "POST",
      });
      const result = await res.json();
      if (res.ok) {
        if (result.total === 0) {
          showToast("toasts.remind_all_empty", "error");
        } else if (result.failed.length > 0) {
          showToast("toasts.remind_all_partial", "error", {
            sent: result.sent,
            total: result.total,
            failed: result.failed.join(", "),
          });
        } else {
          showToast("toasts.remind_all_success", "success", {
            sent: result.sent,
            total: result.total,
          });
        }
        fetchInvitations();
      } else {
        showToast("toasts.remind_all_error", "error");
      }
    } catch (error) {
      console.error("Error:", error);
      showToast("toasts.connection_error", "error");
    } finally {
      setIsSendingReminders(false);
      setShowReminderModal(false);
    }
  };

  const filteredInvitations = invitations.filter((inv) => {
    const matchesSearch = inv.email
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    const matchesFilter =
      filter === "all" ||
      (filter === "pending" && !inv.isRedeemed) ||
      (filter === "redeemed" && inv.isRedeemed);
    return matchesSearch && matchesFilter;
  });

  const stats = {
    total: invitations.length,
    pending: invitations.filter((i) => !i.isRedeemed).length,
    redeemed: invitations.filter((i) => i.isRedeemed).length,
  };

  // Configuración de fechas dinámica según el idioma
  const dateOptions = { day: "2-digit", month: "2-digit", year: "numeric" };

  const formatDate = (date) =>
    new Date(date).toLocaleDateString(
      locale === "es" ? "es-ES" : "de-DE",
      dateOptions,
    );

  // La misma fecha editable en la tabla y en la tarjeta del móvil
  const startDateField = (inv) =>
    editingDate?.id === inv.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="date"
                              value={editingDate.value}
                              onChange={(e) => setEditingDate({ id: inv.id, value: e.target.value })}
                              className="border border-gray-300 rounded-lg px-2 py-1 text-sm focus:outline-none focus:border-[#BD0E0D]"
                              autoFocus
                            />
                            <button
                              onClick={() => handleSaveDate(inv.id, editingDate.value)}
                              className="text-green-600 hover:text-green-800 font-bold"
                              title="Guardar"
                            >✓</button>
                            <button
                              onClick={() => setEditingDate(null)}
                              className="text-gray-400 hover:text-gray-600"
                              title="Cancelar"
                            >✗</button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setEditingDate({
                              id: inv.id,
                              value: new Date(inv.startDate).toISOString().split("T")[0],
                            })}
                            className="text-gray-500 hover:text-[#BD0E0D] transition-colors cursor-pointer underline decoration-dotted"
                            title="Editar fecha de inicio"
                          >
                            {new Date(inv.startDate).toLocaleDateString(
                              locale === "es" ? "es-ES" : "de-DE",
                              dateOptions,
                            )}
                          </button>
                        );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[500px] gap-4 bg-gray-50">
        <div
          className="animate-spin rounded-full h-14 w-14 border-t-4 border-b-4"
          style={{ borderColor: BRAND_RED, borderTopColor: "transparent" }}
        ></div>
        <p className="text-gray-500 font-medium animate-pulse">
          {t("loading")}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 px-3 py-4 md:p-8 text-gray-800 font-sans selection:bg-red-100">
      {/* Toasts */}
      <div className="fixed bottom-[calc(var(--ila-bottom-nav,0px)+16px)] inset-x-3 md:inset-x-auto md:bottom-6 md:right-6 z-[100] flex flex-col gap-3 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto transform transition-all duration-300 flex items-center gap-3 px-5 py-4 rounded-xl shadow-xl border-l-4 md:min-w-[320px] bg-white
              ${
                toast.type === "error"
                  ? "border-red-500 text-gray-800"
                  : "border-[#89B881] text-gray-800"
              }`}
          >
            <div
              className={`p-1.5 rounded-full ${toast.type === "error" ? "bg-red-100 text-red-600" : "bg-[#89B881]/20 text-[#89B881]"}`}
            >
              {toast.type === "error" ? <FaTimes /> : <FaCheck />}
            </div>
            <p className="text-sm font-medium text-gray-700">{toast.message}</p>
          </div>
        ))}
      </div>

      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-4 md:mb-10 md:pb-6 md:border-b border-gray-200 flex items-center md:items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 md:hidden">
              Digital-Abo
            </h1>
            <h1 className="hidden md:block text-4xl font-bold mb-2 text-gray-900 tracking-tight">
              {t("header.title")}{" "}
              <span style={{ color: BRAND_RED }}>
                {t("header.title").split(" ").pop()}
              </span>
            </h1>
            <p className="hidden md:block text-gray-500 text-lg">{t("header.subtitle")}</p>
          </div>
          <button
            onClick={() => setShowHelpModal(true)}
            className="shrink-0 p-3 text-gray-400 hover:text-[#BD0E0D] hover:bg-red-50 rounded-full border border-gray-200 hover:border-red-100 transition-colors"
            title={t("help_modal.trigger_tooltip")}
          >
            <FaQuestionCircle className="text-xl" />
          </button>
        </div>

        {/* Estadísticas - Versión Compacta */}
        <div className="grid grid-cols-3 gap-2 md:gap-4 mb-3 md:mb-6">
          {/* Total */}
          <div className="bg-white border border-gray-200 md:rounded-xl p-3 md:shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="max-md:hidden p-2 bg-gray-50 rounded-lg text-gray-500">
                <FaUsers className="text-lg" />
              </div>
              <div>
                <p className="text-[13px] md:text-sm font-medium text-gray-500 md:uppercase md:tracking-wider">
                  {t("stats.total")}
                </p>
                <p className="text-2xl font-bold text-gray-900">
                  {stats.total}
                </p>
              </div>
            </div>
          </div>

          {/* Pendientes */}
          <div className="bg-white border border-gray-200 md:rounded-xl p-3 md:shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="max-md:hidden p-2 bg-yellow-50 rounded-lg text-yellow-600">
                <FaClock className="text-lg" />
              </div>
              <div>
                <p className="text-[13px] md:text-sm font-medium text-yellow-700 md:text-yellow-600/80 md:uppercase md:tracking-wider">
                  {t("stats.pending")}
                </p>
                <p className="text-2xl font-bold text-gray-900">
                  {stats.pending}
                </p>
              </div>
            </div>
          </div>

          {/* Activados */}
          <div className="bg-white border border-gray-200 md:rounded-xl p-3 md:shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className="max-md:hidden p-2 rounded-lg text-[#89B881]"
                style={{ backgroundColor: "#89B88115" }}
              >
                <FaUserCheck className="text-lg" />
              </div>
              <div>
                <p
                  className="text-[13px] md:text-sm font-medium md:uppercase md:tracking-wider md:opacity-80 text-[#557a4c] md:text-[#89B881]"
                >
                  {t("stats.redeemed")}
                </p>
                <p className="text-2xl font-bold text-gray-900">
                  {stats.redeemed}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Filtros y Búsqueda */}
        <div className="bg-white border border-gray-200 max-md:border-0 max-md:bg-transparent md:rounded-2xl md:p-4 mb-3 md:mb-6 flex flex-col lg:flex-row gap-3 md:gap-4 items-center justify-between md:sticky top-4 z-30 md:shadow-sm">
          <div className="relative w-full lg:w-1/2">
            <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder={t("filters.search_placeholder")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-white border border-gray-300 rounded-xl text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#BD0E0D] focus:ring-1 focus:ring-[#BD0E0D] transition-all"
            />
          </div>

          <div className="flex bg-gray-100 p-1 rounded-xl w-full lg:w-auto overflow-x-auto">
            {["all", "pending", "redeemed"].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`flex-1 px-3 md:px-6 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 whitespace-nowrap ${
                  filter === f
                    ? "text-white shadow-sm"
                    : "text-gray-500 hover:text-gray-800 hover:bg-white"
                }`}
                style={{
                  backgroundColor: filter === f ? BRAND_RED : "transparent",
                }}
              >
                {t(`filters.${f}`)}
              </button>
            ))}
          </div>
        </div>

        {/* Botones de Acción */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-4 mb-4 md:mb-8">
          <button
            onClick={() => setShowReminderModal(true)}
            disabled={stats.pending === 0}
            className="group flex items-center justify-center gap-2 md:gap-3 px-3 py-3 md:px-6 md:py-4 max-md:text-[14px] max-md:leading-tight md:rounded-xl font-semibold text-white shadow-md transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-md"
            style={{ backgroundColor: BRAND_GREEN }}
            onMouseEnter={(e) => {
              if (stats.pending > 0) e.currentTarget.style.backgroundColor = BRAND_GREEN_HOVER;
            }}
            onMouseLeave={(e) => {
              if (stats.pending > 0) e.currentTarget.style.backgroundColor = BRAND_GREEN;
            }}
          >
            <FaBell className="group-hover:scale-110 transition-transform" />
            {t("actions.remind_all", { count: stats.pending })}
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="group flex items-center justify-center gap-2 md:gap-3 px-3 py-3 md:px-6 md:py-4 max-md:text-[14px] max-md:leading-tight md:rounded-xl font-semibold text-white shadow-md transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
            style={{ backgroundColor: BRAND_RED }}
            onMouseEnter={(e) =>
              (e.currentTarget.style.backgroundColor = BRAND_RED_HOVER)
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.backgroundColor = BRAND_RED)
            }
          >
            <FaEnvelope className="group-hover:scale-110 transition-transform" />
            {t("actions.add_email")}
          </button>

          <div className="hidden md:flex bg-white border border-gray-200 rounded-xl p-1.5 items-center overflow-hidden shadow-sm">
            <label className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gray-50 text-gray-600 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors text-sm font-medium overflow-hidden whitespace-nowrap">
              <FaFileUpload />
              {csvFile
                ? csvFile.name.substring(0, 25) +
                  (csvFile.name.length > 25 ? "..." : "")
                : t("actions.select_csv")}
              <input
                type="file"
                accept=".csv"
                onChange={(e) => setCsvFile(e.target.files[0])}
                className="hidden"
              />
            </label>
            {csvFile && (
              <button
                onClick={handleCsvUpload}
                disabled={isUploading}
                className="h-full px-6 py-3 rounded-lg text-white font-medium transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-sm"
                style={{ backgroundColor: BRAND_GREEN }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.backgroundColor = BRAND_GREEN_HOVER)
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.backgroundColor = BRAND_GREEN)
                }
              >
                {isUploading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                    {t("actions.uploading")}
                  </>
                ) : (
                  <>
                    <FaUpload /> {t("actions.upload_csv")}
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Móvil: tarjetas */}
        <ul className="space-y-2 md:hidden">
          {filteredInvitations.length === 0 && (
            <li className="py-10 text-center text-gray-600">
              {t("table.empty_title")}
            </li>
          )}
          {filteredInvitations.map((inv) => (
            <li key={inv.id} className="border border-gray-200 bg-white p-4">
              <div className="flex flex-col-reverse gap-1">
                <div className="min-w-0">
                  {inv.name && (
                    <p className="break-words text-[16px] font-bold leading-snug text-gray-900">
                      {inv.name}
                    </p>
                  )}
                  <p
                    className={`leading-snug [overflow-wrap:anywhere] ${
                      inv.name
                        ? "text-[14px] text-gray-700"
                        : "text-[16px] font-bold text-gray-900"
                    }`}
                  >
                    {inv.email}
                  </p>
                </div>
                <span
                  className={`flex shrink-0 items-center gap-1.5 text-[13px] font-semibold ${
                    inv.isRedeemed ? "text-[#557a4c]" : "text-yellow-700"
                  }`}
                >
                  {inv.isRedeemed ? (
                    <FaCheck aria-hidden size={11} />
                  ) : (
                    <FaClock aria-hidden size={11} />
                  )}
                  {t(
                    inv.isRedeemed
                      ? "table.status_active"
                      : "table.status_pending",
                  )}
                </span>
              </div>
              <dl className="mt-2 space-y-1 text-[13px] text-gray-600 [&>div]:flex [&>div]:min-h-[24px] [&>div]:items-center [&>div]:justify-between [&>div]:gap-3">
                <div>
                  <dt>{t("table.th_date_inv")}</dt>
                  <dd>{startDateField(inv)}</dd>
                </div>
                {inv.redeemedAt && (
                  <div>
                    <dt>{t("table.th_date_act")}</dt>
                    <dd>{formatDate(inv.redeemedAt)}</dd>
                  </div>
                )}
                {!inv.isRedeemed && inv.reminderSentAt && (
                  <div>
                    <dt>{t("table.th_reminder")}</dt>
                    <dd>{formatDate(inv.reminderSentAt)}</dd>
                  </div>
                )}
              </dl>
              <div className="mt-3 flex justify-end gap-2">
                {!inv.isRedeemed && (
                  <button
                    type="button"
                    onClick={() => {
                      // Con el dedo es fácil tocar de más, y esto manda un correo
                      if (
                        confirm(
                          t("toasts.confirm_send_invitation", {
                            email: inv.email,
                          }),
                        )
                      )
                        handleResend(inv.id, inv.email);
                    }}
                    className="flex min-h-11 flex-1 items-center justify-center gap-2 border border-gray-300 px-2 text-[14px] font-semibold leading-tight text-gray-800 active:bg-gray-100"
                  >
                    <FaPaperPlane aria-hidden size={13} className="shrink-0" />
                    {t("actions.resend")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEmailModal(inv)}
                  aria-label={t("actions.edit_email")}
                  className="flex h-11 w-11 items-center justify-center border border-gray-300 text-gray-700 active:bg-gray-100"
                >
                  <FaPencilAlt aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(inv.id)}
                  aria-label={t("actions.delete")}
                  className="flex h-11 w-11 items-center justify-center border border-gray-300 text-gray-700 active:bg-gray-100"
                >
                  <FaTrash aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>

        {/* Tabla */}
        <div className="hidden md:block bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500 font-semibold">
                  <th className="px-6 py-4">{t("table.th_name")}</th>
                  <th className="px-6 py-4">{t("table.th_email")}</th>
                  <th className="px-6 py-4">{t("table.th_status")}</th>
                  <th className="px-6 py-4">{t("table.th_date_inv")}</th>
                  <th className="px-6 py-4">{t("table.th_date_act")}</th>
                  <th className="px-6 py-4">{t("table.th_reminder")}</th>
                  <th className="px-6 py-4 text-right">
                    {t("table.th_actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredInvitations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-4 text-gray-400">
                        <div className="p-4 bg-gray-50 rounded-full">
                          <FaInbox className="text-3xl opacity-50" />
                        </div>
                        <p className="font-medium text-gray-500">
                          {t("table.empty_title")}
                        </p>
                        <p className="text-sm">{t("table.empty_desc")}</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredInvitations.map((inv) => (
                    <tr
                      key={inv.id}
                      className="group hover:bg-gray-50 transition-colors duration-200"
                    >
                      <td className="px-6 py-4">
                        <span className="text-gray-700">
                          {inv.name || <span className="text-gray-400 italic">—</span>}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-medium text-gray-900">
                          {inv.email}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {inv.isRedeemed ? (
                          <span
                            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide shadow-sm"
                            style={{
                              backgroundColor: `${BRAND_GREEN}15`,
                              color: BRAND_GREEN,
                            }}
                          >
                            <FaCheck className="text-[10px]" />
                            {t("table.status_active")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-yellow-50 text-yellow-700 border border-yellow-100">
                            <FaClock className="text-[10px]" />
                            {t("table.status_pending")}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {startDateField(inv)}
                      </td>
                      <td className="px-6 py-4 text-gray-500 text-sm">
                        {inv.redeemedAt
                          ? new Date(inv.redeemedAt).toLocaleDateString(
                              locale === "es" ? "es-ES" : "de-DE",
                              dateOptions,
                            )
                          : "-"}
                      </td>
                      <td className="px-6 py-4 text-gray-500 text-sm">
                        {inv.reminderSentAt
                          ? new Date(inv.reminderSentAt).toLocaleDateString(
                              locale === "es" ? "es-ES" : "de-DE",
                              dateOptions,
                            )
                          : "-"}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openEmailModal(inv)}
                            className="p-2.5 text-gray-400 hover:text-[#BD0E0D] hover:bg-red-50 rounded-lg transition-all duration-200"
                            title={t("actions.edit_email")}
                          >
                            <FaPencilAlt />
                          </button>
                          {!inv.isRedeemed && (
                            <button
                              onClick={() => handleResend(inv.id, inv.email)}
                              className="p-2.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all duration-200"
                              title={t("actions.resend")}
                            >
                              <FaPaperPlane />
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(inv.id)}
                            className="p-2.5 text-gray-400 hover:text-white rounded-lg transition-all duration-200 hover:bg-red-600"
                            title={t("actions.delete")}
                          >
                            <FaTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-opacity opacity-100 animate-in fade-in duration-200">
          <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-md shadow-2xl transform transition-all scale-100 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900">
                {t("modal.title")}
              </h2>
              <button
                onClick={() => { setShowAddModal(false); setNewName(""); setNewEmail(""); }}
                className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleAddEmail} className="p-6">
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t("modal.label_name")}
                </label>
                <div className="relative">
                  <svg className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" /></svg>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={t("modal.placeholder_name")}
                    className="w-full pl-11 pr-4 py-3 bg-white border border-gray-300 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#BD0E0D] focus:ring-1 focus:ring-[#BD0E0D] transition-all"
                    autoFocus
                  />
                </div>
              </div>
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t("modal.label")}
                </label>
                <div className="relative">
                  <FaEnvelope className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder={t("modal.placeholder")}
                    className="w-full pl-11 pr-4 py-3 bg-white border border-gray-300 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#BD0E0D] focus:ring-1 focus:ring-[#BD0E0D] transition-all"
                    required
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-medium transition-colors"
                >
                  {t("modal.cancel")}
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-3 text-white rounded-xl font-medium transition-all shadow-md hover:shadow-lg active:scale-95"
                  style={{ backgroundColor: BRAND_RED }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.backgroundColor = BRAND_RED_HOVER)
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.backgroundColor = BRAND_RED)
                  }
                >
                  {t("modal.submit")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de ayuda del módulo */}
      {showHelpModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-opacity opacity-100 animate-in fade-in duration-200">
          <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-lg shadow-2xl transform transition-all scale-100 animate-in zoom-in-95 duration-200 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 sticky top-0 bg-white rounded-t-2xl">
              <h2 className="text-xl font-bold text-gray-900">
                {t("help_modal.title")}
              </h2>
              <button
                onClick={() => setShowHelpModal(false)}
                className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <FaTimes />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {[
                "add",
                "search",
                "resend",
                "remind_all",
                "edit_email_active",
                "edit_email_pending",
                "date",
                "delete",
              ].map((key) => (
                <p key={key} className="text-sm text-gray-700 leading-relaxed">
                  {t(`help_modal.items.${key}`)}
                </p>
              ))}
            </div>

            <div className="p-6 pt-0 flex justify-end">
              <button
                onClick={() => setShowHelpModal(false)}
                className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-medium transition-colors text-sm"
              >
                {t("help_modal.close")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de edición de email */}
      {emailModalInvitation && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-opacity opacity-100 animate-in fade-in duration-200">
          <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-md shadow-2xl transform transition-all scale-100 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900">
                {t("edit_email_modal.title")}
              </h2>
              <button
                onClick={() => setEmailModalInvitation(null)}
                className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSaveEmail} className="p-6">
              {emailModalInvitation.isRedeemed ? (
                <div className="mb-4 p-3 bg-yellow-50 border border-yellow-100 rounded-xl text-sm text-yellow-800">
                  {t("edit_email_modal.warning_redeemed")}
                </div>
              ) : (
                <div className="mb-4 p-3 bg-blue-50 border border-blue-100 rounded-xl text-sm text-blue-800">
                  {t("edit_email_modal.info_pending")}
                </div>
              )}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t("edit_email_modal.label")}
                </label>
                <div className="relative">
                  <FaEnvelope className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    value={emailInputValue}
                    onChange={(e) => setEmailInputValue(e.target.value)}
                    placeholder={t("edit_email_modal.placeholder")}
                    className="w-full pl-11 pr-4 py-3 bg-white border border-gray-300 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#BD0E0D] focus:ring-1 focus:ring-[#BD0E0D] transition-all"
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setEmailModalInvitation(null)}
                  disabled={isSavingEmail}
                  className="flex-1 px-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-medium transition-colors disabled:opacity-50"
                >
                  {t("edit_email_modal.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSavingEmail}
                  className="flex-1 px-4 py-3 text-white rounded-xl font-medium transition-all shadow-md hover:shadow-lg active:scale-95 disabled:opacity-70 flex items-center justify-center gap-2"
                  style={{ backgroundColor: BRAND_RED }}
                  onMouseEnter={(e) => {
                    if (!isSavingEmail)
                      e.currentTarget.style.backgroundColor = BRAND_RED_HOVER;
                  }}
                  onMouseLeave={(e) => {
                    if (!isSavingEmail)
                      e.currentTarget.style.backgroundColor = BRAND_RED;
                  }}
                >
                  {isSavingEmail ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                  ) : (
                    t("edit_email_modal.submit")
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de confirmación de recordatorio masivo */}
      {showReminderModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-opacity opacity-100 animate-in fade-in duration-200">
          <div className="bg-white border border-gray-200 rounded-2xl w-full max-w-md shadow-2xl transform transition-all scale-100 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900">
                {t("remind_modal.title")}
              </h2>
              {!isSendingReminders && (
                <button
                  onClick={() => setShowReminderModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <FaTimes />
                </button>
              )}
            </div>

            <div className="p-6">
              <p className="text-gray-600 mb-6">
                {t("remind_modal.body", {
                  count: stats.pending,
                  seconds: Math.ceil((stats.pending * 0.55)),
                })}
              </p>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowReminderModal(false)}
                  disabled={isSendingReminders}
                  className="flex-1 px-4 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-medium transition-colors disabled:opacity-50"
                >
                  {t("remind_modal.cancel")}
                </button>
                <button
                  type="button"
                  onClick={handleRemindAll}
                  disabled={isSendingReminders}
                  className="flex-1 px-4 py-3 text-white rounded-xl font-medium transition-all shadow-md hover:shadow-lg active:scale-95 disabled:opacity-70 flex items-center justify-center gap-2"
                  style={{ backgroundColor: BRAND_GREEN }}
                >
                  {isSendingReminders ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                      {t("actions.reminding")}
                    </>
                  ) : (
                    t("remind_modal.confirm", { count: stats.pending })
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
