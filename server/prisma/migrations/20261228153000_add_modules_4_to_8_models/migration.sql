-- CreateEnum
CREATE TYPE "PrayerReason" AS ENUM ('sleep', 'work', 'travel', 'other');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('prayer_start', 'ending_soon');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('sent', 'failed', 'skipped_already_prayed', 'skipped_limit', 'skipped_unsubscribed');

-- AlterTable
ALTER TABLE "PrayerLog" ADD COLUMN     "reason" "PrayerReason",
ADD COLUMN     "reasonNote" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "earlyReminderMinutes" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "earlyReminderPrayer" "PrayerName",
ADD COLUMN     "language" TEXT NOT NULL DEFAULT 'en',
ADD COLUMN     "notifyEndingSoon" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyPrayerStart" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "theme" TEXT NOT NULL DEFAULT 'dark',
ADD COLUMN     "unsubscribeTokenHash" TEXT;

-- CreateTable
CREATE TABLE "ExcusedPeriod" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExcusedPeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "prayer" "PrayerName" NOT NULL,
    "type" "NotificationType" NOT NULL,
    "status" "NotificationStatus" NOT NULL,
    "errorMessage" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrayerActionToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "prayer" "PrayerName" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrayerActionToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyEmailUsage" (
    "date" TEXT NOT NULL,
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyEmailUsage_pkey" PRIMARY KEY ("date")
);

-- CreateTable
CREATE TABLE "MissedReason" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "prayer" "PrayerName" NOT NULL,
    "reason" "PrayerReason" NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MissedReason_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComebackGoal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "stage" INTEGER NOT NULL DEFAULT 1,
    "targetPrayers" TEXT NOT NULL,
    "targetDays" INTEGER NOT NULL DEFAULT 3,
    "startDate" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ComebackGoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QadaPlan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fajr" INTEGER NOT NULL DEFAULT 0,
    "dhuhr" INTEGER NOT NULL DEFAULT 0,
    "asr" INTEGER NOT NULL DEFAULT 0,
    "maghrib" INTEGER NOT NULL DEFAULT 0,
    "isha" INTEGER NOT NULL DEFAULT 0,
    "dailyTarget" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QadaPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExcusedPeriod_userId_startDate_idx" ON "ExcusedPeriod"("userId", "startDate");

-- CreateIndex
CREATE INDEX "NotificationLog_userId_date_idx" ON "NotificationLog"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationLog_userId_date_prayer_type_key" ON "NotificationLog"("userId", "date", "prayer", "type");

-- CreateIndex
CREATE UNIQUE INDEX "PrayerActionToken_tokenHash_key" ON "PrayerActionToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PrayerActionToken_userId_date_idx" ON "PrayerActionToken"("userId", "date");

-- CreateIndex
CREATE INDEX "MissedReason_userId_date_idx" ON "MissedReason"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "MissedReason_userId_date_prayer_key" ON "MissedReason"("userId", "date", "prayer");

-- CreateIndex
CREATE UNIQUE INDEX "ComebackGoal_userId_key" ON "ComebackGoal"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "QadaPlan_userId_key" ON "QadaPlan"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "User_unsubscribeTokenHash_key" ON "User"("unsubscribeTokenHash");

-- AddForeignKey
ALTER TABLE "ExcusedPeriod" ADD CONSTRAINT "ExcusedPeriod_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationLog" ADD CONSTRAINT "NotificationLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrayerActionToken" ADD CONSTRAINT "PrayerActionToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MissedReason" ADD CONSTRAINT "MissedReason_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComebackGoal" ADD CONSTRAINT "ComebackGoal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QadaPlan" ADD CONSTRAINT "QadaPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

