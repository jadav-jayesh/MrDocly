# MrDocly — What's built, what's pending

Audit date: 2026-08-18. Branch `feat/appointment-history-and-mobile-cta`.
Method: route/action/model inventory, caller graph for every `src/lib` module,
`npm test` (19 files / 170 tests, all pass), `npx eslint .`, deploy docs.

## 1. What is already built

| Area | State |
| --- | --- |
| Auth | Argon2id, DB-backed revocable sessions, per-IP + per-email rate limit, role guards on every page/action, audit log |
| Admin | Doctor verification, users, oversight, per-doctor commission, platform settings, payouts, audit log |
| Doctor panel | Queue, date-ranged appointments (past/upcoming), walk-in registration, consultations (SOAP + prescription), reviews, earnings, profile + photo upload, booking QR, PWA/offline |
| WhatsApp | Cloud API webhook, encrypted Flow data endpoint, slot engine, booking confirmation, reminders sweep, post-visit review request |
| Payments | PhonePe checkout v2, webhook + polling, commission snapshot on capture, refund on cancel + status sweep, carry-over |
| Payouts | Ledger (`EarningEntry`), payout account + admin review, manual payout create/mark-paid/mark-failed, doctor earnings UI (plan phases 0–6) |
| Landing | React/Vite site: patient + doctor pages, doctors directory, privacy, terms; nginx serves it at `/` |

Health: unit tests green; no TODO/FIXME debt markers in `src`.

## 2. Pending — P0, blocks going live

### 2.0 The doctor cannot see any booking that is not today — DONE (2026-08-18)

Was: every doctor-facing query was hard-scoped to the current day
(`getDayRange()` in `data/queue.ts`, `data/patients.ts`, `data/dashboard.ts`),
so a booking for tomorrow appeared on no screen until tomorrow, and a past
booking was only visible if it had produced a completed consultation.

Shipped:
- `src/lib/appointment-range.ts` — pure preset/bounds/sort helpers
  (today, tomorrow, next 7 days, today & later, before today, all dates) plus
  `isFutureDay`, with unit tests in `appointment-range.test.ts`.
- `getTodaysPatients` → `getDoctorAppointments({ doctorId, status, range, from,
  to, page, q })` in `src/lib/data/patients.ts` — date-ranged, paginated,
  searchable by patient name or phone. Explicit `from`/`to` beat the preset.
- `/dashboard/patients` is now **Appointments**: preset + custom date range,
  status filter, debounced search, pager, count — all reusing the admin
  console's existing filter components. Sidebar/mobile nav relabelled.
- `getUpcomingAppointments` is no longer day-scoped; the dashboard's Upcoming
  card runs past midnight, dates anything that is not today, and links to
  `?range=upcoming`.
- Guard added with the new visibility: `startConsultationAction` refuses an
  appointment on a later calendar day (and the button is hidden for those
  rows) — starting tomorrow's visit today would corrupt tomorrow's queue.
- `prisma/seed.ts` seeds one booking tomorrow and one cancelled booking last
  week, so the future and past views are populated on a fresh install.
- `e2e/doctor-appointments.spec.ts` covers all four: default-today, tomorrow,
  past-cancelled (invisible to consultation history by definition), and
  phone search across all dates.

Left as-is on purpose: `/dashboard/queue` stays day-scoped — a queue is a
today concept. `/dashboard/consultations` also stays as the notes archive; the
Appointments view owns "every past booking", including ones with no notes.

### 2.0b Walk-in patients had nowhere to go — DONE (2026-08-18)

Every appointment row came from the WhatsApp Flow, so a patient who turned up
at the clinic without booking existed nowhere: no token, no queue entry, and
no consultation record afterwards.

Shipped:
- `walkInSchema` (`src/lib/validation/appointments.ts`) and `addWalkInAction`
  (`src/lib/actions/appointments.ts`): creates a `confirmed` appointment at the
  current time, `source: "walkin"`, doctor's `consultationFee` stamped on it,
  token = chronological rank among today's live appointments (the same rule
  `confirmFlowBooking` uses).
- Not capacity-checked against availability sessions, deliberately — the
  patient is standing in the room and the doctor decides whether to see them.
- Phone is required and stored digits-only, matching what the WhatsApp webhook
  writes, so a walk-in today and a WhatsApp booking next month resolve to ONE
  patient history.
- `WalkInDialog` (`src/components/dashboard/WalkInDialog.tsx`), triggered from
  both the Queue and the Appointments page. Rows carry a "Walk-in" tag.
- Unit tests in `src/lib/actions/appointments.test.ts`, e2e in
  `e2e/doctor-walkin.spec.ts`.

**Cash is not run through the earnings ledger** — no `EarningEntry`, no
commission — because that ledger means "money MrDocly actually handled", and a
payout must never be computed from rupees the platform never received. Two
consequences to decide on later, neither shipped:
- The doctor's Earnings page shows platform-collected revenue only, so a
  clinic with many walk-ins sees a number well below its real takings. If that
  is confusing, the fix is a separate cash-visits count, not a ledger row.
- If the commercial deal expects commission on walk-ins, that needs an
  invoice-the-doctor flow that does not exist anywhere yet (related: P1.8).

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

1. ~~P0.0 future/past appointment visibility~~ — done, see above.
2. P0.1 Postgres + backups — everything else is riskier while this is true.
3. P0.4 tests for `slots.ts` and `payments.ts` — cheap, and they gate refactors.
4. P0.2 prescription delivery — the biggest patient-visible hole.
5. P0.3 refund retry UI, P1.1 availability overrides UI — both small, backend done.
6. P1.2 doctor booking notification, P1.3 no-show status.
7. P2.1/P2.2/P2.4 lint ignores, unused import, README — an hour total.
8. Then decide P1.4 (web booking vs delete the stubs) and P1.6 (email).
