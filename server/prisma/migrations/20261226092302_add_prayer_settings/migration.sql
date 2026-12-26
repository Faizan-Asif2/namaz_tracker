-- AlterTable
ALTER TABLE "User" ADD COLUMN     "asrSchool" TEXT,
ADD COLUMN     "calculationMethod" TEXT,
ADD COLUMN     "ishaEndPreference" TEXT NOT NULL DEFAULT 'midnight';
