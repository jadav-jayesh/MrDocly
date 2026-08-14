import { readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * Reads one key out of the repo-root .env.
 *
 * Deliberately hand-rolled instead of Vite's `loadEnv`. `loadEnv` parses the
 * whole file, and when it sees a `NODE_ENV` entry it stores it as
 * `VITE_USER_NODE_ENV` — which Vite then compiles into the client bundle as
 * `process.env.NODE_ENV`. The root .env sets `NODE_ENV=development` for the
 * Express server, so a production build silently shipped React's development
 * build: 390kB instead of 107kB, with all the dev-only warning machinery.
 */
function readRootEnv(key, fallback) {
  try {
    const file = readFileSync(fileURLToPath(new URL("../.env", import.meta.url)), "utf8");
    const match = file.match(new RegExp(`^\\s*${key}\\s*=\\s*(.*)$`, "m"));
    const value = match?.[1]?.trim().replace(/^["']|["']$/g, "");
    return value || fallback;
  } catch {
    return fallback; // no root .env yet — defaults are fine
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    // Bind every interface, not just localhost — `npm run dev` is otherwise
    // unreachable from another device on the same network (a phone, to
    // check the mobile layout on real hardware instead of a resized
    // browser). Vite prints the LAN URL to use once this is on.
    host: true,
    proxy: {
      // Same-origin API in dev too, so no CORS branch exists only in prod.
      "/api": { target: `http://localhost:${readRootEnv("PORT", "5050")}`, changeOrigin: true },
    },
  },
  build: {
    target: "es2022",
    sourcemap: false,
    rollupOptions: {
      output: {
        /**
         * Split the dependencies that never change with page copy, so a
         * content edit only invalidates the app chunk.
         *
         * A function, not `{ react: ["react", "react-dom"] }` — the object
         * form only matches the bare entry points, which left react-dom's
         * internals (the bulk of it) in the app chunk.
         */
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return "react";
          if (id.includes("lucide-react")) return "icons";
          return undefined;
        },
      },
    },
  },
});
