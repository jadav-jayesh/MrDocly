/*
  Warnings:

  - You are about to drop the column `end` on the `DoctorAvailabilityOverride` table. All the data in the column will be lost.
  - You are about to drop the column `isClosed` on the `DoctorAvailabilityOverride` table. All the data in the column will be lost.
  - You are about to drop the column `start` on the `DoctorAvailabilityOverride` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DoctorAvailabilityOverride" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "sessionsJson" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DoctorAvailabilityOverride_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_DoctorAvailabilityOverride" ("createdAt", "date", "doctorId", "id", "updatedAt") SELECT "createdAt", "date", "doctorId", "id", "updatedAt" FROM "DoctorAvailabilityOverride";
DROP TABLE "DoctorAvailabilityOverride";
ALTER TABLE "new_DoctorAvailabilityOverride" RENAME TO "DoctorAvailabilityOverride";
CREATE INDEX "DoctorAvailabilityOverride_doctorId_idx" ON "DoctorAvailabilityOverride"("doctorId");
CREATE UNIQUE INDEX "DoctorAvailabilityOverride_doctorId_date_key" ON "DoctorAvailabilityOverride"("doctorId", "date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
