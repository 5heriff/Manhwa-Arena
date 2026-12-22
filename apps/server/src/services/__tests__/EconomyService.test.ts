import { describe, expect, it, vi } from 'vitest';
import {
  CHARACTER_BY_ID,
  CHEST_CYCLE_LENGTH,
  CHEST_DURATIONS_SEC,
  MATCH_REWARDS,
  PVE_STAGE_BY_NUMBER,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import type {
  IWalletProvider,
  WalletBalance,
  WalletOperationResult,
} from '../../adapters/wallet/IWalletProvider.js';
import {
  CHEST_CYCLE,
  EconomyService,
  calculateInstantOpenCrystalCost,
  computeChestRemainingSec,
  generateChestLoot,
  getChestTypeForCycleIndex,
  getUpgradeRequirement,
} from '../EconomyService.js';

describe('EconomyService pure mechanics', () => {
  it('defines a 50-chest cycle with guaranteed legendary at win #50 (index 49)', () => {
    expect(CHEST_CYCLE).toHaveLength(CHEST_CYCLE_LENGTH);
    expect(getChestTypeForCycleIndex(49)).toBe('legendary');
    expect(getChestTypeForCycleIndex(99)).toBe('legendary');
    expect(CHEST_CYCLE.includes('silver')).toBe(true);
    expect(CHEST_CYCLE.includes('gold')).toBe(true);
    expect(CHEST_CYCLE.includes('epic')).toBe(true);
  });

  it('uses exact durations for silver/gold/epic chests', () => {
    expect(CHEST_DURATIONS_SEC.silver).toBe(2 * 3600);
    expect(CHEST_DURATIONS_SEC.gold).toBe(6 * 3600);
    expect(CHEST_DURATIONS_SEC.epic).toBe(12 * 3600);
  });

  it('enforces stepped upgrade requirements (lv2:50..lv6:2200) up to max level 12 and blocks above max', () => {
    expect(getUpgradeRequirement('common', 1)).toEqual({ cards: 2, gold: 50 });
    expect(getUpgradeRequirement('common', 2)).toEqual({ cards: 4, gold: 150 });
    expect(getUpgradeRequirement('common', 3)).toEqual({ cards: 6, gold: 400 });
    expect(getUpgradeRequirement('common', 4)).toEqual({ cards: 8, gold: 1000 });
    expect(getUpgradeRequirement('common', 5)).toEqual({ cards: 10, gold: 2200 });
    expect(getUpgradeRequirement('common', 12)).toBeNull();
    expect(getUpgradeRequirement('legendary', 7)).toEqual({ cards: 1, gold: 7000 });
    expect(getUpgradeRequirement('legendary', 12)).toBeNull();
  });

  it('computes chest countdown and marks ready when elapsed >= duration', () => {
    const now = 1_000_000;
    const locked = computeChestRemainingSec('locked', null, 7200, now);
    expect(locked).toEqual({ status: 'locked', remainingSec: 7200 });

    const halfway = computeChestRemainingSec('unlocking', new Date(now - 3600_000), 7200, now);
    expect(halfway).toEqual({ status: 'unlocking', remainingSec: 3600 });

    const ready = computeChestRemainingSec('unlocking', new Date(now - 7201_000), 7200, now);
    expect(ready).toEqual({ status: 'ready', remainingSec: 0 });
  });

  it('calculates instant open crystal cost cleanly', () => {
    expect(calculateInstantOpenCrystalCost('silver', 0)).toBe(0);
    expect(calculateInstantOpenCrystalCost('silver', 60)).toBe(1);
    expect(calculateInstantOpenCrystalCost('silver', 7200)).toBe(12);
    expect(calculateInstantOpenCrystalCost('gold', 21600)).toBe(30);
    expect(calculateInstantOpenCrystalCost('epic', 43200)).toBe(55);
  });

  it('generates valid chest loot referencing only characters from characters.json', () => {
    const loot = generateChestLoot('legendary', () => 0.1);
    expect(loot.gold).toBeGreaterThanOrEqual(750);
    expect(loot.drops.some((d) => d.rarity === 'legendary')).toBe(true);
    for (const drop of loot.drops) {
      expect(CHARACTER_BY_ID.has(drop.characterId)).toBe(true);
      expect(drop.cards).toBeGreaterThan(0);
    }
  });
});

describe('EconomyService PvP daily gold cap', () => {
  it('grants +25 gold for up to 12 PvP wins per UTC day, 0 gold after cap, and 0 gold on loss', async () => {
    const user = {
      id: 'u1',
      externalId: 'ext_1',
      username: 'JinWoo',
      trophies: 100,
      gold: 500,
      crystals: 100,
      chestCycleIndex: 0,
      totalMatchesPlayed: 0,
      pveMaxStageUnlocked: 1,
      pvpGoldWinsToday: 0,
      pvpGoldLastResetDate: null as string | null,
      chests: [{ slotIndex: 0 }, { slotIndex: 1 }, { slotIndex: 2 }, { slotIndex: 3 }],
    };

    const matchLogs = new Set<string>();
    const prisma = {
      matchLog: {
        findUnique: vi.fn(async ({ where }: { where: { matchId: string } }) =>
          matchLogs.has(where.matchId) ? { matchId: where.matchId } : null,
        ),
        create: vi.fn(async ({ data }: { data: { matchId: string } }) => {
          matchLogs.add(data.matchId);
          return data;
        }),
      },
      user: {
        findUnique: vi.fn(async () => ({ ...user, chests: [...user.chests] })),
        update: vi.fn(async ({ data }: { data: Partial<typeof user> }) => {
          Object.assign(user, data);
          return { ...user };
        }),
      },
    } as unknown as PrismaClient;

    const wallet: IWalletProvider = {
      providerName: 'mock_test',
      getBalance: vi.fn(async (externalUserId): Promise<WalletBalance> => ({
        externalUserId,
        gold: user.gold,
        crystals: user.crystals,
        tomanMock: 0,
      })),
      credit: vi.fn(async (req): Promise<WalletOperationResult> => {
        if (req.currency === 'gold') user.gold += req.amount;
        return {
          transactionId: `tx_${req.idempotencyKey}`,
          idempotencyKey: req.idempotencyKey,
          currency: req.currency,
          amount: req.amount,
          balanceAfter: user.gold,
          replayed: false,
        };
      }),
      debit: vi.fn(async (): Promise<WalletOperationResult> => {
        throw new Error('NOT_USED');
      }),
    };

    const economy = new EconomyService(prisma, wallet);
    const day1 = new Date('2026-12-20T12:00:00.000Z');
    const day2 = new Date('2026-12-21T01:00:00.000Z');

    // Loss gives 0 gold
    const loss = await economy.recordMatchResult({
      matchId: 'm_loss',
      mode: 'pvp',
      winnerSide: 'p2',
      turns: 5,
      p1UserId: 'u1',
      p1Name: 'JinWoo',
      p2Name: 'Rival',
      now: day1,
    });
    expect(loss.p1Reward?.goldEarned).toBe(0);
    expect(user.gold).toBe(500);

    // First 12 wins each give +25 gold
    for (let i = 1; i <= MATCH_REWARDS.dailyPvpWinGoldCap; i++) {
      const res = await economy.recordMatchResult({
        matchId: `m_win_${i}`,
        mode: 'pvp',
        winnerSide: 'p1',
        turns: 4,
        p1UserId: 'u1',
        p1Name: 'JinWoo',
        p2Name: 'Rival',
        now: day1,
      });
      expect(res.p1Reward?.goldEarned).toBe(25);
      expect(res.p1Reward?.pvpGoldCapReached).toBe(false);
    }
    expect(user.gold).toBe(500 + 12 * 25);

    // 13th win on same day gives 0 gold, still gives trophies
    const trophiesBefore = user.trophies;
    const capped = await economy.recordMatchResult({
      matchId: 'm_win_13',
      mode: 'pvp',
      winnerSide: 'p1',
      turns: 4,
      p1UserId: 'u1',
      p1Name: 'JinWoo',
      p2Name: 'Rival',
      now: day1,
    });
    expect(capped.p1Reward?.goldEarned).toBe(0);
    expect(capped.p1Reward?.pvpGoldCapReached).toBe(true);
    expect(capped.p1Reward?.trophyDelta).toBe(MATCH_REWARDS.winTrophies);
    expect(user.trophies).toBe(trophiesBefore + MATCH_REWARDS.winTrophies);

    // Next UTC day resets the daily PvP gold cap
    const nextDayWin = await economy.recordMatchResult({
      matchId: 'm_day2_win_1',
      mode: 'pvp',
      winnerSide: 'p1',
      turns: 4,
      p1UserId: 'u1',
      p1Name: 'JinWoo',
      p2Name: 'Rival',
      now: day2,
    });
    expect(nextDayWin.p1Reward?.goldEarned).toBe(25);
    expect(nextDayWin.p1Reward?.pvpGoldCapReached).toBe(false);
  });
});

describe('EconomyService PvE first-clear-only rewards', () => {
  it('awards stage gold, crystals, and chest only on first clear and grants nothing on repeat clears', async () => {
    const stage1 = PVE_STAGE_BY_NUMBER.get(1)!;
    const user = {
      id: 'u1',
      externalId: 'ext_1',
      username: 'JinWoo',
      trophies: 100,
      gold: 500,
      crystals: 100,
      chestCycleIndex: 0,
      totalMatchesPlayed: 0,
      pveMaxStageUnlocked: 1,
      claimedPveStages: [] as number[],
      pvpGoldWinsToday: 0,
      pvpGoldLastResetDate: null as string | null,
      chests: [] as Array<{ slotIndex: number; chestType?: string }>,
    };

    const matchLogs = new Set<string>();
    const prisma = {
      matchLog: {
        findUnique: vi.fn(async ({ where }: { where: { matchId: string } }) =>
          matchLogs.has(where.matchId) ? { matchId: where.matchId } : null,
        ),
        create: vi.fn(async ({ data }: { data: { matchId: string } }) => {
          matchLogs.add(data.matchId);
          return data;
        }),
      },
      userChest: {
        create: vi.fn(async ({ data }: { data: { slotIndex: number; chestType: string } }) => {
          user.chests.push({ slotIndex: data.slotIndex, chestType: data.chestType });
          return data;
        }),
      },
      user: {
        findUnique: vi.fn(async () => ({
          ...user,
          claimedPveStages: [...user.claimedPveStages],
          chests: [...user.chests],
        })),
        update: vi.fn(async ({ data }: { data: Partial<typeof user> }) => {
          Object.assign(user, data);
          return { ...user };
        }),
      },
    } as unknown as PrismaClient;

    const wallet: IWalletProvider = {
      providerName: 'mock_test',
      getBalance: vi.fn(async (externalUserId): Promise<WalletBalance> => ({
        externalUserId,
        gold: user.gold,
        crystals: user.crystals,
        tomanMock: 0,
      })),
      credit: vi.fn(async (req): Promise<WalletOperationResult> => {
        if (req.currency === 'gold') user.gold += req.amount;
        if (req.currency === 'crystals') user.crystals += req.amount;
        return {
          transactionId: `tx_${req.idempotencyKey}`,
          idempotencyKey: req.idempotencyKey,
          currency: req.currency,
          amount: req.amount,
          balanceAfter: req.currency === 'crystals' ? user.crystals : user.gold,
          replayed: false,
        };
      }),
      debit: vi.fn(async (): Promise<WalletOperationResult> => {
        throw new Error('NOT_USED');
      }),
    };

    const economy = new EconomyService(prisma, wallet);

    // First clear grants full stage rewards and records stage 1
    const first = await economy.recordMatchResult({
      matchId: 'pve_s1_first',
      mode: 'pve',
      winnerSide: 'p1',
      turns: 4,
      pveStage: 1,
      p1UserId: 'u1',
      p1Name: 'JinWoo',
      p2Name: 'Boss',
    });

    expect(first.p1Reward?.pveFirstClear).toBe(true);
    expect(first.p1Reward?.goldEarned).toBe(stage1.rewards.gold);
    expect(first.p1Reward?.crystalsEarned).toBe(stage1.rewards.crystals ?? 0);
    expect(user.claimedPveStages).toEqual([1]);
    expect(user.gold).toBe(500 + stage1.rewards.gold);
    expect(user.crystals).toBe(100 + (stage1.rewards.crystals ?? 0));
    const chestsAfterFirst = user.chests.length;

    // Repeat clear grants 0 gold, 0 crystals, and no extra chest
    const repeat = await economy.recordMatchResult({
      matchId: 'pve_s1_repeat',
      mode: 'pve',
      winnerSide: 'p1',
      turns: 4,
      pveStage: 1,
      p1UserId: 'u1',
      p1Name: 'JinWoo',
      p2Name: 'Boss',
    });

    expect(repeat.p1Reward?.pveFirstClear).toBe(false);
    expect(repeat.p1Reward?.goldEarned).toBe(0);
    expect(repeat.p1Reward?.crystalsEarned).toBe(0);
    expect(repeat.p1Reward?.chestAwarded).toBeNull();
    expect(user.claimedPveStages).toEqual([1]);
    expect(user.gold).toBe(500 + stage1.rewards.gold);
    expect(user.crystals).toBe(100 + (stage1.rewards.crystals ?? 0));
    expect(user.chests.length).toBe(chestsAfterFirst);
  });
});

describe('EconomyService anti win-trading early forfeit penalty', () => {
  it('awards trophies but withholds chest, daily PvP gold, and win streak on early low-damage forfeit', async () => {
    const user = {
      id: 'u1',
      externalId: 'ext_1',
      username: 'Winner',
      trophies: 100,
      peakTrophies: 100,
      currentWinStreak: 2,
      bestWinStreak: 2,
      highestPveStage: 0,
      gold: 500,
      crystals: 100,
      chestCycleIndex: 0,
      totalMatchesPlayed: 5,
      pveMaxStageUnlocked: 1,
      claimedPveStages: [] as number[],
      pvpGoldWinsToday: 0,
      pvpGoldLastResetDate: null as string | null,
      chests: [] as Array<{ slotIndex: number; chestType?: string }>,
    };

    const matchLogs = new Set<string>();
    const prisma = {
      matchLog: {
        findUnique: vi.fn(async ({ where }: { where: { matchId: string } }) =>
          matchLogs.has(where.matchId) ? { matchId: where.matchId } : null,
        ),
        create: vi.fn(async ({ data }: { data: { matchId: string } }) => {
          matchLogs.add(data.matchId);
          return data;
        }),
      },
      userChest: {
        create: vi.fn(async ({ data }: { data: { slotIndex: number; chestType: string } }) => {
          user.chests.push({ slotIndex: data.slotIndex, chestType: data.chestType });
          return data;
        }),
      },
      user: {
        findUnique: vi.fn(async () => ({ ...user, chests: [...user.chests] })),
        update: vi.fn(async ({ data }: { data: Partial<typeof user> }) => {
          Object.assign(user, data);
          return { ...user };
        }),
      },
    } as unknown as PrismaClient;

    const wallet: IWalletProvider = {
      providerName: 'mock_test',
      getBalance: vi.fn(async (externalUserId): Promise<WalletBalance> => ({
        externalUserId,
        gold: user.gold,
        crystals: user.crystals,
        tomanMock: 0,
      })),
      credit: vi.fn(async (req): Promise<WalletOperationResult> => {
        if (req.currency === 'gold') user.gold += req.amount;
        return {
          transactionId: `tx_${req.idempotencyKey}`,
          idempotencyKey: req.idempotencyKey,
          currency: req.currency,
          amount: req.amount,
          balanceAfter: user.gold,
          replayed: false,
        };
      }),
      debit: vi.fn(async (): Promise<WalletOperationResult> => {
        throw new Error('NOT_USED');
      }),
    };

    const economy = new EconomyService(prisma, wallet);

    const res = await economy.recordMatchResult({
      matchId: 'pvp_early_ff',
      mode: 'pvp',
      winnerSide: 'p1',
      turns: 2,
      endedByForfeit: true,
      winnerDamageDealt: 120,
      p1UserId: 'u1',
      p1Name: 'Winner',
      p2Name: 'Quitter',
    });

    expect(res.p1Reward?.earlyForfeitPenalty).toBe(true);
    expect(res.p1Reward?.trophyDelta).toBeGreaterThan(0);
    expect(res.p1Reward?.goldEarned).toBe(0);
    expect(res.p1Reward?.chestAwarded).toBeNull();
    expect(user.chests).toHaveLength(0);
    expect(user.pvpGoldWinsToday).toBe(0);
    expect(user.currentWinStreak).toBe(2);
    expect(user.bestWinStreak).toBe(2);
  });
});

describe('EconomyService anti-leaver abandonedPenalty', () => {
  it('gives abandoned loser 0 gold and abandonedPenalty: true while awarding winner normally', async () => {
    const users = new Map<string, Record<string, unknown>>([
      [
        'u_winner',
        {
          id: 'u_winner',
          externalId: 'ext_w',
          username: 'Winner',
          trophies: 200,
          peakTrophies: 200,
          currentWinStreak: 1,
          bestWinStreak: 3,
          highestPveStage: 0,
          gold: 500,
          crystals: 100,
          chestCycleIndex: 0,
          totalMatchesPlayed: 5,
          pveMaxStageUnlocked: 1,
          claimedPveStages: [] as number[],
          pvpGoldWinsToday: 0,
          pvpGoldLastResetDate: null as string | null,
          chests: [{ slotIndex: 0 }, { slotIndex: 1 }, { slotIndex: 2 }, { slotIndex: 3 }],
        },
      ],
      [
        'u_leaver',
        {
          id: 'u_leaver',
          externalId: 'ext_l',
          username: 'Leaver',
          trophies: 200,
          peakTrophies: 200,
          currentWinStreak: 4,
          bestWinStreak: 4,
          highestPveStage: 0,
          gold: 500,
          crystals: 100,
          chestCycleIndex: 0,
          totalMatchesPlayed: 5,
          pveMaxStageUnlocked: 1,
          claimedPveStages: [] as number[],
          pvpGoldWinsToday: 0,
          pvpGoldLastResetDate: null as string | null,
          chests: [{ slotIndex: 0 }, { slotIndex: 1 }, { slotIndex: 2 }, { slotIndex: 3 }],
        },
      ],
    ]);

    const matchLogs = new Set<string>();
    const prisma = {
      matchLog: {
        findUnique: vi.fn(async ({ where }: { where: { matchId: string } }) =>
          matchLogs.has(where.matchId) ? { matchId: where.matchId } : null,
        ),
        create: vi.fn(async ({ data }: { data: { matchId: string } }) => {
          matchLogs.add(data.matchId);
          return data;
        }),
      },
      user: {
        findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
          const u = users.get(where.id);
          return u ? { ...u, chests: [...(u.chests as Array<{ slotIndex: number }>)] } : null;
        }),
        update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const u = users.get(where.id)!;
          Object.assign(u, data);
          return { ...u };
        }),
      },
    } as unknown as PrismaClient;

    const wallet: IWalletProvider = {
      providerName: 'mock_test',
      getBalance: vi.fn(async (externalUserId): Promise<WalletBalance> => ({
        externalUserId,
        gold: 500,
        crystals: 100,
        tomanMock: 0,
      })),
      credit: vi.fn(async (req): Promise<WalletOperationResult> => {
        const u = [...users.values()].find((x) => x.externalId === req.externalUserId)!;
        if (req.currency === 'gold') u.gold = Number(u.gold) + req.amount;
        return {
          transactionId: `tx_${req.idempotencyKey}`,
          idempotencyKey: req.idempotencyKey,
          currency: req.currency,
          amount: req.amount,
          balanceAfter: Number(u.gold),
          replayed: false,
        };
      }),
      debit: vi.fn(async (): Promise<WalletOperationResult> => {
        throw new Error('NOT_USED');
      }),
    };

    const economy = new EconomyService(prisma, wallet);

    const res = await economy.recordMatchResult({
      matchId: 'pvp_abandon_1',
      mode: 'pvp',
      winnerSide: 'p1',
      turns: 6,
      endedByForfeit: true,
      endReason: 'forfeit',
      abandonedSide: 'p2',
      winnerDamageDealt: 1200,
      p1UserId: 'u_winner',
      p2UserId: 'u_leaver',
      p1Name: 'Winner',
      p2Name: 'Leaver',
    });

    expect(res.p1Reward?.abandonedPenalty).toBeUndefined();
    expect(res.p1Reward?.goldEarned).toBe(MATCH_REWARDS.winGold);
    expect(res.p1Reward?.trophyDelta).toBe(MATCH_REWARDS.winTrophies);

    expect(res.p2Reward?.abandonedPenalty).toBe(true);
    expect(res.p2Reward?.goldEarned).toBe(0);
    expect(res.p2Reward?.trophyDelta).toBe(MATCH_REWARDS.lossTrophies);
    expect(users.get('u_leaver')?.currentWinStreak).toBe(0);
    expect(users.get('u_leaver')?.gold).toBe(500);
  });
});
