-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN "commissionAmountPaise" INTEGER;
ALTER TABLE "Appointment" ADD COLUMN "commissionPercent" REAL;

-- AlterTable
ALTER TABLE "Doctor" ADD COLUMN "commissionPercent" REAL;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PlatformSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "supportEmail" TEXT NOT NULL DEFAULT 'support@mrdocly.test',
    "supportWhatsapp" TEXT NOT NULL DEFAULT '+910000000000',
    "defaultCommissionPercent" REAL NOT NULL DEFAULT 10,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_PlatformSettings" ("id", "supportEmail", "supportWhatsapp", "updatedAt") SELECT "id", "supportEmail", "supportWhatsapp", "updatedAt" FROM "PlatformSettings";
DROP TABLE "PlatformSettings";
ALTER TABLE "new_PlatformSettings" RENAME TO "PlatformSettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
