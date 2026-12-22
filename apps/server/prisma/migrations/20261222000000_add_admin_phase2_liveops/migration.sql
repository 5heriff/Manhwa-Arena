-- AlterTable
ALTER TABLE "SystemConfig"
ADD COLUMN "battlePassXpMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1,
ADD COLUMN "pvpWinGoldMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1,
ADD COLUMN "maintenanceScheduledAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "GlobalGift" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "gold" INTEGER NOT NULL DEFAULT 0,
    "crystals" INTEGER NOT NULL DEFAULT 0,
    "targetScope" TEXT NOT NULL DEFAULT 'ALL',
    "createdByAdminId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GlobalGift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserGiftClaim" (
    "id" TEXT NOT NULL,
    "giftId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "claimedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserGiftClaim_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GlobalGift_expiresAt_idx" ON "GlobalGift"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserGiftClaim_giftId_userId_key" ON "UserGiftClaim"("giftId", "userId");

-- CreateIndex
CREATE INDEX "UserGiftClaim_userId_idx" ON "UserGiftClaim"("userId");

-- AddForeignKey
ALTER TABLE "UserGiftClaim" ADD CONSTRAINT "UserGiftClaim_giftId_fkey" FOREIGN KEY ("giftId") REFERENCES "GlobalGift"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserGiftClaim" ADD CONSTRAINT "UserGiftClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
