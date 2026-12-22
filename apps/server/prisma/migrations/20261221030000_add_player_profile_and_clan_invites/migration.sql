-- AlterTable
ALTER TABLE "User"
  ADD COLUMN "playerTag" TEXT,
  ADD COLUMN "bio" TEXT,
  ADD COLUMN "avatarHeroId" TEXT,
  ADD COLUMN "showcaseHeroId" TEXT,
  ADD COLUMN "peakTrophies" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "bestWinStreak" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "currentWinStreak" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "highestPveStage" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "tournamentBestWins" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "tournamentChampionships" INTEGER NOT NULL DEFAULT 0;

-- Backfill unique readable 4-char uppercase playerTag for existing users
DO $$
DECLARE
  r RECORD;
  alphabet CONSTANT TEXT := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  alpha_len CONSTANT INT := 32;
  candidate TEXT;
  attempts INT;
BEGIN
  FOR r IN SELECT "id" FROM "User" WHERE "playerTag" IS NULL ORDER BY "createdAt" ASC LOOP
    attempts := 0;
    LOOP
      attempts := attempts + 1;
      candidate :=
        substr(alphabet, floor(random() * alpha_len)::int + 1, 1) ||
        substr(alphabet, floor(random() * alpha_len)::int + 1, 1) ||
        substr(alphabet, floor(random() * alpha_len)::int + 1, 1) ||
        substr(alphabet, floor(random() * alpha_len)::int + 1, 1);
      EXIT WHEN NOT EXISTS (SELECT 1 FROM "User" WHERE "playerTag" = candidate);
      IF attempts > 1000 THEN
        RAISE EXCEPTION 'Could not generate unique playerTag after 1000 attempts';
      END IF;
    END LOOP;
    UPDATE "User"
    SET "playerTag" = candidate,
        "peakTrophies" = GREATEST("peakTrophies", "trophies"),
        "highestPveStage" = GREATEST("highestPveStage", GREATEST(0, "pveMaxStageUnlocked" - 1))
    WHERE "id" = r."id";
  END LOOP;
END $$;

-- Enforce NOT NULL and UNIQUE on playerTag
ALTER TABLE "User" ALTER COLUMN "playerTag" SET NOT NULL;
CREATE UNIQUE INDEX "User_playerTag_key" ON "User"("playerTag");

-- CreateTable
CREATE TABLE "ClanInvite" (
    "id" TEXT NOT NULL,
    "clanId" TEXT NOT NULL,
    "inviterId" TEXT NOT NULL,
    "inviteeId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClanInvite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClanInvite_inviteeId_status_idx" ON "ClanInvite"("inviteeId", "status");

-- CreateIndex
CREATE INDEX "ClanInvite_clanId_idx" ON "ClanInvite"("clanId");

-- CreateIndex
CREATE UNIQUE INDEX "ClanInvite_clanId_inviteeId_key" ON "ClanInvite"("clanId", "inviteeId");

-- AddForeignKey
ALTER TABLE "ClanInvite" ADD CONSTRAINT "ClanInvite_clanId_fkey" FOREIGN KEY ("clanId") REFERENCES "Clan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClanInvite" ADD CONSTRAINT "ClanInvite_inviterId_fkey" FOREIGN KEY ("inviterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClanInvite" ADD CONSTRAINT "ClanInvite_inviteeId_fkey" FOREIGN KEY ("inviteeId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
