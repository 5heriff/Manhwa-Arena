-- AlterTable
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "shadowMutedUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "SystemConfig"
  ADD COLUMN IF NOT EXISTS "customBlockedWords" JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS "customAllowedWords" JSONB NOT NULL DEFAULT '[]';

-- CreateTable
CREATE TABLE IF NOT EXISTS "DirectMessage" (
    "id" TEXT NOT NULL,
    "pairKey" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "receiverId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'TEXT',
    "content" TEXT NOT NULL,
    "stickerId" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DirectMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ChatReport" (
    "id" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "roomId" TEXT,
    "messageId" TEXT NOT NULL,
    "messageContent" TEXT NOT NULL,
    "contextMessages" JSONB NOT NULL DEFAULT '[]',
    "reporterUserId" TEXT NOT NULL,
    "reportedUserId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "resolvedByAdminId" TEXT,
    "resolutionAction" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "DirectMessage_pairKey_createdAt_idx" ON "DirectMessage"("pairKey", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "DirectMessage_receiverId_readAt_idx" ON "DirectMessage"("receiverId", "readAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ChatReport_status_createdAt_idx" ON "ChatReport"("status", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ChatReport_reportedUserId_idx" ON "ChatReport"("reportedUserId");

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DirectMessage_senderId_fkey') THEN
    ALTER TABLE "DirectMessage" ADD CONSTRAINT "DirectMessage_senderId_fkey"
      FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'DirectMessage_receiverId_fkey') THEN
    ALTER TABLE "DirectMessage" ADD CONSTRAINT "DirectMessage_receiverId_fkey"
      FOREIGN KEY ("receiverId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
