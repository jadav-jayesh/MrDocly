import type { MetadataRoute } from "next";

/**
 * Web app manifest — what a browser reads when a doctor taps "Add to home
 * screen".
 *
 * `start_url: "/"` rather than a dashboard path on purpose: `/` already
 * routes by session (admin → /admin, verified doctor → /dashboard, everyone
 * else → /login), so the installed app lands each role in the right place
 * without the manifest having to guess, and a signed-out launch goes to the
 * login screen instead of a redirect chain.
 *
 * Two icon sets, not one. `any` icons are drawn as-is; `maskable` ones get
 * cropped to whatever shape the platform prefers (Android circles them), so
 * they're the same mark redrawn smaller on a full-bleed field — shipping only
 * `any` icons is why installed PWAs so often show a logo with its edges
 * sliced off.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MrDocly — Doctor Panel",
    short_name: "MrDocly",
    description:
      "Run your clinic day: WhatsApp bookings, the live token queue, consultations, and payouts.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7fbfd",
    theme_color: "#0f766e",
    categories: ["medical", "productivity", "business"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the installed icon. Both land on real routes; the queue is
    // what a doctor opens mid-clinic, which is the whole point of installing.
    shortcuts: [
      { name: "Current queue", short_name: "Queue", url: "/dashboard/queue" },
      { name: "Today's patients", short_name: "Patients", url: "/dashboard/patients" },
    ],
  };
}
