import { describe, expect, it, vi } from 'vitest';
import { AVATAR_FRAMES, STICKERS } from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import { MockAdProvider } from '../../adapters/ads/MockAdProvider.js';
import type {
  IWalletProvider,
  WalletBalance,
  WalletOperationResult,
} from '../../adapters/wallet/IWalletProvider.js';
import { AdRewardService, DEFAULT_REWARDED_ADS_CONFIG } from '../AdRewardService.js';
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

function createInMemoryPrisma(ownedCharacterIds: string[] = ['han_yoojin', 'jin_taekyung']) {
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
    updatedAt: new Date('2026-12-20T00:00:00.000Z'),
  };
  const cosmetics = new Set<string>();
  const configs = new Map<string, unknown>();

  const prisma = {
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    user: {
      findUnique: vi.fn(async () => ({ ...user })),
      update: vi.fn(async ({ data }: { data: Partial<typeof user> }) => {
        Object.assign(user, data, { updatedAt: new Date(user.updatedAt.getTime() + 1) });
        return { ...user };
      }),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: {
            id?: string;
            updatedAt?: Date;
            adLastResetDate?: string;
            adViewsToday?: { lt?: number };
            OR?: Array<{ adLastResetDate?: null | { not?: string } }>;
            AND?: Array<{
              OR?: Array<{ lastAdWatchedAt?: null | { lte?: Date } }>;
            }>;
          };
          data: Omit<Partial<typeof user>, 'adViewsToday'> & {
            adViewsToday?: number | { increment: number };
          };
        }) => {
          if (where.updatedAt && where.updatedAt.getTime() !== user.updatedAt.getTime()) {
            return { count: 0 };
          }
          if (where.adLastResetDate !== undefined && user.adLastResetDate !== where.adLastResetDate) {
            return { count: 0 };
          }
          if (
            where.adViewsToday &&
            typeof where.adViewsToday === 'object' &&
            typeof where.adViewsToday.lt === 'number' &&
            !(user.adViewsToday < where.adViewsToday.lt)
          ) {
            return { count: 0 };
          }
          if (where.OR) {
            const orMatch = where.OR.some((cond) => {
              if (cond.adLastResetDate === null) return user.adLastResetDate === null;
              if (cond.adLastResetDate && typeof cond.adLastResetDate === 'object' && 'not' in cond.adLastResetDate) {
                return user.adLastResetDate !== cond.adLastResetDate.not;
              }
              return true;
            });
            if (!orMatch) return { count: 0 };
          }
          if (where.AND) {
            const andMatch = where.AND.every((clause) => {
              if (!clause.OR) return true;
              return clause.OR.some((cond) => {
                if (cond.lastAdWatchedAt === null) return user.lastAdWatchedAt === null;
                if (cond.lastAdWatchedAt && 'lte' in cond.lastAdWatchedAt && cond.lastAdWatchedAt.lte) {
                  return user.lastAdWatchedAt !== null && user.lastAdWatchedAt.getTime() <= cond.lastAdWatchedAt.lte.getTime();
                }
                return false;
              });
            });
            if (!andMatch) return { count: 0 };
          }
          const nextData: Partial<typeof user> = { ...data } as Partial<typeof user>;
          if (
            data.adViewsToday &&
            typeof data.adViewsToday === 'object' &&
            'increment' in data.adViewsToday
          ) {
            nextData.adViewsToday = user.adViewsToday + data.adViewsToday.increment;
          }
          Object.assign(user, nextData, { updatedAt: new Date(user.updatedAt.getTime() + 1) });
          return { count: 1 };
        },
      ),
    },
    userCharacter: {
      findMany: vi.fn(async () => ownedCharacterIds.map((characterId) => ({ characterId }))),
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
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        configs.has(where.id) ? configs.get(where.id) : null,
      ),
      upsert: vi.fn(
        async ({
          where,
          create,
          update,
        }: {
          where: { id: string };
          create: Record<string, unknown>;
          update: Record<string, unknown>;
        }) => {
          const existing = (configs.get(where.id) as Record<string, unknown> | undefined) ?? null;
          const next = existing
            ? { ...existing, ...update, updatedAt: new Date() }
            : { id: where.id, ...create, updatedAt: new Date() };
          configs.set(where.id, next);
          return next;
        },
      ),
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
  it('prices all paid cosmetics strictly in crystals between 80 and 250', () => {
    const paidCosmetics = [...AVATAR_FRAMES, ...STICKERS].filter((c) => !c.unlockedByDefault);
    expect(paidCosmetics.length).toBeGreaterThan(0);
    for (const item of paidCosmetics) {
      expect(item.priceCrystals).toBeGreaterThanOrEqual(80);
      expect(item.priceCrystals).toBeLessThanOrEqual(250);
    }
  });

  it('purchases cosmetic once, blocks duplicate purchase, and allows equipping owned frame', async () => {
    const { prisma, user, economyMock } = createInMemoryPrisma();
    const { wallet, balances } = createMockWallet();
    const shop = new ShopService(prisma, wallet, economyMock);

    await expect(shop.equipFrame('u1', 'frame_shadow_purple')).rejects.toThrow('COSMETIC_NOT_OWNED');

    const bought = await shop.purchaseCosmetic('u1', 'frame_shadow_purple', 'k1');
    expect(bought.cosmetics.ownedCosmeticIds).toContain('frame_shadow_purple');
    expect(balances.crystals).toBe(110);

    await expect(shop.purchaseCosmetic('u1', 'frame_shadow_purple', 'k2')).rejects.toThrow(
      'COSMETIC_ALREADY_OWNED',
    );

    const equipped = await shop.equipFrame('u1', 'frame_shadow_purple');
    expect(equipped.cosmetics.equippedFrameId).toBe('frame_shadow_purple');
    expect(user.equippedFrameId).toBe('frame_shadow_purple');
  });

  it('generates deterministic 4-slot daily offers, enforces slot rules, and blocks double-claim', async () => {
    const owned = ['han_yoojin', 'jin_taekyung'];
    const { prisma, economyMock } = createInMemoryPrisma(owned);
    const { wallet } = createMockWallet();
    const shop = new ShopService(prisma, wallet, economyMock);

    const day1Morning = new Date('2026-12-20T08:00:00.000Z');
    const day1Evening = new Date('2026-12-20T22:00:00.000Z');
    const day2 = new Date('2026-12-21T10:00:00.000Z');

    const offersFirst = await shop.getDailyOffers('u1', day1Morning);
    const offersSecond = await shop.getDailyOffers('u1', day1Evening);
    expect(offersFirst.offers).toEqual(offersSecond.offers);
    expect(offersFirst.offers).toHaveLength(4);

    const [slot0, slot1, slot2, slot3] = offersFirst.offers;
    expect(slot0!.kind).toBe('free_gift');
    expect(slot0!.costCurrency).toBe('free');
    expect(slot0!.costAmount).toBe(0);
    if (slot0!.rewardGold) {
      expect(slot0!.rewardGold).toBe(45);
    } else {
      expect(slot0!.rewardCards).toBe(2);
      expect(slot0!.rewardRarity).toBe('common');
      expect(owned).toContain(slot0!.rewardCharacterId);
    }

    expect(slot1).toMatchObject({
      slotIndex: 1,
      costCurrency: 'gold',
      costAmount: 100,
      rewardCards: 4,
      rewardRarity: 'common',
    });
    expect(slot2).toMatchObject({
      slotIndex: 2,
      costCurrency: 'gold',
      costAmount: 160,
      rewardCards: 2,
      rewardRarity: 'rare',
    });
    expect(slot3).toMatchObject({
      slotIndex: 3,
      costCurrency: 'crystals',
      costAmount: 30,
      rewardCards: 1,
      rewardRarity: 'epic',
    });

    // Ensure slot 3 is always priced at 30 crystals across different users and dates
    for (const seedUser of ['u_a', 'u_b', 'u_c', 'u_d']) {
      for (const seedDate of ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23']) {
        const generated = generateDailyOffersForDate(seedUser, seedDate, [], owned);
        expect(generated[3]!.costCurrency).toBe('crystals');
        expect(generated[3]!.costAmount).toBe(30);
        expect(generated[3]!.rewardRarity).toBe('epic');
        expect(generated[3]!.rewardCards).toBe(1);
      }
    }

    await shop.claimDailyOffer('u1', 0, 'do_1', day1Morning);
    await expect(shop.claimDailyOffer('u1', 0, 'do_2', day1Evening)).rejects.toThrow(
      'DAILY_OFFER_ALREADY_CLAIMED',
    );

    const offersDay2 = await shop.getDailyOffers('u1', day2);
    expect(offersDay2.dateKey).toBe('2026-12-21');
    expect(offersDay2.offers[0]!.claimed).toBe(false);

    // If user owns no common characters, slot 0 must fall back to 45 gold
    const noOwnedOffers = generateDailyOffersForDate('user_any', '2026-12-22', [1], []);
    expect(noOwnedOffers[0]!.rewardGold).toBe(45);
    expect(noOwnedOffers[0]!.rewardCharacterId).toBeUndefined();
    expect(noOwnedOffers[1]!.claimed).toBe(true);
  });
});

describe('AdRewardService & SystemConfig live toggle', () => {
  it('enforces default 3/day cap, 600s cooldown, and 80 gold reward', async () => {
    expect(DEFAULT_REWARDED_ADS_CONFIG.dailyLimit).toBe(3);
    expect(DEFAULT_REWARDED_ADS_CONFIG.cooldownSec).toBe(600);
    expect(DEFAULT_REWARDED_ADS_CONFIG.freeGoldReward).toBe(80);

    const { prisma, economyMock } = createInMemoryPrisma();
    const { wallet, balances } = createMockWallet();
    const adProvider = new MockAdProvider({ durationSec: 0 });
    const ads = new AdRewardService(prisma, adProvider, wallet, economyMock);

    const t0 = new Date('2026-12-20T10:00:00.000Z');
    const t1TooSoon = new Date('2026-12-20T10:05:00.000Z');
    const t1Valid = new Date('2026-12-20T10:10:01.000Z');
    const t2Valid = new Date('2026-12-20T10:21:00.000Z');
    const t3Valid = new Date('2026-12-20T10:32:00.000Z');

    const w1 = await ads.startAd('u1', 'free_gold', undefined, t0);
    const d1 = await ads.completeAd('u1', w1.token, t0);
    expect(d1.goldEarned).toBe(80);
    expect(balances.gold).toBe(580);
    expect(d1.adStatus.remainingToday).toBe(2);

    await expect(ads.startAd('u1', 'free_gold', undefined, t1TooSoon)).rejects.toThrow(
      'AD_COOLDOWN_ACTIVE',
    );

    const w2 = await ads.startAd('u1', 'free_gold', undefined, t1Valid);
    await ads.completeAd('u1', w2.token, t1Valid);

    const w3 = await ads.startAd('u1', 'free_gold', undefined, t2Valid);
    const d3 = await ads.completeAd('u1', w3.token, t2Valid);
    expect(d3.adStatus.remainingToday).toBe(0);

    await expect(ads.startAd('u1', 'free_gold', undefined, t3Valid)).rejects.toThrow(
      'AD_DAILY_LIMIT_REACHED',
    );
  });

  it('blocks ad rewards when disabled via SystemConfig', async () => {
    const { prisma, economyMock } = createInMemoryPrisma();
    const { wallet } = createMockWallet();
    const adProvider = new MockAdProvider({ durationSec: 0 });
    const ads = new AdRewardService(prisma, adProvider, wallet, economyMock);

    await ads.updateConfig({ enabled: false });
    await expect(ads.startAd('u1', 'free_gold')).rejects.toThrow('ADS_DISABLED');
  });

  it('prevents double reward on concurrent completeAd calls and invalidates old token on new startAd', async () => {
    const { prisma, economyMock } = createInMemoryPrisma();
    const { wallet, balances } = createMockWallet();
    const adProvider = new MockAdProvider({ durationSec: 0 });
    const ads = new AdRewardService(prisma, adProvider, wallet, economyMock);

    const t0 = new Date('2026-12-20T12:00:00.000Z');
    const w1 = await ads.startAd('u1', 'free_gold', undefined, t0);
    // شروع تبلیغ جدید باید توکن قبلی را باطل کند
    const w2 = await ads.startAd('u1', 'free_gold', undefined, t0);
    await expect(ads.completeAd('u1', w1.token, t0)).rejects.toThrow('AD_TOKEN_ALREADY_USED');

    // اجرای هم‌زمان Promise.all روی یک توکن فقط ۱ بار باید جایزه بدهد
    const results = await Promise.allSettled([
      ads.completeAd('u1', w2.token, t0),
      ads.completeAd('u1', w2.token, t0),
      ads.completeAd('u1', w2.token, t0),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(2);
    expect(balances.gold).toBe(580);
  });
});
