-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PlatformSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "supportEmail" TEXT NOT NULL DEFAULT 'support@mrdocly.test',
    "supportWhatsapp" TEXT NOT NULL DEFAULT '+910000000000',
    "defaultCommissionPercent" REAL NOT NULL DEFAULT 10,
    "commissionEnabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_PlatformSettings" ("defaultCommissionPercent", "id", "supportEmail", "supportWhatsapp", "updatedAt") SELECT "defaultCommissionPercent", "id", "supportEmail", "supportWhatsapp", "updatedAt" FROM "PlatformSettings";
DROP TABLE "PlatformSettings";
ALTER TABLE "new_PlatformSettings" RENAME TO "PlatformSettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
