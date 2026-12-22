import { describe, expect, it, vi } from 'vitest';
import {
  LEAGUES,
  SEASON_PASS_CATALOG,
  getLeagueForTrophies,
  getNextLeague,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import type {
  IWalletProvider,
  WalletBalance,
  WalletOperationResult,
} from '../../adapters/wallet/IWalletProvider.js';
import { BattlePassService, buildSeasonPassProgressDTO } from '../BattlePassService.js';
import type { EconomyService } from '../EconomyService.js';
import { LeagueService, buildLeagueStatus } from '../LeagueService.js';
import { QuestService, getEndOfUtcDay, pickDailyQuests } from '../QuestService.js';

function createMockWallet() {
  const balances = new Map<string, { gold: number; crystals: number }>([
    ['ext_1', { gold: 500, crystals: 200 }],
  ]);
  const seenKeys = new Set<string>();

  const wallet: IWalletProvider = {
    providerName: 'mock_test',
    getBalance: vi.fn(async (externalUserId): Promise<WalletBalance> => {
      const b = balances.get(externalUserId) ?? { gold: 0, crystals: 0 };
      return {
        externalUserId,
        gold: b.gold,
        crystals: b.crystals,
        tomanMock: 0,
      };
    }),
    credit: vi.fn(async (req): Promise<WalletOperationResult> => {
      if (seenKeys.has(req.idempotencyKey)) {
        const b = balances.get(req.externalUserId) ?? { gold: 0, crystals: 0 };
        return {
          transactionId: `tx_${req.idempotencyKey}`,
          idempotencyKey: req.idempotencyKey,
          currency: req.currency,
          amount: req.amount,
          balanceAfter: req.currency === 'crystals' ? b.crystals : b.gold,
          replayed: true,
        };
      }
      seenKeys.add(req.idempotencyKey);
      const b = balances.get(req.externalUserId) ?? { gold: 0, crystals: 0 };
      if (req.currency === 'crystals') b.crystals += req.amount;
      if (req.currency === 'gold') b.gold += req.amount;
      balances.set(req.externalUserId, b);
      return {
        transactionId: `tx_${req.idempotencyKey}`,
        idempotencyKey: req.idempotencyKey,
        currency: req.currency,
        amount: req.amount,
        balanceAfter: req.currency === 'crystals' ? b.crystals : b.gold,
        replayed: false,
      };
    }),
    debit: vi.fn(async (req): Promise<WalletOperationResult> => {
      if (seenKeys.has(req.idempotencyKey)) {
        const b = balances.get(req.externalUserId) ?? { gold: 0, crystals: 0 };
        return {
          transactionId: `tx_${req.idempotencyKey}`,
          idempotencyKey: req.idempotencyKey,
          currency: req.currency,
          amount: req.amount,
          balanceAfter: req.currency === 'crystals' ? b.crystals : b.gold,
          replayed: true,
        };
      }
      const b = balances.get(req.externalUserId) ?? { gold: 0, crystals: 0 };
      if (req.currency === 'crystals') {
        if (b.crystals < req.amount) throw new Error('INSUFFICIENT_CRYSTALS');
        b.crystals -= req.amount;
      }
      if (req.currency === 'gold') {
        if (b.gold < req.amount) throw new Error('INSUFFICIENT_GOLD');
        b.gold -= req.amount;
      }
      seenKeys.add(req.idempotencyKey);
      balances.set(req.externalUserId, b);
      return {
        transactionId: `tx_${req.idempotencyKey}`,
        idempotencyKey: req.idempotencyKey,
        currency: req.currency,
        amount: req.amount,
        balanceAfter: req.currency === 'crystals' ? b.crystals : b.gold,
        replayed: false,
      };
    }),
  };

  return { wallet, balances };
}

function createInMemoryState(initialTrophies = 0) {
  const user = {
    id: 'u1',
    externalId: 'ext_1',
    username: 'JinWoo',
    trophies: initialTrophies,
    claimedLeagueIds: [] as string[],
  };
  let quests: Array<{
    id: string;
    userId: string;
    questType: string;
    targetValue: number;
    progress: number;
    rewardGold: number;
    rewardPassXp: number;
    claimed: boolean;
    expiresAt: Date;
    createdAt: Date;
  }> = [];
  let passRow: {
    id: string;
    userId: string;
    seasonId: string;
    xp: number;
    isPremium: boolean;
    claimedFreeTiers: number[];
    claimedPremiumTiers: number[];
  } | null = null;

  let qSeq = 1;
  const prisma = {
    user: {
      findUnique: vi.fn(async () => ({ ...user })),
      update: vi.fn(async ({ data }: { data: Partial<typeof user> }) => {
        if (data.claimedLeagueIds !== undefined) {
          user.claimedLeagueIds = [...(data.claimedLeagueIds as string[])];
        }
        if (data.trophies !== undefined) user.trophies = data.trophies;
        return { ...user };
      }),
      findMany: vi.fn(async () => [{ id: user.id, username: user.username, trophies: user.trophies }]),
      count: vi.fn(async () => 1),
    },
    dailyQuest: {
      findMany: vi.fn(async ({ where }: { where: { expiresAt?: { gt: Date }; claimed?: boolean } }) =>
        quests.filter((q) => {
          if (where.expiresAt?.gt && q.expiresAt <= where.expiresAt.gt) return false;
          if (where.claimed !== undefined && q.claimed !== where.claimed) return false;
          return true;
        }),
      ),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        quests.find((q) => q.id === where.id) ?? null,
      ),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { id: string } }) => {
        const found = quests.find((q) => q.id === where.id);
        if (!found) throw new Error('NOT_FOUND');
        return found;
      }),
      createMany: vi.fn(async ({ data }: { data: Array<Record<string, unknown>> }) => {
        for (const item of data) {
          quests.push({
            id: `q_${qSeq++}`,
            userId: item.userId as string,
            questType: item.questType as string,
            targetValue: item.targetValue as number,
            progress: item.progress as number,
            rewardGold: item.rewardGold as number,
            rewardPassXp: item.rewardPassXp as number,
            claimed: item.claimed as boolean,
            expiresAt: item.expiresAt as Date,
            createdAt: new Date(),
          });
        }
        return { count: data.length };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: { progress?: number; claimed?: boolean } }) => {
        const q = quests.find((item) => item.id === where.id);
        if (!q) throw new Error('NOT_FOUND');
        if (data.progress !== undefined) q.progress = data.progress;
        if (data.claimed !== undefined) q.claimed = data.claimed;
        return q;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { id: string; claimed?: boolean }; data: { claimed: boolean } }) => {
        const q = quests.find(
          (item) => item.id === where.id && (where.claimed === undefined || item.claimed === where.claimed),
        );
        if (!q) return { count: 0 };
        q.claimed = data.claimed;
        return { count: 1 };
      }),
    },
    seasonPassProgress: {
      upsert: vi.fn(async ({ create }: { create: NonNullable<typeof passRow> }) => {
        if (!passRow) {
          passRow = {
            id: 'bp_1',
            userId: create.userId,
            seasonId: create.seasonId,
            xp: create.xp,
            isPremium: create.isPremium,
            claimedFreeTiers: [...create.claimedFreeTiers],
            claimedPremiumTiers: [...create.claimedPremiumTiers],
          };
        }
        return { ...passRow };
      }),
      update: vi.fn(async ({ data }: { data: Partial<NonNullable<typeof passRow>> }) => {
        if (!passRow) throw new Error('NO_ROW');
        if (data.xp !== undefined) passRow.xp = data.xp;
        if (data.isPremium !== undefined) passRow.isPremium = data.isPremium;
        if (data.claimedFreeTiers !== undefined) passRow.claimedFreeTiers = [...data.claimedFreeTiers];
        if (data.claimedPremiumTiers !== undefined) {
          passRow.claimedPremiumTiers = [...data.claimedPremiumTiers];
        }
        return { ...passRow };
      }),
    },
  } as unknown as PrismaClient;

  const economyMock = {
    getUserProfile: vi.fn(async () => ({
      id: user.id,
      externalId: user.externalId,
      username: user.username,
      trophies: user.trophies,
      gold: 500,
      crystals: 200,
      chestCycleIndex: 0,
      totalMatchesPlayed: 5,
      pveMaxStageUnlocked: 1,
      characters: [],
      deck: [],
      chests: [],
      activeSynergy: null,
      teamLevelSum: 3,
    })),
    grantInstantChest: vi.fn(async (_uid, chestType) => ({
      chestType,
      goldEarned: 200,
      crystalsSpent: 0,
      cards: [],
    })),
    grantCardDrop: vi.fn(async (_uid, characterId, rarity, cards) => ({
      characterId,
      rarity,
      cardsAdded: cards,
      isNewUnlock: false,
      newLevel: 1,
      totalCards: cards,
    })),
  } as unknown as EconomyService;

  return { prisma, user, economyMock, getQuests: () => quests };
}

describe('League system & LeagueService', () => {
  it('maps trophy thresholds accurately across all 5 leagues', () => {
    expect(LEAGUES).toHaveLength(5);
    expect(getLeagueForTrophies(0).id).toBe('rank_e');
    expect(getLeagueForTrophies(199).id).toBe('rank_e');
    expect(getLeagueForTrophies(200).id).toBe('rank_c');
    expect(getLeagueForTrophies(500).id).toBe('rank_a');
    expect(getLeagueForTrophies(1000).id).toBe('rank_s');
    expect(getLeagueForTrophies(2000).id).toBe('shadow_king');
    expect(getNextLeague(2500)).toBeNull();
  });

  it('builds league status with claimable rewards only for reached unclaimed leagues', () => {
    const status = buildLeagueStatus(550, ['rank_c']);
    expect(status.currentLeague.id).toBe('rank_a');
    expect(status.claimableCount).toBe(1);
    expect(status.leagues.find((l) => l.league.id === 'rank_c')?.claimed).toBe(true);
    expect(status.leagues.find((l) => l.league.id === 'rank_a')?.canClaim).toBe(true);
    expect(status.leagues.find((l) => l.league.id === 'rank_s')?.canClaim).toBe(false);
  });

  it('grants league promotion reward once and rejects duplicate claims', async () => {
    const { prisma, economyMock } = createInMemoryState(250);
    const { wallet, balances } = createMockWallet();
    const service = new LeagueService(prisma, wallet, economyMock);

    const res = await service.claimLeagueReward('u1', 'rank_c', 'lk_1');
    expect(res.goldEarned).toBe(300);
    expect(res.crystalsEarned).toBe(10);
    expect(balances.get('ext_1')).toEqual({ gold: 800, crystals: 210 });

    await expect(service.claimLeagueReward('u1', 'rank_c', 'lk_2')).rejects.toThrow(
      'LEAGUE_REWARD_ALREADY_CLAIMED',
    );
    await expect(service.claimLeagueReward('u1', 'rank_a', 'lk_3')).rejects.toThrow(
      'LEAGUE_NOT_REACHED',
    );
  });
});

describe('Daily quests & QuestService', () => {
  it('picks 3 unique balanced daily quests totaling 240..300 gold and computes end of UTC day', () => {
    const picked = pickDailyQuests(3);
    expect(picked).toHaveLength(3);
    expect(new Set(picked.map((q) => q.questType)).size).toBe(3);

    const totalGold = picked.reduce((sum, q) => sum + q.rewardGold, 0);
    expect(totalGold).toBeGreaterThanOrEqual(240);
    expect(totalGold).toBeLessThanOrEqual(300);

    const end = getEndOfUtcDay(new Date('2026-12-20T15:30:00.000Z'));
    expect(end.toISOString()).toBe('2026-12-21T00:00:00.000Z');
  });

  it('tracks match stats, card upgrade, grants gold + BattlePass XP, and blocks double-claim', async () => {
    const { prisma, economyMock, getQuests } = createInMemoryState(100);
    const { wallet, balances } = createMockWallet();
    const bp = new BattlePassService(prisma, wallet, economyMock);
    const qs = new QuestService(prisma, wallet, bp, economyMock);

    const initial = await qs.getDailyQuests('u1');
    expect(initial.quests).toHaveLength(3);

    // Simulate match stats + card upgrade enough to progress quests
    await qs.recordMatchStats('u1', {
      won: true,
      mode: 'pve',
      ultimatesCast: 5,
      damageDealt: 5000,
    });
    await qs.recordMatchStats('u1', {
      won: true,
      mode: 'pvp',
      ultimatesCast: 2,
      damageDealt: 1000,
    });
    await qs.recordCardUpgrade('u1');

    const completable = getQuests().find((q) => q.progress >= q.targetValue);
    expect(completable).toBeDefined();

    const claimed = await qs.claimQuest('u1', completable!.id, 'qclaim_1');
    expect(claimed.goldEarned).toBe(completable!.rewardGold);
    expect(claimed.passXpEarned).toBe(completable!.rewardPassXp);
    expect(claimed.battlePassProgress.xp).toBe(completable!.rewardPassXp);
    expect(balances.get('ext_1')!.gold).toBe(500 + completable!.rewardGold);

    await expect(qs.claimQuest('u1', completable!.id, 'qclaim_2')).rejects.toThrow(
      'QUEST_ALREADY_CLAIMED',
    );
  });
});

describe('BattlePassService', () => {
  it('computes 20 tiers from season_pass.json and unlocks free/premium tracks properly', () => {
    expect(SEASON_PASS_CATALOG.tiers).toHaveLength(20);
    const freeOnly = buildSeasonPassProgressDTO({
      xp: 250,
      isPremium: false,
      claimedFreeRaw: [1],
      claimedPremiumRaw: [],
    });
    expect(freeOnly.currentTier).toBe(2);
    expect(freeOnly.xpIntoCurrentTier).toBe(50);
    expect(freeOnly.tiers[0]!.freeStatus).toBe('claimed');
    expect(freeOnly.tiers[1]!.freeStatus).toBe('claimable');
    expect(freeOnly.tiers[1]!.premiumStatus).toBe('locked');
    expect(freeOnly.claimableCount).toBe(1);
  });

  it('prevents premium claim without pass, purchases premium, and prevents double-claim', async () => {
    const { prisma, economyMock } = createInMemoryState(0);
    const { wallet, balances } = createMockWallet();
    const bp = new BattlePassService(prisma, wallet, economyMock);

    await bp.addXp('u1', 150);

    await expect(bp.claimTierReward('u1', 1, 'premium')).rejects.toThrow('PASS_PREMIUM_REQUIRED');

    const freeClaim = await bp.claimTierReward('u1', 1, 'free', 'bp_f1');
    expect(freeClaim.result.goldEarned).toBe(100);
    await expect(bp.claimTierReward('u1', 1, 'free', 'bp_f2')).rejects.toThrow(
      'PASS_REWARD_ALREADY_CLAIMED',
    );

    const purchased = await bp.purchasePremium('u1', 'bp_buy_1');
    expect(purchased.progress.isPremium).toBe(true);
    expect(balances.get('ext_1')!.crystals).toBe(200 - SEASON_PASS_CATALOG.premiumCostCrystals);

    const premClaim = await bp.claimTierReward('u1', 1, 'premium', 'bp_p1');
    expect(premClaim.result.crystalsEarned).toBe(15);
    await expect(bp.claimTierReward('u1', 1, 'premium', 'bp_p2')).rejects.toThrow(
      'PASS_REWARD_ALREADY_CLAIMED',
    );
  });
});
