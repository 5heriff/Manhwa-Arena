-- AlterTable
ALTER TABLE "User" ADD COLUMN     "adLastResetDate" TEXT,
ADD COLUMN     "adViewsToday" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "claimedDailyOfferSlots" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "dailyOfferSeed" TEXT,
ADD COLUMN     "equippedFrameId" TEXT NOT NULL DEFAULT 'frame_default',
ADD COLUMN     "equippedStickerIds" JSONB NOT NULL DEFAULT '["arise","smile","taunt","shock","respect","gg"]',
ADD COLUMN     "lastAdWatchedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "SystemConfig" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemConfig_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "UserCosmetic" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cosmeticId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserCosmetic_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UserCosmetic_userId_idx" ON "UserCosmetic"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "UserCosmetic_userId_cosmeticId_key" ON "UserCosmetic"("userId", "cosmeticId");

-- AddForeignKey
ALTER TABLE "UserCosmetic" ADD CONSTRAINT "UserCosmetic_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
