-- AlterTable
ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "bannerId" TEXT NOT NULL DEFAULT 'banner_default',
  ADD COLUMN IF NOT EXISTS "titleId" TEXT NOT NULL DEFAULT 'title_rookie',
  ADD COLUMN IF NOT EXISTS "chatStyleId" TEXT NOT NULL DEFAULT 'chat_default',
  ADD COLUMN IF NOT EXISTS "finisherVfxId" TEXT NOT NULL DEFAULT 'vfx_default',
  ADD COLUMN IF NOT EXISTS "arenaThemeId" TEXT NOT NULL DEFAULT 'theme_default';
