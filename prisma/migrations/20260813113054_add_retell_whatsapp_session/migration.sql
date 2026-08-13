-- CreateTable
CREATE TABLE "RetellWhatsAppSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientPhone" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "language" TEXT,
    "profileName" TEXT,
    "chatStatus" TEXT,
    "transcript" TEXT,
    "summary" TEXT,
    "analysisJson" TEXT,
    "analyzedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "RetellWhatsAppSession_patientPhone_key" ON "RetellWhatsAppSession"("patientPhone");
