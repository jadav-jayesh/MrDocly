-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PlatformReview" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "sharePublicly" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PlatformReview_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_PlatformReview" ("comment", "createdAt", "doctorId", "id", "rating", "updatedAt") SELECT "comment", "createdAt", "doctorId", "id", "rating", "updatedAt" FROM "PlatformReview";
DROP TABLE "PlatformReview";
ALTER TABLE "new_PlatformReview" RENAME TO "PlatformReview";
CREATE UNIQUE INDEX "PlatformReview_doctorId_key" ON "PlatformReview"("doctorId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
