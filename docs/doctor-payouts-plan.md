# Doctor Payouts — Implementation Plan

Status: **not started**. Written 2026-08-17, against branch `whatsapp-integration`.

The platform already collects consultation fees from patients and stamps a
commission on every captured payment. Nothing yet pays the doctors their share.
This document covers what exists, what's broken, what to build, and how the
finished system behaves day to day.

---

## 1. Where the money sits today

```
Patient ──₹500──> PhonePe ──> PLATFORM merchant account   (exists today)
                                        │
                                        │ PhonePe settles T+1/T+2
                                        ▼
                              Platform bank account
                                        │
                                        │ payout run  ← THIS IS MISSING
                                        ▼
                              Doctor bank / UPI  ──₹450
                              Platform keeps      ──₹50
```

Patient money never touches a doctor's account directly. The platform collects
everything into one merchant account, then owes each doctor their net.

## 2. What's already built

| Piece | Where | State |
|---|---|---|
| Patient pays | `src/app/api/whatsapp/retell-webhook/route.ts:507-530` — PhonePe order, `merchantOrderId = appointment.id` | works, WhatsApp Flow bookings only |
| Payment captured | `src/lib/payments.ts:46` `applyPhonePeResult`, called by `api/payments/phonepe-webhook` and a 5s sweep | works, idempotent via `updateMany` guard |
| Commission stamped | `src/lib/payments.ts:53-70` — snapshots `commissionPercent` + `commissionAmountPaise` onto the appointment | works |
| Rate resolution | `src/lib/commission.ts`, `src/components/admin/DoctorCommissionCard.tsx`, `/admin/settings` | works, incl. the platform-wide on/off switch |
| Refunds | `src/lib/refunds.ts` — initiate + 30s sweep + append-only `RefundEvent` | works |
| **Payouts** | — | **does not exist** |

### Commission switch interaction

`PlatformSettings.commissionEnabled` is the launch-phase "free for doctors"
master switch. While it is off, `resolveCommission` returns 0% for everyone,
including doctors carrying a negotiated override, and each captured payment
snapshots that real 0%.

For payouts this means: **ledger entries are still created while commission is
off — they simply have `commissionPaise = 0` and `netPaise = grossPaise`.** The
doctor is paid the full fee. Nothing about the payout machinery changes when
the switch flips; only the split does, and only for payments captured after the
flip.

## 3. Gaps found in review — blockers, not polish

1. **`commissionAmountPaise` is write-only.** Written in `payments.ts:66`,
   carried in `retell-webhook:479`, read **nowhere**. No admin revenue view, no
   doctor earnings view. The commission engine is half a feature.
2. **Doctor cancel never refunds.** `cancelAppointmentAction`
   (`src/lib/actions/appointments.ts:58-77`) only sets `status:"cancelled"`.
   `initiateRefundIfPaid` has exactly one caller — `retell-webhook:419`, the
   reschedule path. A doctor cancelling a paid appointment leaves the patient's
   money with the platform. Pay that out and it becomes real money transferred
   for a visit that never happened.
3. **Double-count trap on reschedule.** `retell-webhook:407-422` cancels the old
   appointment but leaves `paymentStatus:"paid"` and the commission snapshot on
   it, then creates a replacement row with the *same* money copied across
   (`:471-479`). Any "SUM over paid appointments" counts that payment **twice**.
   A ledger hooked only into payment capture would also miss the carried-forward
   row entirely, since it never passes through `applyPhonePeResult`.
4. **Two money units.** `Appointment.fee` is rupees (Int); `paymentAmountPaise`
   is paise. The doctor dashboard's `revenueToday` (`src/lib/data/dashboard.ts`)
   sums `fee` for confirmed/in-consultation/completed rows — that is *billed*,
   not *collected*, and is a different number from anything payable. Payouts are
   paise-only; `fee` must never feed them.
5. **Only WhatsApp Flow bookings ever pay.** Web-booked rows carry a `fee` but no
   payment fields. Payouts cover online-collected money only; cash visits stay
   between doctor and patient.
6. **No bank/UPI details anywhere on `Doctor`.** Nothing to transfer to.

Gaps 2 and 3 must be fixed **before** the first payout run, or it pays wrong
amounts.

---

## 4. Plan

### Phase 0 — correctness fixes (prerequisite)

- `cancelAppointmentAction` → call `initiateRefundIfPaid`. Same helper as the
  WhatsApp path; it self-skips unless `paymentStatus === "paid"` with no refund
  already in flight.
- Reschedule (`retell-webhook:421`): when carrying a payment forward, clear the
  old row's payment + commission fields as it is cancelled. One source per rupee.

**Verify:** pay → doctor cancels → a `RefundEvent` exists. Pay → reschedule →
exactly one row carries `paymentStatus:"paid"`.

### Phase 1 — schema

```prisma
model DoctorPayoutAccount {
  id                String   @id @default(cuid())
  doctorId          String   @unique
  doctor            Doctor   @relation(fields: [doctorId], references: [id], onDelete: Cascade)
  method            String   // "bank" | "upi"
  accountHolderName String
  accountNumber     String?  // bank
  ifsc              String?  // bank
  upiVpa            String?  // upi
  status            String   @default("unverified") // "unverified" | "verified" | "rejected"
  verifiedAt        DateTime?
  verifiedById      String?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
}

/// Append-only doctor money ledger, in PAISE.
/// Balance = SUM(netPaise) WHERE status = "payable".
model EarningEntry {
  id              String   @id @default(cuid())
  doctorId        String
  doctor          Doctor   @relation(fields: [doctorId], references: [id], onDelete: Cascade)
  /// Unique: a DB-level guarantee that one payment can never be credited twice.
  appointmentId   String?  @unique
  type            String   // "consultation" | "refund_reversal" | "adjustment"
  grossPaise      Int
  commissionPaise Int      // 0 while the commission switch is off
  netPaise        Int      // signed — NEGATIVE for reversals / clawbacks
  status          String   @default("pending") // "pending" | "payable" | "paid" | "void"
  availableAt     DateTime // hold window end
  payoutId        String?
  payout          Payout?  @relation(fields: [payoutId], references: [id])
  note            String?
  createdAt       DateTime @default(now())

  @@index([doctorId, status])
}

model Payout {
  id              String   @id @default(cuid())
  doctorId        String
  doctor          Doctor   @relation(fields: [doctorId], references: [id], onDelete: Cascade)
  periodStart     DateTime
  periodEnd       DateTime
  grossPaise      Int
  commissionPaise Int
  netPaise        Int
  status          String   @default("draft") // "draft" | "processing" | "paid" | "failed"
  method          String   // "manual_bank" | "phonepe_payout"
  reference       String?  // UTR / PhonePe payout id — proof of transfer
  failureReason   String?
  initiatedById   String
  initiatedAt     DateTime @default(now())
  paidAt          DateTime?

  entries EarningEntry[]

  @@index([doctorId, status])
}
```

`PlatformSettings` gains:

```prisma
payoutHoldDays Int    @default(3)      // must be >= PhonePe's settlement cycle to the platform bank
minPayoutPaise Int    @default(50000)  // ₹500 floor — skip micro-transfers
payoutCycle    String @default("manual") // "manual" | "weekly" | "monthly"
```

`updatePlatformSettingsAction` spreads `parsed.data`, so only
`src/lib/validation/settings.ts` needs the new keys.

**Why a ledger table rather than a `payoutId` column on `Appointment`:** a
refund that lands *after* a payout needs a negative row with no appointment of
its own, and a reschedule needs the money to move between rows without a second
credit. Both are live cases in this codebase today (gaps 2 and 3), not
speculation.

**Hold window:** `payoutHoldDays` must be at least PhonePe's settlement cycle to
the platform bank account (T+1/T+2). Money that hasn't settled to you cannot be
paid out.

### Phase 2 — ledger writes

| Trigger | Hook point | Effect |
|---|---|---|
| Payment captured | `payments.ts` `applyPhonePeResult`, inside the same guarded block that stamps the commission | create entry, `status:"pending"`, `availableAt = now + payoutHoldDays` |
| Reschedule carry-forward | `retell-webhook:452-484`, after the replacement row is created | `update({ where: { appointmentId: oldId }, data: { appointmentId: newId } })` — move it, never re-credit |
| Refund completed | `refunds.ts` sweep, `state === "COMPLETED"` branch | entry not yet paid → `status:"void"`; already `"paid"` → new negative `refund_reversal` entry |
| Hold elapsed | evaluated on balance read — no cron needed | `pending` → `payable` where `availableAt <= now`, appointment `status = "completed"`, and no refund |
| Admin credit/debit | new server action | `type:"adjustment"` |

Pure helpers live in `src/lib/payouts.ts` (`entryFromAppointment`,
`payableBalance`), unit-tested the way `src/lib/commission.test.ts` is.

**Verify:** a paid appointment produces exactly one entry; a refund nets it to
zero; a replayed webhook produces no second entry.

### Phase 3 — backfill

Script over existing `paymentStatus:"paid"` rows, skipping the cancelled
carry-forward duplicates from gap 3.

**Verify:** `SUM(netPaise)` equals
`SUM(paymentAmountPaise - commissionAmountPaise)` across non-duplicate paid rows
on `dev.db`.

### Phase 4 — payout account

A form section under `/dashboard/profile` for the doctor, plus an admin verify
action on `/admin/doctors/[id]`. Any edit resets `status:"unverified"`, so a
changed account cannot silently receive the next transfer.

**Verify:** an unverified account blocks payout creation server-side, not merely
in the UI.

### Phase 5 — manual payouts (ship here)

PhonePe **Payouts** is a separate product with its own merchant onboarding;
`src/lib/phonepe.ts` holds Standard Checkout credentials only. So the first
shippable version records the transfer rather than executing it:

1. `/admin/payouts` lists each doctor's payable balance. `[Create payout]` is
   gated on a verified account and `minPayoutPaise`.
2. Create → one transaction:
   `updateMany({ where: { doctorId, status: "payable", payoutId: null } })`
   stamps the new `payoutId` (the same loser-gets-zero-rows idempotency pattern
   as `applyPhonePeResult`), then creates the `Payout` at `"draft"`.
3. Admin transfers the money via bank/UPI and pastes the UTR into **Mark paid** →
   `Payout.status = "paid"`, its entries → `"paid"`, `logAudit` row written.
4. **Mark failed** releases the entries (`payoutId: null`) back to `payable`.

Also in this phase: `describeAuditEvent` (`src/lib/audit-log-format.ts`) cases
for `payout.create` / `payout.paid` / `payout.failed` /
`payout_account.verify`, and `src/components/dashboard/Sidebar.tsx` entries for
`/admin/payouts` (admin) and `/dashboard/earnings` (doctor).

**Verify:** create → mark failed → the balance returns to its original value, to
the paise.

### Phase 6 — doctor earnings UI

`/dashboard/earnings`: Available / On hold / Lifetime paid / Commission cards, a
statement table, and payout history with references. Reads the ledger only — no
new query shapes. This is also what finally gives gap 1 a reader.

**Verify:** the doctor's own balance equals the admin's payable figure for that
doctor.

### Phase 7 (later) — automate the transfer

`createPhonePePayout()` plus a status sweep registered in `instrumentation.ts`,
mirroring the `payments.ts` / `refunds.ts` sweep shape exactly. The ledger and
both UIs stay unchanged.

---

## 5. How it works once built

Worked example: ₹500 consultation fee, 10% commission.

### Day 0 — patient books and pays

Unchanged from today, plus one new write.

1. Patient books over WhatsApp Flow. `Appointment` created at
   `status:"payment_pending"`, slot held.
2. Patient pays ₹500. PhonePe webhook (or the 5s sweep) → `applyPhonePeResult`.
3. The same DB write that stamps the commission now also creates:

```
EarningEntry
  appointmentId   apt_123
  doctorId        doc_7
  type            "consultation"
  grossPaise      50000
  commissionPaise 5000        (0 while the commission switch is off)
  netPaise        45000       (50000 while the switch is off)
  status          "pending"   <- not payable yet
  availableAt     day 0 + payoutHoldDays
```

The doctor sees it immediately under **On hold ₹450**. It cannot be paid out yet.

### Day 0–3 — hold window

Two real reasons for the hold:

- PhonePe hasn't settled that ₹500 into the platform bank account yet (T+1/T+2).
- The visit may still be cancelled and refunded. Voiding an entry is far cheaper
  than clawing back a completed bank transfer.

### Day 3 — the entry becomes payable

Flips `pending` → `payable` only when **all three** hold:

- `availableAt <= now`
- the appointment is `status = "completed"` (the consultation actually happened)
- no refund on that appointment

The flip is evaluated on read, so there is no extra cron. The doctor now sees
**Available ₹450**.

If a visit never completes (no-show, still `confirmed`), its entry stays
`pending` until it is cancelled and refunded, at which point it goes `void`. It
is never silently paid.

### Payout day — admin

1. `/admin/payouts`:

   | Doctor | Payable | On hold | Account | |
   |---|---|---|---|---|
   | Dr. Sharma | ₹12,450 | ₹1,800 | verified | [Create payout] |
   | Dr. Rao | ₹300 | ₹0 | verified | disabled — below ₹500 minimum |
   | Dr. Iyer | ₹8,900 | ₹0 | unverified | disabled — no verified account |

2. **Create payout** for Dr. Sharma. Every payable entry is stamped with the new
   `payoutId` in one transaction and the `Payout` is created at `"draft"`. Those
   entries are now locked: a payment captured a second later lands in the *next*
   payout, never this one.
3. Dr. Sharma's payable drops to ₹0; the doctor's page shows
   **Payout in progress ₹12,450**.
4. Admin transfers ₹12,450 from the platform bank account (outside the app in
   phase 5).
5. Admin pastes the UTR into **Mark paid**. Payout and entries go `"paid"`; an
   `AuditLog` row records who, when, and the reference.
6. The doctor's payout history gains a row: date, period, ₹12,450, UTR.

If the transfer bounces, **Mark failed** releases the entries and the balance
returns to exactly ₹12,450. Nothing is lost; it retries on the next run.

### The doctor's view, always

```
Available     ₹12,450   ← ready, goes out in the next payout
On hold        ₹1,800   ← patient paid, hold not elapsed or visit not completed
Lifetime paid  ₹84,200
Commission      ₹9,355   ← what the platform took; shown, not hidden
```

Plus a statement (date, patient, gross, rate, commission, net, status) and
payout history with references — so "where is my money" is self-serve rather
than a WhatsApp message to support.

### Edge cases

| Case | Behaviour |
|---|---|
| Refund **before** payout | Refund sweep marks the entry `"void"`. On-hold drops. Nothing was ever paid. |
| Refund **after** payout | A new negative `refund_reversal` entry (`netPaise: -45000`, `status:"payable"`) is created. The next payout is automatically that much smaller. No money chased backwards. |
| Doctor cancels a paid appointment | After the phase 0 fix: a refund is issued to the patient and the entry voids. (Today the platform silently keeps the money.) |
| Patient reschedules | The money moves to the replacement appointment; the entry's `appointmentId` is repointed. One entry, one credit. (Today it would be counted twice.) |
| Web-booked or cash visit | No payment captured → no entry → nothing to pay out. Cash stays between doctor and patient. |
| Commission rate changed mid-cycle | Captured payments keep their snapshot rate. New rates apply to future payments only; a payout can never retroactively re-rate a visit. |
| Commission switch turned off | New entries carry `commissionPaise = 0` and the doctor is paid the full fee. Entries captured earlier keep the split they were stamped with. |
| Duplicate webhook / sweep race | `appointmentId` is `@unique` on the ledger — a second credit is impossible at the DB level, not merely in code. |

---

## 6. Security

Account number and IFSC are the sensitive addition here.

- Read them only inside `requireAdmin()`-guarded server code. Never pass them to
  a client component.
- Mask to the last 4 digits everywhere in the UI.
- `logAudit` on every full-detail read and on every account change.
- Changing a payout account resets it to `unverified`, so a swapped account
  cannot quietly receive the next transfer.

`ponytail:` plaintext at rest is the accepted ceiling for now. Upgrade path:
application-level encryption of `accountNumber` / `upiVpa` with a key from env,
decrypted only when generating the transfer.

## 7. Open question — compliance

Collecting patient money into a platform merchant account and disbursing it to
doctors is a payment-aggregator pattern under RBI rules. Confirm that
settlement to a third party is permitted under the current PhonePe merchant
agreement before this goes live.

## 8. Deliberately out of scope

TDS and GST handling, and doctor-facing invoices. They add tax fields per ledger
entry and are cheaper to include during phase 1 than to retrofit — flag it early
if the commercial deal needs them.
