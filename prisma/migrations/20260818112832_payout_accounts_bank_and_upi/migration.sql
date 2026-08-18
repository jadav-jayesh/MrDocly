-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DoctorPayoutAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "accountHolderName" TEXT NOT NULL,
    "accountNumber" TEXT,
    "ifsc" TEXT,
    "upiVpa" TEXT,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'unverified',
    "verifiedAt" DATETIME,
    "verifiedById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DoctorPayoutAccount_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_DoctorPayoutAccount" ("accountHolderName", "accountNumber", "createdAt", "doctorId", "id", "ifsc", "method", "status", "updatedAt", "upiVpa", "verifiedAt", "verifiedById") SELECT "accountHolderName", "accountNumber", "createdAt", "doctorId", "id", "ifsc", "method", "status", "updatedAt", "upiVpa", "verifiedAt", "verifiedById" FROM "DoctorPayoutAccount";
DROP TABLE "DoctorPayoutAccount";
ALTER TABLE "new_DoctorPayoutAccount" RENAME TO "DoctorPayoutAccount";
CREATE INDEX "DoctorPayoutAccount_doctorId_idx" ON "DoctorPayoutAccount"("doctorId");
CREATE UNIQUE INDEX "DoctorPayoutAccount_doctorId_method_key" ON "DoctorPayoutAccount"("doctorId", "method");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
