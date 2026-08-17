-- CreateTable
CREATE TABLE "DoctorPayoutAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "accountHolderName" TEXT NOT NULL,
    "accountNumber" TEXT,
    "ifsc" TEXT,
    "upiVpa" TEXT,
    "status" TEXT NOT NULL DEFAULT 'unverified',
    "verifiedAt" DATETIME,
    "verifiedById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DoctorPayoutAccount_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EarningEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT NOT NULL,
    "appointmentId" TEXT,
    "type" TEXT NOT NULL,
    "grossPaise" INTEGER NOT NULL,
    "commissionPaise" INTEGER NOT NULL,
    "netPaise" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "availableAt" DATETIME NOT NULL,
    "payoutId" TEXT,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EarningEntry_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EarningEntry_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "EarningEntry_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "Payout" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Payout" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT NOT NULL,
    "periodStart" DATETIME NOT NULL,
    "periodEnd" DATETIME NOT NULL,
    "grossPaise" INTEGER NOT NULL,
    "commissionPaise" INTEGER NOT NULL,
    "netPaise" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "method" TEXT NOT NULL DEFAULT 'manual_bank',
    "reference" TEXT,
    "failureReason" TEXT,
    "initiatedById" TEXT NOT NULL,
    "initiatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" DATETIME,
    CONSTRAINT "Payout_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PlatformSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "supportEmail" TEXT NOT NULL DEFAULT 'support@mrdocly.test',
    "supportWhatsapp" TEXT NOT NULL DEFAULT '+910000000000',
    "defaultCommissionPercent" REAL NOT NULL DEFAULT 10,
    "commissionEnabled" BOOLEAN NOT NULL DEFAULT true,
    "payoutHoldDays" INTEGER NOT NULL DEFAULT 3,
    "minPayoutPaise" INTEGER NOT NULL DEFAULT 50000,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_PlatformSettings" ("commissionEnabled", "defaultCommissionPercent", "id", "supportEmail", "supportWhatsapp", "updatedAt") SELECT "commissionEnabled", "defaultCommissionPercent", "id", "supportEmail", "supportWhatsapp", "updatedAt" FROM "PlatformSettings";
DROP TABLE "PlatformSettings";
ALTER TABLE "new_PlatformSettings" RENAME TO "PlatformSettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "DoctorPayoutAccount_doctorId_key" ON "DoctorPayoutAccount"("doctorId");

-- CreateIndex
CREATE UNIQUE INDEX "EarningEntry_appointmentId_key" ON "EarningEntry"("appointmentId");

-- CreateIndex
CREATE INDEX "EarningEntry_doctorId_status_idx" ON "EarningEntry"("doctorId", "status");

-- CreateIndex
CREATE INDEX "EarningEntry_payoutId_idx" ON "EarningEntry"("payoutId");

-- CreateIndex
CREATE INDEX "Payout_doctorId_status_idx" ON "Payout"("doctorId", "status");
