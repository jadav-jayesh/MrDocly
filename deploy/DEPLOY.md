# MrDocly staging deploy (app + landing)

Single droplet, one domain (mrdocly.com), Cloudflare in front (SSL).

- **App** (this Next.js repo): built + run via PM2 on :3000, SQLite at prisma/dev.db.
- **Landing** (`/landing`, React/Vite, static): built to `dist/`, served by Nginx at `/`.

## Routing (see deploy/nginx-mrdocly.conf)
- `/`                -> landing static (/var/www/landing)
- `/login /register /dashboard /admin /_next /api/* ...` -> Next app (:3000)
- `/api/doctors`     -> rewritten to app's `/api/public/doctors` (live doctor list)
- `/api/leads`, `/api/specialty/match` -> static stubs (no DB, chosen for staging)

## Build & deploy landing
    cd landing && cp .env.production.example .env.production.local
    npm install && npm run build
    rsync -a dist/ root@HOST:/var/www/landing/

## Build & deploy app: see repo root (npm run build; pm2 restart mrdocly)

## Timezone (IMPORTANT)
The app is India-only and does slot math in the process-local timezone. The
server MUST run in IST or past/future slot filtering and labels are wrong:
    timedatectl set-timezone Asia/Kolkata   # then restart the app (pm2 restart mrdocly)
(Server TZ is set; persists across reboots.)

## Demo doctor photos
Seeded doctors' Doctor.photoUrl points at /uploads/doctors/avatar-N.webp
(gender-matched). Real doctor uploads replace these dynamically. The WhatsApp
Flow embeds each photo as a base64 thumbnail (see flow-data-endpoint).
