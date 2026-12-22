-- AlterTable: Safely add missing User columns and align equippedStickerIds default
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "claimedPveStages" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS "pvpGoldWinsToday" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "pvpGoldLastResetDate" TEXT;

ALTER TABLE "User"
  ALTER COLUMN "equippedStickerIds" SET DEFAULT '["ez_win","smile","taunt","shock","respect","gg"]'::jsonb;

-- CreateIndex: Safely add missing senderId index on DirectMessage
CREATE INDEX IF NOT EXISTS "DirectMessage_senderId_idx" ON "DirectMessage"("senderId");
