import { describe, expect, it, vi } from 'vitest';
import {
  COLLECTOR_AVATARS,
  PROFILE_BADGES,
  PROFILE_SKINS,
  SHOWCASE_AURAS,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import type {
  IWalletProvider,
  WalletBalance,
  WalletOperationResult,
} from '../../adapters/wallet/IWalletProvider.js';
import type { EconomyService } from '../EconomyService.js';
import { ProfileService } from '../ProfileService.js';
import { ShopService } from '../ShopService.js';

function createEnv(initialCrystals = 2000, tournamentChampionships = 0) {
  const user = {
    id: 'u1',
    externalId: 'ext_1',
    playerTag: 'WXYZ',
    username: 'CrystalHunter',
    bio: null as string | null,
    avatarHeroId: 'han_yoojin' as string | null,
    collectorAvatarId: null as string | null,
    showcaseHeroId: 'han_yoojin' as string | null,
    showcaseAuraId: 'aura_default',
    profileSkinId: 'skin_default',
    equippedBadges: [] as string[],
    trophies: 200,
    peakTrophies: 200,
    bestWinStreak: 0,
    currentWinStreak: 0,
    highestPveStage: 0,
    tournamentBestWins: 0,
    tournamentChampionships,
    gold: 500,
    crystals: initialCrystals,
    equippedFrameId: 'frame_default',
    equippedStickerIds: ['arise', 'smile', 'taunt', 'shock', 'respect', 'gg'],
    bannerId: 'banner_default',
    titleId: 'title_rookie',
    chatStyleId: 'chat_default',
    finisherVfxId: 'vfx_default',
    arenaThemeId: 'theme_default',
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
  };

  const ownedCosmetics = new Map<
    string,
    { id: string; userId: string; cosmeticId: string; category: string }
  >();

  const wallet: IWalletProvider = {
    providerName: 'mock_test',
    getBalance: vi.fn(async (externalUserId): Promise<WalletBalance> => ({
      externalUserId,
      gold: user.gold,
      crystals: user.crystals,
      tomanMock: 0,
    })),
    credit: vi.fn(async (req): Promise<WalletOperationResult> => {
      if (req.currency === 'crystals') user.crystals += req.amount;
      return {
        transactionId: `tx_${req.idempotencyKey}`,
        idempotencyKey: req.idempotencyKey,
        currency: req.currency,
        amount: req.amount,
        balanceAfter: user.crystals,
        replayed: false,
      };
    }),
    debit: vi.fn(async (req): Promise<WalletOperationResult> => {
      if (req.currency === 'crystals') {
        if (user.crystals < req.amount) throw new Error('INSUFFICIENT_CRYSTALS');
        user.crystals -= req.amount;
      }
      return {
        transactionId: `tx_${req.idempotencyKey}`,
        idempotencyKey: req.idempotencyKey,
        currency: req.currency,
        amount: req.amount,
        balanceAfter: user.crystals,
        replayed: false,
      };
    }),
  };

  const prisma = {
    user: {
      findUnique: vi.fn(async () => ({
        ...user,
        characters: [{ characterId: 'han_yoojin', level: 1 }],
        deck: [],
        clanMembership: null,
      })),
      update: vi.fn(async ({ data }: { data: Partial<typeof user> }) => {
        Object.assign(user, data);
        return { ...user };
      }),
    },
    userCharacter: {
      findUnique: vi.fn(async ({ where }: { where: { userId_characterId: { characterId: string } } }) =>
        where.userId_characterId.characterId === 'han_yoojin' ? { id: 'uc_1' } : null,
      ),
    },
    userCosmetic: {
      findMany: vi.fn(async () => Array.from(ownedCosmetics.values())),
      findUnique: vi.fn(
        async ({ where }: { where: { userId_cosmeticId: { cosmeticId: string } } }) =>
          ownedCosmetics.get(where.userId_cosmeticId.cosmeticId) ?? null,
      ),
      create: vi.fn(
        async ({ data }: { data: { userId: string; cosmeticId: string; category: string } }) => {
          const rec = { id: `uc_${data.cosmeticId}`, ...data };
          ownedCosmetics.set(data.cosmeticId, rec);
          return rec;
        },
      ),
    },
    matchLog: { count: vi.fn(async () => 0) },
    clanMember: { findUnique: vi.fn(async () => null) },
    friendship: { findFirst: vi.fn(async () => null) },
  } as unknown as PrismaClient;

  const economyMock = {
    getUserProfile: vi.fn(async () => ({
      id: user.id,
      externalId: user.externalId,
      username: user.username,
      trophies: user.trophies,
      gold: user.gold,
      crystals: user.crystals,
      chestCycleIndex: 0,
      totalMatchesPlayed: 0,
      pveMaxStageUnlocked: 1,
      isAdmin: false,
      equippedFrameId: user.equippedFrameId,
      equippedStickerIds: user.equippedStickerIds,
      bannerId: user.bannerId,
      titleId: user.titleId,
      chatStyleId: user.chatStyleId,
      finisherVfxId: user.finisherVfxId,
      arenaThemeId: user.arenaThemeId,
      collectorAvatarId: user.collectorAvatarId,
      showcaseAuraId: user.showcaseAuraId,
      profileSkinId: user.profileSkinId,
      equippedBadges: user.equippedBadges,
      characters: [],
      deck: [],
      chests: [],
      activeSynergy: null,
      teamLevelSum: 3,
    })),
  } as unknown as EconomyService;

  return {
    user,
    shop: new ShopService(prisma, wallet, economyMock),
    profile: new ProfileService(prisma),
  };
}

describe('Collector & Profile Cosmetics', () => {
  it('contains all 4 new crystal cosmetic categories with webp paths', () => {
    expect(COLLECTOR_AVATARS.length).toBe(4);
    for (const av of COLLECTOR_AVATARS) {
      expect(av.imageUrl).toMatch(/^\/assets\/cosmetics\/avatars\/.+\.webp$/);
      expect(av.priceCrystals).toBeGreaterThan(0);
    }
    expect(SHOWCASE_AURAS.filter((a) => !a.unlockedByDefault).length).toBe(4);
    expect(PROFILE_BADGES.length).toBe(4);
    expect(PROFILE_SKINS.filter((s) => !s.unlockedByDefault).length).toBe(4);
  });

  it('purchases & equips collector avatar and clears it when choosing hero avatar', async () => {
    const { user, shop, profile } = createEnv(1000, 0);

    await shop.purchaseCosmetic('u1', 'avatar_blade_spirit', 'k_av1');
    expect(user.crystals).toBe(860);

    const equipped = await profile.updateOwnProfile('u1', {
      collectorAvatarId: 'avatar_blade_spirit',
    });
    expect(equipped.collectorAvatarId).toBe('avatar_blade_spirit');

    // Selecting a hero avatar must clear collectorAvatarId
    const switchedToHero = await profile.updateOwnProfile('u1', {
      avatarHeroId: 'han_yoojin',
    });
    expect(switchedToHero.collectorAvatarId).toBeNull();
  });

  it('enforces max 3 equipped badges limit', async () => {
    const { shop, profile } = createEnv(2000, 1);

    await shop.purchaseCosmetic('u1', 'badge_lone_star', 'b1');
    await shop.purchaseCosmetic('u1', 'badge_moon_blade', 'b2');
    await shop.purchaseCosmetic('u1', 'badge_dragon_seal', 'b3');

    const ok = await profile.updateOwnProfile('u1', {
      equippedBadges: ['badge_lone_star', 'badge_moon_blade', 'badge_dragon_seal'],
    });
    expect(ok.equippedBadges).toHaveLength(3);

    await expect(
      profile.updateOwnProfile('u1', {
        equippedBadges: [
          'badge_lone_star',
          'badge_moon_blade',
          'badge_dragon_seal',
          'badge_tournament_king',
        ],
      }),
    ).rejects.toThrow('TOO_MANY_BADGES');
  });

  it('locks tournament king badge behind tournamentChampionships >= 1', async () => {
    const noChamp = createEnv(1000, 0);
    await expect(
      noChamp.shop.purchaseCosmetic('u1', 'badge_tournament_king', 'k_tk'),
    ).rejects.toThrow('COSMETIC_UNLOCK_BY_ACHIEVEMENT_ONLY');
    await expect(
      noChamp.profile.updateOwnProfile('u1', {
        equippedBadges: ['badge_tournament_king'],
      }),
    ).rejects.toThrow('COSMETIC_NOT_OWNED');

    const champ = createEnv(1000, 1);
    const updated = await champ.profile.updateOwnProfile('u1', {
      equippedBadges: ['badge_tournament_king'],
    });
    expect(updated.equippedBadges).toEqual(['badge_tournament_king']);
  });
});
