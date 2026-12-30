-- AlterTable
ALTER TABLE "Gym" ADD COLUMN     "isPlatform" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "monthlyFeePaise" INTEGER NOT NULL DEFAULT 150000,
ADD COLUMN     "onboardedAt" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "planTier" TEXT NOT NULL DEFAULT 'PILOT',
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'PILOT',
ADD COLUMN     "subscriptionEndsAt" TEXT,
ADD COLUMN     "supportNotes" TEXT;

-- CreateTable
CREATE TABLE "AuthToken" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AuthToken_tokenHash_key" ON "AuthToken"("tokenHash");

-- CreateIndex
CREATE INDEX "AuthToken_userId_type_idx" ON "AuthToken"("userId", "type");

-- CreateIndex
CREATE INDEX "AuthToken_gymId_type_idx" ON "AuthToken"("gymId", "type");

-- CreateIndex
CREATE INDEX "Gym_status_isPlatform_idx" ON "Gym"("status", "isPlatform");

-- AddForeignKey
ALTER TABLE "AuthToken" ADD CONSTRAINT "AuthToken_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuthToken" ADD CONSTRAINT "AuthToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

