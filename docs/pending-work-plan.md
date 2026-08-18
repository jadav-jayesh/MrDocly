# MrDocly — What's built, what's pending

Audit date: 2026-08-18. Branch `feat/appointment-history-and-mobile-cta`.
Method: route/action/model inventory, caller graph for every `src/lib` module,
`npm test` (19 files / 170 tests, all pass), `npx eslint .`, deploy docs.

## 1. What is already built

| Area | State |
| --- | --- |
| Auth | Argon2id, DB-backed revocable sessions, per-IP + per-email rate limit, role guards on every page/action, audit log |
| Admin | Doctor verification, users, oversight, per-doctor commission, platform settings, payouts, audit log |
| Doctor panel | Queue, patients, consultations (SOAP + prescription), reviews, earnings, profile + photo upload, booking QR, PWA/offline |
| WhatsApp | Cloud API webhook, encrypted Flow data endpoint, slot engine, booking confirmation, reminders sweep, post-visit review request |
| Payments | PhonePe checkout v2, webhook + polling, commission snapshot on capture, refund on cancel + status sweep, carry-over |
| Payouts | Ledger (`EarningEntry`), payout account + admin review, manual payout create/mark-paid/mark-failed, doctor earnings UI (plan phases 0–6) |
| Landing | React/Vite site: patient + doctor pages, doctors directory, privacy, terms; nginx serves it at `/` |

Health: unit tests green; no TODO/FIXME debt markers in `src`.

## 2. Pending — P0, blocks going live

### 2.0 The doctor cannot see any booking that is not today
The single biggest functional hole. Every doctor-facing query is hard-scoped to
the current day, so a patient who books for tomorrow is invisible until tomorrow
morning, and a past booking is only visible if it produced a completed
consultation.

| Surface | Query | Scope today |
| --- | --- | --- |
| `/dashboard` | `getDashboardStats` / `getUpcomingAppointments` (`src/lib/data/dashboard.ts`) | `getDayRange(date)` with `date = new Date()` — today only |
| `/dashboard/queue` | `getQueue` (`src/lib/data/queue.ts:6`) | `getDayRange()`, no date argument at all |
| `/dashboard/patients` | `getTodaysPatients` (`src/lib/data/patients.ts:9`) | `getDayRange()`, no date argument at all |
| `/dashboard/consultations` | inline query in `page.tsx:32` | past only, and only `Consultation` rows with `status: "completed"` |

Consequences:
- **No future view anywhere.** A booking for tomorrow — the WhatsApp Flow books
  future slots freely, `src/lib/slots.ts` offers them — appears on no screen.
  The doctor cannot plan a day, cannot see how full next week is, and cannot
  spot a booking to cancel before the patient travels.
- **Past appointments that never became a consultation vanish.** Cancelled,
  refunded, or completed-without-notes bookings appear in no list, because
  `/dashboard/consultations` reads the `Consultation` table, not `Appointment`.
- The only complete view is `/dashboard/patients/[id]`, via
  `getPatientHistory` — reachable only if the doctor already found that patient
  in a today-scoped list.

Fix (all pieces already exist elsewhere in the repo — this is wiring, not new
infrastructure):
1. Generalise `getTodaysPatients` into a date-ranged, paginated
   `getDoctorAppointments(doctorId, { from, to, status, page, q })`, modelled on
   the admin's `getAppointments` (`src/lib/data/oversight.ts:7`) but scoped by
   `doctorId`. Reuse `dateRangeBounds` (`src/lib/date-range.ts`, already unit
   tested) for the `scheduledFor` bounds — note it is written for `createdAt`
   filters, so pass the bounds explicitly rather than assuming the field.
2. Rename `/dashboard/patients` to **Appointments**, defaulting to today, with
   Today / Tomorrow / This week / Past presets plus a custom range. Reuse
   `DateRangeFilter`, `StatusFilterSelect`, `DebouncedSearchInput` and `Pager` —
   all already built for the admin console.
3. Add an **Upcoming** block to `/dashboard`: next N appointments with
   `scheduledFor > end of today`, status confirmed/requested/payment_pending.
   `getUpcomingAppointments` already takes a `date` — it needs a range, not a day.
4. Point `/dashboard/consultations` at `Appointment` (left-joining
   `consultation`) so cancelled and note-less past visits stop disappearing, or
   keep it as-is and let the new Appointments view own "past" — decide one, do
   not ship both half-done.
5. Leave `/dashboard/queue` day-scoped. A queue is a today concept; the fix is
   that the other screens stop pretending to be one.

Verify: seed an appointment for tomorrow and a cancelled one from last week,
then assert both are reachable from `/dashboard` without knowing the patient.

### 2.1 SQLite is still the production datasource
`prisma/schema.prisma` is `provider = "sqlite"`; `deploy/DEPLOY.md` runs the
droplet on `prisma/dev.db`. Money rows (`EarningEntry`, `Payout`,
`RefundEvent`) live in a single file with no backup procedure documented
anywhere in the repo.
- Switch provider to Postgres, re-verify the raw-SQL partial unique index on
  `(doctorId, scheduledFor)` (Prisma DSL can't express it — it must be ported
  by hand to the Postgres migration).
- Migrate existing rows, then add scheduled dumps + a restore rehearsal.
- Verify: restore a dump into a scratch DB and boot against it.

### 2.2 Prescription never reaches the patient
`completeConsultationAction` (`src/lib/actions/consultations.ts:42`) writes the
consultation and fires a review request. Nothing sends the prescription
anywhere. Patients have no login, so today the prescription exists only inside
the doctor's panel.
- Render the prescription (text summary first; PDF later) and send over
  WhatsApp on completion, same fire-and-forget pattern as `requestPatientReview`.
- Verify: complete a seeded WhatsApp appointment, assert the outbound send.

### 2.3 Failed refunds have no operator surface
`retryRefund` (`src/lib/refunds.ts:106`) is exported and has zero callers. When
PhonePe fails, `refundStatus` stays `failed` and no screen shows it.
- Add a failed-refunds list to `/admin/payouts` (or oversight) with a retry
  action calling the existing function.
- Verify: force a refund failure in sandbox, retry from the UI.

### 2.4 Money and slot paths are untested
No unit tests for `slots.ts` (the double-booking/slot engine), `payments.ts`,
`phonepe.ts`, `refunds.ts`, `whatsapp-flow-crypto.ts`, `booking-confirmation.ts`.
These are the highest-consequence modules in the codebase.
- Priority order: `slots.ts` → `payments.ts` (capture + commission snapshot) →
  `refunds.ts` → `whatsapp-flow-crypto.ts`.

### 2.5 Compliance question still open
`docs/doctor-payouts-plan.md` §7: collecting patient money into the platform
merchant account and disbursing to doctors is a payment-aggregator pattern under
RBI rules. Confirm the PhonePe merchant agreement permits third-party
settlement before payouts run for real. Not a code task — a blocker regardless.

## 3. Pending — P1, product gaps

1. **Per-date availability overrides have no UI.** `DoctorAvailabilityOverride`
   exists and `src/lib/slots.ts` honours it, but `ProfileForm.tsx` never
   mentions overrides — a doctor cannot block a holiday or open a one-off
   session. Backend is done; this is a UI + action task only.
2. **No doctor notification on a new booking.** `booking-confirmation.ts` and
   `payments.ts` message the patient only. The doctor learns about a booking by
   opening the panel.
3. **No no-show status.** Statuses are requested / confirmed / in_consultation /
   completed / cancelled / payment_pending. `skipPatientAction` just pushes the
   slot a minute past the last confirmed one, so a patient who never shows stays
   in the queue forever and never leaves an accurate history.
4. **No web booking.** Only `retell-webhook/route.ts:477` creates appointments;
   `Appointment.source` defaults to `"web"` but nothing writes it. Landing has no
   forms, and `landing/src/lib/api.js` calls `/api/leads` + `/api/specialty/match`,
   which nginx serves as static stubs. Decide: build web booking + lead capture,
   or delete the dead client helpers and the stub routes.
5. **No review moderation.** Reviews land straight from WhatsApp and immediately
   move the doctor's aggregate rating. No admin screen to hide or dispute one.
6. **No email channel at all.** No password reset, no payment receipt, no payout
   remittance advice. Doctor recovery is admin-issued temp passwords only
   (`adminResetPasswordAction`) — deliberate today, but a growth blocker.
7. **No CSV/PDF export anywhere** — earnings, payouts, audit log are screen-only.
   Finance and support will ask for this first.
8. **Payout automation (plan phase 7)** plus TDS/GST fields and doctor invoices
   (plan §8, flagged as cheaper to add during the schema phase than to retrofit).

## 4. Pending — P2, quality and ops

1. `npx eslint .` reports 2 errors + 839 warnings, all from linting the built
   `landing/dist/assets/*.js` bundles. Add `landing/dist/**` to `ignores` in
   `eslint.config.mjs`; then lint is a real signal again.
2. Unused import `sendWhatsAppButtons` in
   `src/app/api/whatsapp/retell-webhook/route.ts:5`.
3. Both WhatsApp routes are ~780 lines each (`retell-webhook`, `flow-data-endpoint`).
   Split the message handlers out of the transport layer before adding to them.
4. **README is stale.** It documents the admin/doctor merge only — no WhatsApp,
   PhonePe, payouts, landing site, or PWA. Anyone onboarding gets a wrong map.
5. **E2E coverage is two specs** (login, admin flow). The revenue path —
   book → pay → consult → earn → payout — has no end-to-end test.
6. **No monitoring.** `console.error` only, no error tracking, no `/api/health`
   for the PM2/nginx setup to probe.
7. **Timezone is implicit.** Slot math uses process-local time and the deploy doc
   warns the server must be IST. One `timedatectl` drift silently corrupts every
   slot label. Consider explicit IST handling in `slots.ts`.
8. **Branch sprawl.** Nine local branches, several unmerged
   (`whatsapp-integration`, `doctor-payouts`, `landing-page`, `pwa-support`,
   `admin-commercial-engine`…). Confirm what is actually in `main` before
   planning any release.

## 5. Suggested order

1. P0.0 future/past appointment visibility — the doctor cannot run a practice
   without it, and every piece needed is already built for the admin console.
2. P0.1 Postgres + backups — everything else is riskier while this is true.
3. P0.4 tests for `slots.ts` and `payments.ts` — cheap, and they gate refactors.
4. P0.2 prescription delivery — the biggest patient-visible hole.
5. P0.3 refund retry UI, P1.1 availability overrides UI — both small, backend done.
6. P1.2 doctor booking notification, P1.3 no-show status.
7. P2.1/P2.2/P2.4 lint ignores, unused import, README — an hour total.
8. Then decide P1.4 (web booking vs delete the stubs) and P1.6 (email).
