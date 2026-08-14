/**
 * Side-effect module: loads .env files before anything else reads
 * `process.env`. Imported first by `src/index.js`, ahead of `env.js`.
 *
 * Two locations are tried, nearest-wins: `server/.env` for server-only
 * secrets, then the repo root `.env` for values shared with the client
 * workspace. `dotenv` never overwrites an already-set variable, so a real
 * environment variable (Docker, Render, Fly, systemd) always beats a file.
 */
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const here = dirname(fileURLToPath(import.meta.url));
const serverRoot = resolve(here, "../..");
const repoRoot = resolve(serverRoot, "..");

for (const file of [resolve(serverRoot, ".env"), resolve(repoRoot, ".env")]) {
  if (existsSync(file)) dotenv.config({ path: file });
}
