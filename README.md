# MrDocly

One app, one server, one role-based login for both sides of the platform:

- **`/admin`** — doctor verification, user management, cross-doctor oversight, audit trail
- **`/dashboard`** — the doctor's queue, patients, consultations (SOAP notes + prescriptions), and profile

Same login page for both. What you can see after signing in is decided by
your account's `role` (`"admin"` or `"doctor"`), enforced server-side on
every request — not by which URL you happened to type.

This app is the merge of two previously separate codebases
(`MrDocly-Admin`, `MrDocly-DoctorPanel`) into a single Next.js app with a
single database, single auth stack, and single dev server. The old apps are
kept as `MrDocly-Admin.legacy` / `MrDocly-DoctorPanel.legacy` next to this
one — reference only, not run.

## Stack

- **Next.js 16** (App Router, React 19, TypeScript strict, Turbopack)
- **Prisma + SQLite** for local dev (schema is deliberately Postgres-swap-safe
  — see `prisma/schema.prisma`; changing the datasource `provider` is the
  only change required to move to Postgres in production)
- **Argon2id** password hashing, **DB-backed revocable sessions** (opaque
  bearer token, SHA-256 hashed at rest — not a stateless JWT, so "sign out
  everywhere" and forced logout on deactivation actually work immediately,
  not "next login")
- **Tailwind v4**, hand-built brand components + **Radix UI** primitives
  (Dialog, Toast, Select, Tabs) for accessible headless behavior
- **Zod + react-hook-form** for every form and Server Action input
- **Vitest** (unit) + **Playwright** (end-to-end, desktop + mobile viewport)

## Prerequisites

- Node.js **20.11+**
- Nothing else listening on **port 3000** (see Troubleshooting below if
  `npm run dev` says the port is taken — Next.js will silently fall back to
  3001, and if you don't notice, "the app isn't working" usually means
  "you're looking at the wrong port")

## Running it

```bash
cd MrDocly-App
npm install                # also runs `prisma generate` automatically
cp .env.example .env       # DATABASE_URL, APP_URL, NODE_ENV — no secrets to generate
npm run db:migrate         # creates prisma/dev.db and applies the schema
npm run db:seed            # seeds an admin, a verified doctor, two pending doctors
npm run dev                 # http://localhost:3000
```

Then open **http://localhost:3000** and sign in with one of the seeded
accounts below. The app validates every required env var at boot
(`src/env.ts`) and refuses to start if anything's missing or malformed — a
misconfigured deploy fails loudly at boot, not three requests into someone's
shift.

### Demo logins

| Role | Email | Password | Lands on |
| --- | --- | --- | --- |
| Admin | `admin@mrdocly.test` | `AdminPass123!` | `/admin` |
| Doctor (verified) | `doctor@mrdocly.test` | `DemoPass123!` | `/dashboard` |
| Doctor (pending, unverified) | `priya.nair@mrdocly.test` | `DemoPass123!` | `/pending-verification` |
| Doctor (pending, unverified) | `neha.verma@mrdocly.test` | `DemoPass123!` | `/pending-verification` |

The verified doctor comes with five seeded appointments across every status
(requested, confirmed, in-consultation, completed, cancelled), so the queue,
patient list, and consultation history all have real data on first run. The
admin account sees both pending doctors in the verification queue.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server (port 3000) |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint (flat config, `next/core-web-vitals` + `next/typescript`) |
| `npm test` / `npm run test:watch` | Vitest — password hashing, rate limiting, and every guard's redirect branch (`requireAdmin`, `requireDoctor`, `requireDoctorAccount`), for both roles |
| `npm run test:e2e` | Playwright — both login flows, cross-role blocking, sign-out, admin verify/reject flow — desktop + mobile |
| `npm run db:migrate` | Apply Prisma migrations |
| `npm run db:seed` | (Re-)seed demo accounts and data — idempotent, safe to re-run |
| `npm run db:studio` | Prisma Studio — a GUI over `dev.db` |

`npm run test:e2e` boots its own dev server if one isn't already running
(see `playwright.config.ts`) against whatever `dev.db` currently has —
run `npm run db:seed` first for a known starting state.

## Security model

- **Login is shared, not role-gated.** Any account with correct credentials
  signs in; what happens *after* is decided by role. This is the actual
  meaning of "role-based login" — a single trust boundary (one login, one
  rate limiter, one audit log), not "two logins glued together."
- **Two-layer route protection, and only one layer is trusted.**
  `src/proxy.ts` (Next 16's replacement for `middleware.ts`) only checks
  whether the session cookie is *present*, purely so an obviously-logged-out
  visitor gets redirected before a protected page starts rendering. It does
  **not** decide who's allowed to see what — Edge runtime can't load
  Prisma's native bindings, so it structurally cannot do a real check
  anyway. The actual authorization gate is `requireAdmin()` / `requireDoctor()`
  / `requireDoctorAccount()` (`src/lib/auth/guards.ts`), called at the top
  of every protected layout, page, and Server Action, regardless of what the
  proxy did or didn't catch. This split is deliberate — see
  **CVE-2025-29927**, a real, patched Next.js bug where middleware-only
  authorization was bypassable outright.
- **Sessions are opaque, DB-backed, revocable.** 256-bit random token in the
  cookie; only its SHA-256 hash is stored. A DB leak alone doesn't hand out
  replayable sessions. Deactivating a user or forcing logout kills every
  live session for them immediately (`revokeAllSessionsForUser`), which a
  stateless JWT can't do without rotating the signing secret for everyone.
  TTL is role-driven: 8 hours for admin sessions, 7 days for doctor
  sessions.
- **Argon2id**, OWASP-minimum parameters, same params used everywhere a
  password is hashed (both roles share one `User.passwordHash` column).
- **Constant-time login regardless of whether the email exists** —
  `getDummyHash()` (`src/lib/auth/password.ts`) hashes a fixed dummy value
  on the "no such user" path at the same cost as a real verify, so response
  timing can't be used to enumerate registered emails.
- **DB-backed rate limiting**, not in-memory or Redis — correct the moment
  this runs as more than one instance. Limited by IP *and* by email, so
  credential stuffing that rotates IPs still gets caught by the per-email
  limit.
- **No self-service admin signup.** `registerAction` is doctor-only and
  hardcodes `role: "doctor"` server-side; admin accounts are provisioned
  directly against the database (`prisma/seed.ts` in dev; a real deploy
  process, not a public form, in production).
- **CSP is nonce-based**, generated per-request in `src/proxy.ts` and
  threaded through as `x-nonce` — not `unsafe-inline`. Plus the standard
  hardening set (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
  HSTS, `Cross-Origin-Opener-Policy`/`Cross-Origin-Resource-Policy: same-origin`,
  restrictive `Permissions-Policy`) applied globally in `next.config.ts`.
- **Full audit trail.** Every login, verify/reject decision, and user
  activation change is written to `AuditLog` with actor, action, resource,
  and IP — visible at `/admin/audit-log`.
- **`role` is a plain string column, not a Prisma enum**, because SQLite
  doesn't support Prisma enums — intentional, see the schema comments. Use
  the `Role` type from `src/lib/auth/roles.ts` for type-checked comparisons
  instead of raw string literals in new code.

**Before a real deployment:** swap `DATABASE_URL` to Postgres (one-line
change, schema is already written for it), set `NODE_ENV=production`, put
this behind HTTPS (HSTS above assumes it), and replace the seeded demo
passwords — `npm run db:seed` is a dev convenience, not something to run
against a production database.

## Troubleshooting

- **"It's not working" / blank page / connection refused** — check what's
  actually listening on 3000: `netstat -ano | findstr :3000` (Windows) or
  `lsof -i :3000` (macOS/Linux). If another process holds it, Next.js falls
  back to 3001 *silently* — check your terminal output for
  `⚠ Port 3000 is in use... using available port 3001 instead` and open
  that URL instead, or free port 3000 first.
- **Login fails immediately with a generic error for a seeded account** —
  re-run `npm run db:seed`; it's idempotent and resets the pending doctors
  back to a known state.
- **`prisma` errors about a missing/out-of-sync client** — run
  `npm run db:generate` (bundled into `postinstall`, but safe to re-run).
- **Env validation error at boot** — `src/env.ts` lists exactly what's
  required (`DATABASE_URL`, `APP_URL`, `NODE_ENV`); copy `.env.example` to
  `.env` if you haven't.

## Testing

- `src/**/*.test.ts` — Vitest unit tests for the security-sensitive core:
  password hashing, rate-limit thresholds (per-IP and per-email
  independently), and every guard's role/verification-status branch —
  `requireAdmin`, `requireDoctor`, `requireDoctorAccount` — happy path and
  every rejection path.
- `e2e/*.spec.ts` — Playwright against a real running instance with a real
  SQLite database: unauthenticated redirects, wrong-password rejection,
  both roles signing in and landing in the right place, cross-role routes
  correctly blocked, admin verify/reject flow, session survival across a
  hard reload, and sign-out actually clearing the session — desktop and
  mobile.
