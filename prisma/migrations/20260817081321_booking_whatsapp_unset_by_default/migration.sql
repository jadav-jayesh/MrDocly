-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PlatformSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "supportEmail" TEXT NOT NULL DEFAULT 'support@mrdocly.test',
    "supportWhatsapp" TEXT NOT NULL DEFAULT '+910000000000',
    "bookingWhatsapp" TEXT NOT NULL DEFAULT '',
    "defaultCommissionPercent" REAL NOT NULL DEFAULT 10,
    "commissionEnabled" BOOLEAN NOT NULL DEFAULT true,
    "payoutHoldDays" INTEGER NOT NULL DEFAULT 3,
    "minPayoutPaise" INTEGER NOT NULL DEFAULT 50000,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_PlatformSettings" ("bookingWhatsapp", "commissionEnabled", "defaultCommissionPercent", "id", "minPayoutPaise", "payoutHoldDays", "supportEmail", "supportWhatsapp", "updatedAt") SELECT "bookingWhatsapp", "commissionEnabled", "defaultCommissionPercent", "id", "minPayoutPaise", "payoutHoldDays", "supportEmail", "supportWhatsapp", "updatedAt" FROM "PlatformSettings";
DROP TABLE "PlatformSettings";
ALTER TABLE "new_PlatformSettings" RENAME TO "PlatformSettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
