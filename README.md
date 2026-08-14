# MediConect — Landing Page (MERN)

Marketing site for **MediConect**, the WhatsApp-first clinic booking product in
[`../mediconect-main`](../mediconect-main). Built as a MERN app: **M**ongoDB ·
**E**xpress · **R**eact · **N**ode.

The page has one job — make a clinic owner understand, in about five seconds,
that their WhatsApp number can become their booking desk — and one conversion
path: request a walkthrough, or open WhatsApp.

---

## What's here

```
landing/
├─ client/                 React 19 + Vite + Tailwind v4 (the page)
│  ├─ public/brand/        og-image.png (the brand itself is text, not artwork)
│  └─ src/
│     ├─ components/
│     │  ├─ layout/        Header, Footer, Logo
│     │  ├─ sections/      One file per page section
│     │  ├─ ui/            Reveal, SectionHeading, Icon
│     │  └─ visuals/       WhatsAppDemo (hero), QueueBoard (doctor console)
│     ├─ data/             All copy + the scripted demo conversation
│     ├─ hooks/            use-reveal, use-auto-step
│     ├─ lib/              config, api client, cn
│     └─ styles/           globals.css — the whole design system (light mode only)
└─ server/                 Express 5-style API on Express 4 + Mongoose
   └─ src/
      ├─ config/           env loading/validation, Mongo connection
      ├─ middleware/       error handler, 404
      ├─ models/           Lead
      ├─ routes/           /api/health, /api/leads, /api/specialty
      ├─ services/         lead-store, symptom-routing (+ tests)
      └─ utils/            validate-lead (+ tests), logger
```

---

## Running it

```bash
cp .env.example .env      # then edit — see below
npm install               # installs both workspaces
npm run dev               # API on :5050, page on :5173 (proxies /api)
```

Open <http://localhost:5173>.

For a production-shaped run — one origin, the API serving the built page:

```bash
npm run build             # client → client/dist
npm start                 # everything on http://localhost:5050
```

### Environment

Everything is optional; the page runs with defaults. The ones that matter:

| Variable | Where | Why |
|---|---|---|
| `MONGODB_URI` | server | Where leads are stored. Local or Atlas. |
| `PORT` | server | API port (default 5050). The Vite dev proxy reads it. |
| `CORS_ORIGIN` | server | Comma-separated origins allowed to call the API. |
| `ALLOW_MEMORY_FALLBACK` | server | Dev-only: keep accepting leads when Mongo is down. Forced off in production. |
| `VITE_WHATSAPP_NUMBER` | client | The number every "Book on WhatsApp" button opens. Digits only, with country code. |
| `VITE_APP_URL` | client | Where the product is deployed — used by "Doctor login" / "List your practice". |

Client variables must live in `client/.env.local` (Vite only reads `VITE_`-prefixed
values from its own root).

> **Note on `NODE_ENV`:** the root `.env` sets it for the Express server. The Vite
> config deliberately does **not** use `loadEnv` to read that file — `loadEnv`
> would carry `NODE_ENV=development` into the client bundle and ship React's
> development build (390 kB instead of 194 kB). See the comment in
> `client/vite.config.js`.

---

## The API

Three endpoints. All responses are `{ ok, ... }`.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Liveness, plus which lead store is actually in use. |
| `POST` | `/api/leads` | Demo request. Validated, rate-limited, de-duplicated. |
| `POST` | `/api/specialty/match` | Symptom → specialty, using the product's own rules. |

```bash
curl -X POST localhost:5050/api/specialty/match \
  -H 'Content-Type: application/json' \
  -d '{"symptoms":"chest pain since morning"}'
# {"ok":true,"specialty":"Cardiology","matchedOn":"chest pain",...}
```

`POST /api/leads` returns `201` for a new lead and `200` for a duplicate inside a
ten-minute window — a double-click is a success from the visitor's side, not an
error. Validation failures return `422` with a `fields` map the form renders
inline.

### Tests

```bash
npm test --workspace server     # 14 tests: validation + symptom routing
```

---

## Design and content decisions

**Nothing on this page is invented.** Every claim traces to the product's code:
the WhatsApp Flow screens, the Prisma migrations, the doctor dashboard routes,
the bot's own FAQ strings. There are no fabricated metrics, testimonials or
customer logos — where a stats bar would normally go, there are four features
that actually exist.

- **The hero demo is the explanation.** This product is a conversation, so the
  hero plays the real flow (language → city → doctor → menu → intake → slot →
  confirm → payment → token → reminder) rather than showing a dashboard
  screenshot. That order — city and doctor landing before the menu — comes
  from a captured run entered through a doctor's own profile link, one of the
  product's documented entry points. The fee is sample data; the screens,
  their order and the fields they ask for are the product's own, and the page
  says so directly under it.
- **The symptom matcher is live.** `server/src/services/symptom-routing.js` is a
  faithful port of `MediConnectAI/src/lib/symptom-routing.ts`, so what a visitor
  types gets the answer the real WhatsApp Flow would give — including the honest
  "no confident match → show every doctor" case.
- **Trilingual proof, not a trilingual claim.** The status labels and menu items
  in the Languages section are copied out of the product's translation tables.
- **Brand continuity.** Colours, type and logo come from
  `MediConnectAI/src/app/globals.css` and `public/brand` — brand blue `#245CFF`,
  brand green `#3FC97A`, ink `#131A36`, Plus Jakarta Sans + Newsreader. The
  landing page and the app read as one product.

### Accessibility

- Skip link; every section is a landmark with a real heading order.
- The hero demo and the features switcher are proper ARIA tablists with roving
  tabindex and arrow-key navigation — the hero one advances by itself, so a
  keyboard user needs a way to stop it and read.
- Auto-advance stops on hover, focus and manual selection, and is disabled
  entirely under `prefers-reduced-motion` (parked on the final, complete state).
- Hindi and Gujarati cells carry `lang` attributes so a screen reader doesn't
  pronounce them with an English voice.
- Form: labelled fields, `aria-invalid` + `aria-describedby` on errors, focus
  moved to the first invalid field on submit and to the confirmation on success.
- Light mode only, by design — no dark palette, no toggle, no
  `prefers-color-scheme` branch to keep in sync.

### Security

- `helmet` with an explicit CSP (`script-src 'self'`, no `unsafe-inline`
  scripts), `frameAncestors: 'none'`.
- CORS guards `/api` only. Applied globally it also intercepts the browser's own
  requests for the built CSS and JS, which turns every asset into a 500.
- Rate limiting per IP on both POST endpoints; `trust proxy` set to exactly one
  hop so a client can't spoof `X-Forwarded-For` to dodge it.
- 32 kB JSON body cap, a honeypot field on the form, and 5xx messages replaced
  with a generic string in production.
- No patient data is collected anywhere on this page.

---

## What was verified

Run in a real browser (Chromium, 1440×900 and 390×844):

- The page renders with no console errors; the built bundle is React's
  **production** build (60 kB gzip, confirmed by the absence of dev-only warning
  strings in the chunk).
- The full lead path end to end: form → `POST /api/leads` → store → success
  state, with the server log confirming capture; duplicate submission returns
  `200` and does not create a second record.
- The live symptom matcher against the running API.
- Mobile navigation drawer, and the hero demo's auto-advance, pause and replay.
- `npm test --workspace server` — 14 passing.

**Not verified:** MongoDB persistence. No `mongod` was available in this
environment, so every run exercised the in-memory fallback (the health endpoint
reports `"leadStore":"memory"` when that happens). Point `MONGODB_URI` at a real
instance and `GET /api/health` should report `"database":"connected"` and
`"leadStore":"mongodb"`.

---

## Deploying

The Express server serves `client/dist` when it exists, so one process is enough:
`npm run build && npm start`. Behind a proxy, keep `trust proxy` at 1 and set
`CORS_ORIGIN` to the public origin. Set `NODE_ENV=production` — that disables the
in-memory lead fallback, so a Mongo outage fails loudly instead of quietly
dropping leads.
