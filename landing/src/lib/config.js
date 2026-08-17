/**
 * Build-time configuration.
 *
 * Vite inlines `import.meta.env.VITE_*` at build time, so these are constants
 * in the bundle — not runtime lookups. Fallbacks exist so a fresh clone with
 * no `.env.local` still renders a working page.
 */

/** Digits-only WhatsApp Business number, country code included. */
export const WHATSAPP_NUMBER = (import.meta.env.VITE_WHATSAPP_NUMBER ?? "919876543210").replace(
  /\D/g,
  "",
);

/** Where the MrDocly product itself is hosted (doctor login, listings). */
export const APP_URL = import.meta.env.VITE_APP_URL ?? "http://localhost:3000";

/** Empty in dev — the Vite proxy forwards /api to the Express server. */
export const API_URL = import.meta.env.VITE_API_URL ?? "";

/**
 * Builds a wa.me deep link with a prefilled first message, which is exactly
 * how the product's own "Book on WhatsApp" button works: the opening text is
 * what the bot uses to route the conversation.
 */
export function whatsappLink(message = "Hi MrDocly, I'd like to book an appointment.") {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
