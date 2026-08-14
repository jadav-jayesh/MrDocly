-- CreateTable
CREATE TABLE "PlatformSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "supportEmail" TEXT NOT NULL DEFAULT 'support@mrdocly.test',
    "supportWhatsapp" TEXT NOT NULL DEFAULT '+910000000000',
    "updatedAt" DATETIME NOT NULL
);
