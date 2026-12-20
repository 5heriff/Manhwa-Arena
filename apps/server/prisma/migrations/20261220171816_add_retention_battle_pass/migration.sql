-- AlterTable
ALTER TABLE "User" ADD COLUMN     "claimedLeagueIds" JSONB NOT NULL DEFAULT '[]';

-- CreateTable
CREATE TABLE "DailyQuest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "questType" TEXT NOT NULL,
    "targetValue" INTEGER NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "rewardGold" INTEGER NOT NULL,
    "rewardPassXp" INTEGER NOT NULL,
    "claimed" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyQuest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeasonPassProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "seasonId" TEXT NOT NULL DEFAULT 'season_1',
    "xp" INTEGER NOT NULL DEFAULT 0,
    "isPremium" BOOLEAN NOT NULL DEFAULT false,
    "claimedFreeTiers" JSONB NOT NULL DEFAULT '[]',
    "claimedPremiumTiers" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeasonPassProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DailyQuest_userId_expiresAt_idx" ON "DailyQuest"("userId", "expiresAt");

-- CreateIndex
CREATE INDEX "DailyQuest_userId_claimed_idx" ON "DailyQuest"("userId", "claimed");

-- CreateIndex
CREATE INDEX "SeasonPassProgress_userId_idx" ON "SeasonPassProgress"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SeasonPassProgress_userId_seasonId_key" ON "SeasonPassProgress"("userId", "seasonId");

-- AddForeignKey
ALTER TABLE "DailyQuest" ADD CONSTRAINT "DailyQuest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeasonPassProgress" ADD CONSTRAINT "SeasonPassProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
