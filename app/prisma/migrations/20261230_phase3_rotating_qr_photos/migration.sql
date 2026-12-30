-- AlterTable
ALTER TABLE "Member" ADD COLUMN     "photoPath" TEXT,
ADD COLUMN     "photoUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "qrSecret" TEXT NOT NULL DEFAULT '';

