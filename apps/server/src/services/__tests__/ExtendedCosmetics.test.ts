import { describe, expect, it, vi } from 'vitest';
import {
  ARENA_THEMES,
  BANNERS,
  CHAT_STYLES,
  FINISHER_VFXS,
  TITLES,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import type {
  IWalletProvider,
  WalletBalance,
  WalletOperationResult,
} from '../../adapters/wallet/IWalletProvider.js';
import type { EconomyService } from '../EconomyService.js';
import { MatchManager } from '../MatchManager.js';
import { ProfileService } from '../ProfileService.js';
import { ShopService } from '../ShopService.js';

function createCosmeticsTestEnv(initialCrystals = 1500, trophies = 100, tournamentBestWins = 0) {
  const user = {
    id: 'u1',
    externalId: 'ext_1',
    playerTag: 'ABCD',
    username: 'ShadowHunter',
    bio: null as string | null,
    avatarHeroId: null as string | null,
    showcaseHeroId: null as string | null,
    trophies,
    peakTrophies: trophies,
    bestWinStreak: 0,
    currentWinStreak: 0,
    highestPveStage: 0,
    tournamentBestWins,
    tournamentChampionships: 0,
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

  const ownedCosmetics = new Map<string, { id: string; userId: string; cosmeticId: string; category: string }>();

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
        characters: [],
        deck: [],
        clanMembership: null,
      })),
      update: vi.fn(async ({ data }: { data: Partial<typeof user> }) => {
        Object.assign(user, data);
        return { ...user };
      }),
    },
    userCosmetic: {
      findMany: vi.fn(async () => Array.from(ownedCosmetics.values())),
      findUnique: vi.fn(
        async ({ where }: { where: { userId_cosmeticId: { cosmeticId: string } } }) =>
          ownedCosmetics.get(where.userId_cosmeticId.cosmeticId) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: { userId: string; cosmeticId: string; category: string } }) => {
        const rec = { id: `uc_${data.cosmeticId}`, ...data };
        ownedCosmetics.set(data.cosmeticId, rec);
        return rec;
      }),
    },
    matchLog: {
      count: vi.fn(async () => 0),
    },
    clanMember: {
      findUnique: vi.fn(async () => null),
    },
    friendship: {
      findFirst: vi.fn(async () => null),
    },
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
      characters: [],
      deck: [],
      chests: [],
      activeSynergy: null,
      teamLevelSum: 3,
    })),
  } as unknown as EconomyService;

  const shop = new ShopService(prisma, wallet, economyMock);
  const profile = new ProfileService(prisma);

  return { user, shop, profile, wallet };
}

describe('Extended Cosmetics (Step 3)', () => {
  it('enforces tiered crystal-only pricing across all cosmetic categories', () => {
    const paidTitles = TITLES.filter((i) => !i.unlockedByDefault && i.priceCrystals > 0);
    expect(paidTitles.length).toBeGreaterThanOrEqual(4);
    for (const t of paidTitles) {
      expect(t.priceCrystals).toBeGreaterThanOrEqual(60);
      expect(t.priceCrystals).toBeLessThanOrEqual(120);
    }

    const weatherThemes = ARENA_THEMES.filter((i) => i.tier === 'weather' && !i.unlockedByDefault);
    expect(weatherThemes.length).toBe(3);
    for (const w of weatherThemes) {
      expect(w.priceCrystals).toBeGreaterThanOrEqual(140);
      expect(w.priceCrystals).toBeLessThanOrEqual(180);
      expect(w.weatherEffect).toBeTruthy();
    }

    const paidChats = CHAT_STYLES.filter((i) => !i.unlockedByDefault && i.priceCrystals > 0);
    expect(paidChats.length).toBe(4);
    for (const c of paidChats) {
      expect(c.priceCrystals).toBeGreaterThanOrEqual(160);
      expect(c.priceCrystals).toBeLessThanOrEqual(220);
    }

    const paidBanners = BANNERS.filter((i) => !i.unlockedByDefault && i.priceCrystals > 0);
    expect(paidBanners.length).toBe(4);
    for (const b of paidBanners) {
      expect(b.priceCrystals).toBeGreaterThanOrEqual(220);
      expect(b.priceCrystals).toBeLessThanOrEqual(300);
      expect(b.imageUrl).toMatch(/^\/assets\/cosmetics\/banners\/.+\.webp$/);
    }

    const paidVfxs = FINISHER_VFXS.filter((i) => !i.unlockedByDefault && i.priceCrystals > 0);
    expect(paidVfxs.length).toBe(4);
    for (const v of paidVfxs) {
      expect(v.priceCrystals).toBeGreaterThanOrEqual(280);
      expect(v.priceCrystals).toBeLessThanOrEqual(380);
    }

    const luxuryThemes = ARENA_THEMES.filter((i) => i.tier === 'luxury');
    expect(luxuryThemes.length).toBe(3);
    for (const l of luxuryThemes) {
      expect(l.priceCrystals).toBeGreaterThanOrEqual(380);
      expect(l.priceCrystals).toBeLessThanOrEqual(500);
      expect(l.backgroundImageUrl).toMatch(/^\/assets\/cosmetics\/arenas\/.+\.webp$/);
      expect(l.weatherEffect).toBeTruthy();
    }
  });

  it('syncs both players bannerId and finisherVfxId in PvP matches', () => {
    const manager = new MatchManager({
      onEvents: () => {},
    });

    const { match } = manager.createPvpMatch(
      {
        socketId: 's1',
        meta: {
          userId: 'p1',
          username: 'PlayerOne',
          trophies: 300,
          frameId: 'frame_shadow_purple',
          bannerId: 'banner_red_gate',
          titleId: 'title_s_rank',
          finisherVfxId: 'vfx_golden_slash',
          arenaThemeId: 'theme_stormy_altar',
        },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
      {
        socketId: 's2',
        meta: {
          userId: 'p2',
          username: 'PlayerTwo',
          trophies: 350,
          frameId: 'frame_dragon_flame',
          bannerId: 'banner_shadow_throne',
          titleId: 'title_shadow_lord',
          finisherVfxId: 'vfx_crimson_seal',
          arenaThemeId: 'theme_frozen_dungeon',
        },
        team: [
          { characterId: 'chung_myung', level: 1 },
          { characterId: 'arthur_leywin', level: 1 },
          { characterId: 'bai_xiaochun', level: 1 },
        ],
      },
    );

    expect(match.participants.p1.bannerId).toBe('banner_red_gate');
    expect(match.participants.p1.finisherVfxId).toBe('vfx_golden_slash');
    expect(match.participants.p2.bannerId).toBe('banner_shadow_throne');
    expect(match.participants.p2.finisherVfxId).toBe('vfx_crimson_seal');
    expect(match.participants.p2.titleId).toBe('title_shadow_lord');
    manager.cleanupMatch(match.matchId);
  });

  it('purchases and equips new cosmetics strictly with crystals', async () => {
    const { user, shop, profile } = createCosmeticsTestEnv(2000);

    await shop.purchaseCosmetic('u1', 'banner_red_gate', 'k1');
    await shop.purchaseCosmetic('u1', 'title_s_rank', 'k2');
    await shop.purchaseCosmetic('u1', 'chat_imperial_gold', 'k3');
    await shop.purchaseCosmetic('u1', 'vfx_golden_slash', 'k4');
    await shop.purchaseCosmetic('u1', 'theme_frozen_dungeon', 'k5');

    // Duplicate purchase must be rejected
    await expect(shop.purchaseCosmetic('u1', 'banner_red_gate', 'k1_dup')).rejects.toThrow(
      'COSMETIC_ALREADY_OWNED',
    );

    const updated = await profile.updateOwnProfile('u1', {
      bannerId: 'banner_red_gate',
      titleId: 'title_s_rank',
      chatStyleId: 'chat_imperial_gold',
      finisherVfxId: 'vfx_golden_slash',
      arenaThemeId: 'theme_frozen_dungeon',
    });

    expect(updated.bannerId).toBe('banner_red_gate');
    expect(updated.titleId).toBe('title_s_rank');
    expect(updated.chatStyleId).toBe('chat_imperial_gold');
    expect(updated.finisherVfxId).toBe('vfx_golden_slash');
    expect(updated.arenaThemeId).toBe('theme_frozen_dungeon');
    expect(user.crystals).toBeLessThan(2000);
  });

  it('blocks equipping locked or unowned cosmetics', async () => {
    const { profile } = createCosmeticsTestEnv(500, 100, 0);

    await expect(profile.updateOwnProfile('u1', { bannerId: 'banner_shadow_throne' })).rejects.toThrow(
      'COSMETIC_NOT_OWNED',
    );
    await expect(profile.updateOwnProfile('u1', { titleId: 'title_shadow_lord' })).rejects.toThrow(
      'COSMETIC_NOT_OWNED',
    );
    await expect(profile.updateOwnProfile('u1', { chatStyleId: 'chat_necromancer_violet' })).rejects.toThrow(
      'COSMETIC_NOT_OWNED',
    );
    await expect(profile.updateOwnProfile('u1', { finisherVfxId: 'vfx_crimson_seal' })).rejects.toThrow(
      'COSMETIC_NOT_OWNED',
    );
    await expect(profile.updateOwnProfile('u1', { arenaThemeId: 'theme_stormy_altar' })).rejects.toThrow(
      'COSMETIC_NOT_OWNED',
    );
    await expect(profile.updateOwnProfile('u1', { bannerId: 'banner_nonexistent' })).rejects.toThrow(
      'COSMETIC_NOT_FOUND',
    );
  });

  it('handles achievement-only free titles properly', async () => {
    const low = createCosmeticsTestEnv(500, 120, 0);
    await expect(low.shop.purchaseCosmetic('u1', 'title_arena_champion')).rejects.toThrow(
      'COSMETIC_UNLOCK_BY_ACHIEVEMENT_ONLY',
    );
    await expect(low.profile.updateOwnProfile('u1', { titleId: 'title_arena_champion' })).rejects.toThrow(
      'COSMETIC_NOT_OWNED',
    );

    const high = createCosmeticsTestEnv(500, 600, 3);
    const updated1 = await high.profile.updateOwnProfile('u1', { titleId: 'title_arena_champion' });
    expect(updated1.titleId).toBe('title_arena_champion');
    const updated2 = await high.profile.updateOwnProfile('u1', { titleId: 'title_tourney_victor' });
    expect(updated2.titleId).toBe('title_tourney_victor');
  });
});
