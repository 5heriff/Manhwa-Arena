import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { MockAdProvider } from '../../adapters/ads/MockAdProvider.js';
import type {
  IWalletProvider,
  WalletBalance,
  WalletOperationResult,
} from '../../adapters/wallet/IWalletProvider.js';
import { AdRewardService } from '../AdRewardService.js';
import type { EconomyService } from '../EconomyService.js';
import { ShopService, generateDailyOffersForDate } from '../ShopService.js';

function createMockWallet() {
  const balances = { gold: 500, crystals: 200 };
  const wallet: IWalletProvider = {
    providerName: 'mock_test',
    getBalance: vi.fn(async (externalUserId): Promise<WalletBalance> => ({
      externalUserId,
      gold: balances.gold,
      crystals: balances.crystals,
      tomanMock: 0,
    })),
    credit: vi.fn(async (req): Promise<WalletOperationResult> => {
      if (req.currency === 'gold') balances.gold += req.amount;
      if (req.currency === 'crystals') balances.crystals += req.amount;
      return {
        transactionId: `tx_${req.idempotencyKey}`,
        idempotencyKey: req.idempotencyKey,
        currency: req.currency,
        amount: req.amount,
        balanceAfter: req.currency === 'gold' ? balances.gold : balances.crystals,
        replayed: false,
      };
    }),
    debit: vi.fn(async (req): Promise<WalletOperationResult> => {
      if (req.currency === 'crystals') {
        if (balances.crystals < req.amount) throw new Error('INSUFFICIENT_CRYSTALS');
        balances.crystals -= req.amount;
      }
      if (req.currency === 'gold') {
        if (balances.gold < req.amount) throw new Error('INSUFFICIENT_GOLD');
        balances.gold -= req.amount;
      }
      return {
        transactionId: `tx_${req.idempotencyKey}`,
        idempotencyKey: req.idempotencyKey,
        currency: req.currency,
        amount: req.amount,
        balanceAfter: req.currency === 'gold' ? balances.gold : balances.crystals,
        replayed: false,
      };
    }),
  };
  return { wallet, balances };
}

function createInMemoryPrisma() {
  const user = {
    id: 'u1',
    externalId: 'ext_1',
    username: 'JinWoo',
    trophies: 100,
    gold: 500,
    crystals: 200,
    equippedFrameId: 'frame_default',
    equippedStickerIds: ['arise', 'smile', 'taunt', 'shock', 'respect', 'gg'],
    dailyOfferSeed: null as string | null,
    claimedDailyOfferSlots: [] as number[],
    adViewsToday: 0,
    adLastResetDate: null as string | null,
    lastAdWatchedAt: null as Date | null,
  };
  const cosmetics = new Set<string>();
  const configs = new Map<string, unknown>();

  const prisma = {
    user: {
      findUnique: vi.fn(async () => ({ ...user })),
      update: vi.fn(async ({ data }: { data: Partial<typeof user> }) => {
        Object.assign(user, data);
        return { ...user };
      }),
    },
    userCosmetic: {
      findMany: vi.fn(async () => Array.from(cosmetics).map((id) => ({ cosmeticId: id }))),
      findUnique: vi.fn(async ({ where }: { where: { userId_cosmeticId: { cosmeticId: string } } }) =>
        cosmetics.has(where.userId_cosmeticId.cosmeticId)
          ? { id: 'c1', cosmeticId: where.userId_cosmeticId.cosmeticId }
          : null,
      ),
      create: vi.fn(async ({ data }: { data: { cosmeticId: string } }) => {
        cosmetics.add(data.cosmeticId);
        return data;
      }),
    },
    systemConfig: {
      findUnique: vi.fn(async ({ where }: { where: { key: string } }) =>
        configs.has(where.key) ? { key: where.key, value: configs.get(where.key) } : null,
      ),
      upsert: vi.fn(async ({ where, create, update }: { where: { key: string }; create: { value: unknown }; update: { value: unknown } }) => {
        configs.set(where.key, configs.has(where.key) ? update.value : create.value);
        return { key: where.key, value: configs.get(where.key) };
      }),
    },
    userChest: {
      findUnique: vi.fn(async () => null),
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
      equippedFrameId: user.equippedFrameId,
      equippedStickerIds: user.equippedStickerIds,
      characters: [],
      deck: [],
      chests: [],
      activeSynergy: null,
      teamLevelSum: 3,
    })),
    grantCardDrop: vi.fn(async () => ({
      characterId: 'han_yoojin',
      rarity: 'common',
      cardsAdded: 2,
      isNewUnlock: false,
      newLevel: 1,
      totalCards: 2,
    })),
  } as unknown as EconomyService;

  return { prisma, user, economyMock };
}

describe('ShopService & Cosmetics', () => {
  it('purchases cosmetic once, blocks duplicate purchase, and allows equipping owned frame', async () => {
    const { prisma, user, economyMock } = createInMemoryPrisma();
    const { wallet, balances } = createMockWallet();
    const shop = new ShopService(prisma, wallet, economyMock);

    await expect(shop.equipFrame('u1', 'frame_shadow_purple')).rejects.toThrow('COSMETIC_NOT_OWNED');

    const bought = await shop.purchaseCosmetic('u1', 'frame_shadow_purple', 'k1');
    expect(bought.cosmetics.ownedCosmeticIds).toContain('frame_shadow_purple');
    expect(balances.crystals).toBe(155);

    await expect(shop.purchaseCosmetic('u1', 'frame_shadow_purple', 'k2')).rejects.toThrow(
      'COSMETIC_ALREADY_OWNED',
    );

    const equipped = await shop.equipFrame('u1', 'frame_shadow_purple');
    expect(equipped.cosmetics.equippedFrameId).toBe('frame_shadow_purple');
    expect(user.equippedFrameId).toBe('frame_shadow_purple');
  });

  it('generates 3 daily offers and resets claimed slots on a new UTC date', async () => {
    const { prisma, economyMock } = createInMemoryPrisma();
    const { wallet } = createMockWallet();
    const shop = new ShopService(prisma, wallet, economyMock);

    const day1 = new Date('2026-12-20T10:00:00.000Z');
    const day2 = new Date('2026-12-21T10:00:00.000Z');

    const offersDay1 = await shop.getDailyOffers('u1', day1);
    expect(offersDay1.offers).toHaveLength(3);
    expect(offersDay1.offers[0]!.kind).toBe('free_gift');

    await shop.claimDailyOffer('u1', 0, 'do_1', day1);
    await expect(shop.claimDailyOffer('u1', 0, 'do_2', day1)).rejects.toThrow(
      'DAILY_OFFER_ALREADY_CLAIMED',
    );

    const offersDay2 = await shop.getDailyOffers('u1', day2);
    expect(offersDay2.dateKey).toBe('2026-12-21');
    expect(offersDay2.offers[0]!.claimed).toBe(false);

    const generated = generateDailyOffersForDate('u1', '2026-12-22', [1]);
    expect(generated[1]!.claimed).toBe(true);
  });
});

describe('AdRewardService & SystemConfig live toggle', () => {
  it('blocks ad rewards when disabled via SystemConfig and grants gold when enabled', async () => {
    const { prisma, economyMock } = createInMemoryPrisma();
    const { wallet, balances } = createMockWallet();
    const adProvider = new MockAdProvider({ durationSec: 0 });
    const ads = new AdRewardService(prisma, adProvider, wallet, economyMock);

    await ads.updateConfig({ enabled: false });
    await expect(ads.startAd('u1', 'free_gold')).rejects.toThrow('ADS_DISABLED');

    await ads.updateConfig({ enabled: true, dailyLimit: 2, cooldownSec: 0, freeGoldReward: 120 });
    const watch = await ads.startAd('u1', 'free_gold');
    const done = await ads.completeAd('u1', watch.token);
    expect(done.goldEarned).toBe(120);
    expect(balances.gold).toBe(620);
    expect(done.adStatus.remainingToday).toBe(1);
  });
});
