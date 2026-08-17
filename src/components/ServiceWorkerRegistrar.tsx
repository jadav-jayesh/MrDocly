"use client";

import { useEffect } from "react";

/**
 * Registers the service worker (public/sw.js) once, after hydration.
 *
 * A `useEffect` rather than an inline `<script>` because the app's CSP allows
 * scripts only with a per-request nonce (src/proxy.ts) — an inline
 * registration snippet would be blocked, silently, on exactly the deployed
 * builds where it matters.
 *
 * Production only. In dev, a worker that survives across restarts serves the
 * previous build's assets from cache and makes edits appear not to apply,
 * which costs more time than the offline fallback saves while developing.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        // Never throw: the app works fine without a worker, and an unhandled
        // rejection here would surface as a page error over a nicety.
        console.error("Service worker registration failed:", err);
      });
    };

    // After load, so registration never competes with the first paint for
    // bandwidth on a clinic's mobile connection.
    if (document.readyState === "complete") register();
    else {
      window.addEventListener("load", register);
      return () => window.removeEventListener("load", register);
    }
  }, []);

  return null;
}
