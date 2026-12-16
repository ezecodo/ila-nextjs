// Protección contra bots en formularios públicos, sin captcha ni terceros
// (sin cookies, nada que sumar en Datenschutz, invisible para quien compra).
//
// El formulario manda dos campos extra:
// - BOT_TRAP_FIELD: campo oculto que una persona no ve ni completa; un bot
//   rellena todo lo que encuentra.
// - BOT_STARTED_FIELD: cuándo se abrió el formulario (ms). Nadie completa un
//   pedido en menos de MIN_FILL_MS; un bot lo manda al instante.
//
// Si parece un bot, la ruta responde como si todo hubiera salido bien pero no
// guarda ni manda mails: el bot no aprende que lo frenaron.
// Sin BOT_STARTED_FIELD (página abierta desde antes de un deploy, o un cliente
// viejo) el pedido pasa: perder un Abo real es peor que dejar pasar un bot.

export const BOT_TRAP_FIELD = "website";
export const BOT_STARTED_FIELD = "formStartedAt";
const MIN_FILL_MS = 3000;

// Devuelve el motivo ("trap" | "too-fast") o null si parece una persona
export function botReason(data) {
  const trap = data?.[BOT_TRAP_FIELD];
  if (typeof trap === "string" && trap.trim() !== "") return "trap";

  const started = Number(data?.[BOT_STARTED_FIELD]);
  if (Number.isFinite(started) && started > 0) {
    const elapsed = Date.now() - started;
    // negativo = reloj del teléfono adelantado: no se castiga
    if (elapsed >= 0 && elapsed < MIN_FILL_MS) return "too-fast";
  }
  return null;
}
