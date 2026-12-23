"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import ConfirmDialog from "./ConfirmDialog";

// const { ask, tell, dialog } = useDialog();   …y {dialog} al final del JSX
//   tell({ title, message, tone })             → en lugar de alert()
//   ask({ title, message, confirmText, action }) → en lugar de confirm()
// `action` corre con el aviso abierto (sin doble clic posible) y puede devolver
// otro mensaje ({ title, message, tone }) para mostrar el resultado ahí mismo.
export default function useDialog() {
  const t = useTranslations("adminDialog");
  const [current, setCurrent] = useState(null);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    let result = null;
    try {
      result = await current.action();
    } catch (err) {
      console.error("❌ Error en la acción del aviso:", err);
      result = { title: t("error"), tone: "danger" };
    }
    setLoading(false);
    setCurrent(result || null);
  }

  const dialog = (
    <ConfirmDialog
      open={!!current}
      title={current?.title}
      message={current?.message}
      tone={current?.tone}
      confirmText={current?.confirmText || t("ok")}
      cancelText={t("cancel")}
      loading={loading}
      onConfirm={current?.action ? run : undefined}
      onCancel={() => setCurrent(null)}
    />
  );

  return { ask: setCurrent, tell: setCurrent, dialog };
}
