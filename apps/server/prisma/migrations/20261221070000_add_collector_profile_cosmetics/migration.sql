-- AlterTable
ALTER TABLE "User" ADD COLUMN     "collectorAvatarId" TEXT,
ADD COLUMN     "equippedBadges" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "profileSkinId" TEXT NOT NULL DEFAULT 'skin_default',
ADD COLUMN     "showcaseAuraId" TEXT NOT NULL DEFAULT 'aura_default';
