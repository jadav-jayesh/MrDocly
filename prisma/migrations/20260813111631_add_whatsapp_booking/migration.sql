-- CreateTable
CREATE TABLE "DoctorAvailabilityOverride" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "start" TEXT,
    "end" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DoctorAvailabilityOverride_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RefundEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "appointmentId" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "phonepeRefundId" TEXT NOT NULL,
    "failureReason" TEXT,
    "initiatedAt" DATETIME NOT NULL,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RefundEvent_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProcessedWhatsAppMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Appointment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "doctorId" TEXT NOT NULL,
    "patientName" TEXT NOT NULL,
    "patientPhone" TEXT NOT NULL,
    "patientAge" INTEGER,
    "patientGender" TEXT,
    "chiefComplaint" TEXT,
    "patientLocation" TEXT,
    "source" TEXT NOT NULL DEFAULT 'web',
    "tokenNumber" INTEGER NOT NULL,
    "scheduledFor" DATETIME NOT NULL,
    "fee" INTEGER NOT NULL DEFAULT 0,
    "slotMinutes" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'requested',
    "reminderSentAt" DATETIME,
    "paymentStatus" TEXT,
    "paymentAmountPaise" INTEGER,
    "phonepeOrderId" TEXT,
    "paymentInitiatedAt" DATETIME,
    "paymentCompletedAt" DATETIME,
    "paymentHoldExpiresAt" DATETIME,
    "paymentSkipReason" TEXT,
    "refundStatus" TEXT,
    "refundAmountPaise" INTEGER,
    "phonepeRefundId" TEXT,
    "refundInitiatedAt" DATETIME,
    "refundCompletedAt" DATETIME,
    "refundFailureReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Appointment_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Appointment" ("chiefComplaint", "createdAt", "doctorId", "fee", "id", "patientAge", "patientGender", "patientName", "patientPhone", "scheduledFor", "status", "tokenNumber", "updatedAt") SELECT "chiefComplaint", "createdAt", "doctorId", "fee", "id", "patientAge", "patientGender", "patientName", "patientPhone", "scheduledFor", "status", "tokenNumber", "updatedAt" FROM "Appointment";
DROP TABLE "Appointment";
ALTER TABLE "new_Appointment" RENAME TO "Appointment";
CREATE UNIQUE INDEX "Appointment_phonepeOrderId_key" ON "Appointment"("phonepeOrderId");
CREATE UNIQUE INDEX "Appointment_phonepeRefundId_key" ON "Appointment"("phonepeRefundId");
CREATE INDEX "Appointment_doctorId_scheduledFor_idx" ON "Appointment"("doctorId", "scheduledFor");
CREATE INDEX "Appointment_doctorId_status_idx" ON "Appointment"("doctorId", "status");
CREATE TABLE "new_Doctor" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "specialty" TEXT NOT NULL,
    "qualification" TEXT NOT NULL,
    "registrationNumber" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "clinicName" TEXT,
    "consultationFee" INTEGER NOT NULL DEFAULT 0,
    "yearsExperience" INTEGER NOT NULL DEFAULT 0,
    "languages" TEXT NOT NULL DEFAULT '[]',
    "about" TEXT,
    "availability" TEXT NOT NULL DEFAULT '{}',
    "photoUrl" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'pending',
    "verifiedAt" DATETIME,
    "rejectionReason" TEXT,
    "reviewedAt" DATETIME,
    "reviewedById" TEXT,
    "rating" REAL,
    "reviewCount" INTEGER NOT NULL DEFAULT 0,
    "whatsapp" TEXT,
    "slotMinutes" INTEGER NOT NULL DEFAULT 15,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Doctor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Doctor" ("about", "availability", "city", "clinicName", "consultationFee", "createdAt", "id", "languages", "photoUrl", "qualification", "rating", "registrationNumber", "rejectionReason", "reviewCount", "reviewedAt", "reviewedById", "specialty", "updatedAt", "userId", "verificationStatus", "verifiedAt", "yearsExperience") SELECT "about", "availability", "city", "clinicName", "consultationFee", "createdAt", "id", "languages", "photoUrl", "qualification", "rating", "registrationNumber", "rejectionReason", "reviewCount", "reviewedAt", "reviewedById", "specialty", "updatedAt", "userId", "verificationStatus", "verifiedAt", "yearsExperience" FROM "Doctor";
DROP TABLE "Doctor";
ALTER TABLE "new_Doctor" RENAME TO "Doctor";
CREATE UNIQUE INDEX "Doctor_userId_key" ON "Doctor"("userId");
CREATE INDEX "Doctor_verificationStatus_idx" ON "Doctor"("verificationStatus");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "DoctorAvailabilityOverride_doctorId_idx" ON "DoctorAvailabilityOverride"("doctorId");

-- CreateIndex
CREATE UNIQUE INDEX "DoctorAvailabilityOverride_doctorId_date_key" ON "DoctorAvailabilityOverride"("doctorId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "RefundEvent_phonepeRefundId_key" ON "RefundEvent"("phonepeRefundId");

-- CreateIndex
CREATE INDEX "RefundEvent_appointmentId_idx" ON "RefundEvent"("appointmentId");
