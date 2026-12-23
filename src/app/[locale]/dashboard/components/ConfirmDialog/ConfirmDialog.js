"use client";

import { useEffect, useId, useRef } from "react";
import { FaCheck, FaExclamation, FaQuestion } from "react-icons/fa";

const ICONS = { success: FaCheck, danger: FaExclamation };

// Aviso propio del panel, en lugar de confirm()/alert() del navegador.
// Sin `onConfirm` es un mensaje con un solo botón. Para usarlo como confirm():
// ver useDialog.jsx, en esta misma carpeta.
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmText = "Confirmar",
  cancelText = "Cancelar",
  tone = "default", // "default" | "danger" | "success"
  loading = false,
  onConfirm,
  onCancel,
}) {
  const id = useId();
  const mainRef = useRef(null);
  const cancelRef = useRef(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  const loadingRef = useRef(loading);
  loadingRef.current = loading;

  // Foco en el botón principal; Esc cierra; Tab no sale del aviso
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement;
    mainRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (!loadingRef.current) onCancelRef.current?.();
      }
      if (e.key === "Tab") {
        e.preventDefault();
        const next =
          document.activeElement === mainRef.current
            ? cancelRef.current
            : mainRef.current;
        (next || mainRef.current)?.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      before?.focus?.();
    };
  }, [open]);

  // Al pasar de la pregunta al resultado, el botón principal es otro
  useEffect(() => {
    if (open && !loading) mainRef.current?.focus();
  }, [open, loading, title]);

  if (!open) return null;

  const Icon = ICONS[tone] || FaQuestion;
  const isMessage = !onConfirm;

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/60 p-4 motion-safe:animate-fadeIn"
      onClick={loading ? undefined : onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={title ? `${id}-title` : undefined}
        aria-describedby={message ? `${id}-text` : undefined}
        className="w-full max-w-md border-t-4 border-[#BD0E0D] bg-white p-6 text-left shadow-2xl dark:bg-gray-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-4">
          <span
            aria-hidden
            className="flex h-10 w-10 flex-none items-center justify-center bg-[#BD0E0D] text-white"
          >
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            {title && (
              <h3
                id={`${id}-title`}
                className="font-oswald text-xl font-semibold leading-snug text-gray-900 dark:text-gray-100"
              >
                {title}
              </h3>
            )}
            {message && (
              <p
                id={`${id}-text`}
                className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-gray-600 dark:text-gray-300"
              >
                {message}
              </p>
            )}
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {!isMessage && (
            <button
              ref={cancelRef}
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="min-h-[44px] border border-gray-300 px-5 text-sm font-semibold text-gray-800 transition-colors hover:border-gray-500 disabled:opacity-50 dark:border-gray-600 dark:text-gray-100"
            >
              {cancelText}
            </button>
          )}
          <button
            ref={mainRef}
            type="button"
            onClick={isMessage ? onCancel : onConfirm}
            disabled={loading}
            className="min-h-[44px] bg-[#BD0E0D] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#a50c0b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BD0E0D] disabled:opacity-60"
          >
            {loading ? "…" : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
