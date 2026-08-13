# MrDocly-App

Unified admin + doctor SaaS app (Next.js 16, App Router).

- This project is on Next.js 16, which replaced `middleware.ts` with `src/proxy.ts` (exports a `proxy()` function instead of a default-exported `middleware()`). Don't assume Next 14/15 middleware conventions.
- Route protection is two-layer: `src/proxy.ts` does a cheap cookie-presence check + CSP nonce injection only (never the security boundary — see CVE-2025-29927). The real gate is the DB-backed `requireRole()`/`requireAdmin()`/`requireDoctor()`/`requireDoctorAccount()` guards in `src/lib/auth/guards.ts`, called in every protected layout and page.
- `User.role` is a plain string column (`"admin" | "doctor"`), not a Prisma enum — SQLite doesn't support Prisma enums. Use the `Role` type from `src/lib/auth/roles.ts` for type-checked comparisons instead of raw string literals.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
