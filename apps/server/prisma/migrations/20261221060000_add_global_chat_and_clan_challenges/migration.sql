-- AlterTable
ALTER TABLE "User" ADD COLUMN "chatMutedUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Clan"
ADD COLUMN "pinnedMessage" TEXT,
ADD COLUMN "pinnedByUsername" TEXT,
ADD COLUMN "lastRecruitAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ClanMessage"
ADD COLUMN "challengeStatus" TEXT,
ADD COLUMN "challengeOpponentName" TEXT,
ADD COLUMN "challengeWinnerName" TEXT,
ADD COLUMN "challengeMatchId" TEXT;
