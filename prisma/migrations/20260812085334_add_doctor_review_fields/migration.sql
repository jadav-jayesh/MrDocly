-- AlterTable
ALTER TABLE "Doctor" ADD COLUMN "rejectionReason" TEXT;
ALTER TABLE "Doctor" ADD COLUMN "reviewedAt" DATETIME;
ALTER TABLE "Doctor" ADD COLUMN "reviewedById" TEXT;
