import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TOURNAMENT_REENTRY_CRYSTAL_COST,
  TOURNAMENT_STANDARD_LEVEL,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import type { IWalletProvider } from '../../adapters/wallet/IWalletProvider.js';
import type { BattlePassService } from '../BattlePassService.js';
import { EconomyService } from '../EconomyService.js';
import { MatchManager } from '../MatchManager.js';
import { TournamentMatchmakingService } from '../Matchmaking.js';
import { TournamentService } from '../TournamentService.js';

interface MemUser {
  id: string;
  externalId: string;
  username: string;
  trophies: number;
  gold: number;
  crystals: number;
  chestCycleIndex: number;
  totalMatchesPlayed: number;
  pveMaxStageUnlocked: number;
  claimedPveStages: number[];
  pvpGoldWinsToday: number;
  pvpGoldLastResetDate: string | null;
  equippedFrameId: string;
}

interface MemTournament {
  id: string;
  code: string;
  title: string;
  description: string;
  status: string;
  startsAt: Date;
  endsAt: Date;
  maxWins: number;
  maxLosses: number;
  reentryCrystalCost: number;
}

interface MemEntry {
  id: string;
  tournamentId: string;
  userId: string;
  currentWins: number;
  currentLosses: number;
  bestWins: number;
  status: string;
  attempts: number;
  claimedMilestones: number[];
  updatedAt: Date;
}

interface MemUserChar {
  userId: string;
  characterId: string;
  level: number;
  cardsCount: number;
}

function createTournamentTestEnv() {
  const users = new Map<string, MemUser>();
  const tournaments: MemTournament[] = [];
  const entries: MemEntry[] = [];
  const userChars = new Map<string, MemUserChar>();
  let passXp = 0;
  let seq = 1;

  const charKey = (uid: string, cid: string) => `${uid}::${cid}`;

  const addUser = (id: string, username: string, crystals = 100, trophies = 500) => {
    const u: MemUser = {
      id,
      externalId: `ext_${id}`,
      username,
      trophies,
      gold: 500,
      crystals,
      chestCycleIndex: 0,
      totalMatchesPlayed: 10,
      pveMaxStageUnlocked: 1,
      claimedPveStages: [],
      pvpGoldWinsToday: 0,
      pvpGoldLastResetDate: null,
      equippedFrameId: 'frame_default',
    };
    users.set(id, u);
    return u;
  };

  const prisma = {
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string } }) => {
        const u = where.id ? users.get(where.id) : undefined;
        if (!u) return null;
        return { ...u, chests: [] };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MemUser> }) => {
        const u = users.get(where.id);
        if (!u) throw new Error('USER_NOT_FOUND');
        Object.assign(u, data);
        return u;
      }),
    },
    tournament: {
      findFirst: vi.fn(async ({ where }: { where?: { status?: string; endsAt?: { gt?: Date } } }) => {
        return (
          tournaments.find(
            (t) =>
              (!where?.status || t.status === where.status) &&
              (!where?.endsAt?.gt || t.endsAt.getTime() > where.endsAt.gt.getTime()),
          ) ?? null
        );
      }),
      findUnique: vi.fn(async ({ where }: { where: { code?: string; id?: string } }) => {
        return (
          tournaments.find(
            (t) =>
              (where.code && t.code === where.code) || (where.id && t.id === where.id),
          ) ?? null
        );
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Partial<MemTournament> }) => {
          const t = tournaments.find((x) => x.id === where.id);
          if (!t) throw new Error('NOT_FOUND');
          Object.assign(t, data);
          return t;
        },
      ),
      updateMany: vi.fn(async () => ({ count: 0 })),
      create: vi.fn(async ({ data }: { data: Omit<MemTournament, 'id'> }) => {
        const t: MemTournament = { id: `t_${seq++}`, ...data };
        tournaments.push(t);
        return t;
      }),
    },
    tournamentEntry: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: {
            id?: string;
            tournamentId_userId?: { tournamentId: string; userId: string };
          };
        }) => {
          if (where.id) return entries.find((e) => e.id === where.id) ?? null;
          if (where.tournamentId_userId) {
            const { tournamentId, userId } = where.tournamentId_userId;
            return (
              entries.find(
                (e) => e.tournamentId === tournamentId && e.userId === userId,
              ) ?? null
            );
          }
          return null;
        },
      ),
      create: vi.fn(async ({ data }: { data: Omit<MemEntry, 'id' | 'updatedAt'> }) => {
        const e: MemEntry = {
          id: `e_${seq++}`,
          ...data,
          claimedMilestones: [...data.claimedMilestones],
          updatedAt: new Date(),
        };
        entries.push(e);
        return e;
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Partial<MemEntry> }) => {
          const e = entries.find((x) => x.id === where.id);
          if (!e) throw new Error('NOT_FOUND');
          Object.assign(e, data, { updatedAt: new Date(e.updatedAt.getTime() + 1) });
          return e;
        },
      ),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { id: string } }) => {
        const e = entries.find((x) => x.id === where.id);
        if (!e) throw new Error('NOT_FOUND');
        return e;
      }),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; status?: string; attempts?: number; updatedAt?: Date };
          data: Partial<MemEntry>;
        }) => {
          const e = entries.find((x) => x.id === where.id);
          if (!e) return { count: 0 };
          if (where.status !== undefined && e.status !== where.status) return { count: 0 };
          if (where.attempts !== undefined && e.attempts !== where.attempts) return { count: 0 };
          if (where.updatedAt && e.updatedAt.getTime() !== where.updatedAt.getTime()) {
            return { count: 0 };
          }
          Object.assign(e, data, { updatedAt: new Date(e.updatedAt.getTime() + 1) });
          return { count: 1 };
        },
      ),
      findMany: vi.fn(async ({ where }: { where: { tournamentId: string } }) => {
        return entries
          .filter((e) => e.tournamentId === where.tournamentId && e.attempts > 0)
          .sort((a, b) => b.bestWins - a.bestWins || a.updatedAt.getTime() - b.updatedAt.getTime())
          .map((e) => {
            const u = users.get(e.userId)!;
            return {
              ...e,
              user: {
                id: u.id,
                username: u.username,
                trophies: u.trophies,
                equippedFrameId: u.equippedFrameId,
                clanMembership: null,
              },
            };
          });
      }),
    },
    userCharacter: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: { userId_characterId: { userId: string; characterId: string } };
        }) => {
          const { userId, characterId } = where.userId_characterId;
          return userChars.get(charKey(userId, characterId)) ?? null;
        },
      ),
      create: vi.fn(async ({ data }: { data: MemUserChar }) => {
        userChars.set(charKey(data.userId, data.characterId), data);
        return data;
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id?: string };
          data: { cardsCount: number };
        }) => {
          void where;
          return data;
        },
      ),
    },
    matchLog: {
      findUnique: vi.fn(async () => null),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => data),
    },
  } as unknown as PrismaClient;

  const wallet: IWalletProvider = {
    providerName: 'mock',
    getBalance: vi.fn(async (externalUserId: string) => {
      const u = [...users.values()].find((x) => x.externalId === externalUserId);
      return {
        externalUserId,
        gold: u?.gold ?? 0,
        crystals: u?.crystals ?? 0,
        tomanMock: 0,
      };
    }),
    credit: vi.fn(async ({ externalUserId, currency, amount, idempotencyKey }) => {
      const u = [...users.values()].find((x) => x.externalId === externalUserId)!;
      if (currency === 'gold') u.gold += amount;
      if (currency === 'crystals') u.crystals += amount;
      return {
        transactionId: `tx_${seq++}`,
        idempotencyKey,
        externalUserId,
        currency,
        amount,
        balanceAfter: currency === 'gold' ? u.gold : u.crystals,
        replayed: false,
      };
    }),
    debit: vi.fn(async ({ externalUserId, currency, amount, idempotencyKey }) => {
      const u = [...users.values()].find((x) => x.externalId === externalUserId)!;
      if (currency === 'crystals') u.crystals -= amount;
      if (currency === 'gold') u.gold -= amount;
      return {
        transactionId: `tx_${seq++}`,
        idempotencyKey,
        externalUserId,
        currency,
        amount,
        balanceAfter: currency === 'gold' ? u.gold : u.crystals,
        replayed: false,
      };
    }),
  };

  const battlePassService = {
    addXp: vi.fn(async (_userId: string, amount: number) => {
      passXp += amount;
    }),
  } as unknown as BattlePassService;

  const tournamentService = new TournamentService(prisma, wallet, battlePassService);
  const economyService = new EconomyService(prisma, wallet);

  return {
    users,
    tournaments,
    entries,
    wallet,
    battlePassService,
    getPassXp: () => passXp,
    addUser,
    tournamentService,
    economyService,
  };
}

describe('TournamentService & Fair Level-5 Mode', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows free first entry and charges 20 crystals for re-entry after 3 losses', async () => {
    const env = createTournamentTestEnv();
    env.addUser('u1', 'PlayerOne', 50);

    const first = await env.tournamentService.enterTournament('u1');
    expect(first.wasFree).toBe(true);
    expect(first.crystalsSpent).toBe(0);
    expect(first.entry.status).toBe('ACTIVE');
    expect(first.entry.attempts).toBe(1);
    expect(env.users.get('u1')!.crystals).toBe(50);

    // 3 باخت -> حذف از تورنمنت
    await env.tournamentService.recordTournamentMatchResult({ userId: 'u1', won: false, matchId: 'm1' });
    await env.tournamentService.recordTournamentMatchResult({ userId: 'u1', won: false, matchId: 'm2' });
    const elim = await env.tournamentService.recordTournamentMatchResult({
      userId: 'u1',
      won: false,
      matchId: 'm3',
    });
    expect(elim?.status).toBe('ELIMINATED');
    expect(elim?.currentLosses).toBe(3);

    // ورود مجدد با ۲۰ کریستال
    const reentry = await env.tournamentService.enterTournament('u1');
    expect(reentry.wasFree).toBe(false);
    expect(reentry.crystalsSpent).toBe(TOURNAMENT_REENTRY_CRYSTAL_COST);
    expect(reentry.entry.attempts).toBe(2);
    expect(reentry.entry.currentWins).toBe(0);
    expect(reentry.entry.currentLosses).toBe(0);
    expect(env.users.get('u1')!.crystals).toBe(30);
  });

  it('never double-awards milestone rewards after re-entry and preserves bestWins', async () => {
    const env = createTournamentTestEnv();
    env.addUser('u1', 'Champion', 100);

    await env.tournamentService.enterTournament('u1');

    // برد ۱ و ۲ -> دریافت جایزه پله ۱ (۷۵ سکه) و پله ۲ (۱۲۰ سکه + ۴ کارت معمولی)
    const w1 = await env.tournamentService.recordTournamentMatchResult({ userId: 'u1', won: true, matchId: 'm1' });
    const w2 = await env.tournamentService.recordTournamentMatchResult({ userId: 'u1', won: true, matchId: 'm2' });
    expect(w1?.milestoneReward?.goldEarned).toBe(75);
    expect(w2?.milestoneReward?.goldEarned).toBe(120);
    const goldAfterFirstRun = env.users.get('u1')!.gold;
    expect(goldAfterFirstRun).toBe(500 + 75 + 120);

    // ۳ باخت و ورود مجدد
    await env.tournamentService.recordTournamentMatchResult({ userId: 'u1', won: false, matchId: 'l1' });
    await env.tournamentService.recordTournamentMatchResult({ userId: 'u1', won: false, matchId: 'l2' });
    await env.tournamentService.recordTournamentMatchResult({ userId: 'u1', won: false, matchId: 'l3' });
    const re = await env.tournamentService.enterTournament('u1');
    expect(re.entry.bestWins).toBe(2);
    expect(re.entry.claimedMilestones).toEqual([1, 2]);

    // دوباره برد ۱ و ۲ -> نباید جایزه پله‌های قبلی دوباره داده شود
    const w1Again = await env.tournamentService.recordTournamentMatchResult({
      userId: 'u1',
      won: true,
      matchId: 'm1_b',
    });
    const w2Again = await env.tournamentService.recordTournamentMatchResult({
      userId: 'u1',
      won: true,
      matchId: 'm2_b',
    });
    expect(w1Again?.milestoneReward).toBeNull();
    expect(w2Again?.milestoneReward).toBeNull();
    expect(env.users.get('u1')!.gold).toBe(goldAfterFirstRun);

    // برد ۳ -> جایزه جدید (۲۰۰ سکه + ۲ کارت نادر)
    const w3 = await env.tournamentService.recordTournamentMatchResult({
      userId: 'u1',
      won: true,
      matchId: 'm3_b',
    });
    expect(w3?.milestoneReward?.goldEarned).toBe(200);
    expect(w3?.bestWins).toBe(3);

    // برد ۴، ۵، ۶ -> قهرمانی + ۱۰۰ XP بتل‌پس
    await env.tournamentService.recordTournamentMatchResult({ userId: 'u1', won: true, matchId: 'm4_b' });
    await env.tournamentService.recordTournamentMatchResult({ userId: 'u1', won: true, matchId: 'm5_b' });
    const w6 = await env.tournamentService.recordTournamentMatchResult({
      userId: 'u1',
      won: true,
      matchId: 'm6_b',
    });
    expect(w6?.status).toBe('COMPLETED');
    expect(w6?.milestoneReward?.passXpEarned).toBe(100);
    expect(env.getPassXp()).toBe(100);

    // پس از قهرمانی امکان ورود مجدد نیست
    await expect(env.tournamentService.enterTournament('u1')).rejects.toThrow(
      'TOURNAMENT_ALREADY_COMPLETED',
    );
  });

  it('normalizes all heroes to level 5 in tournament matches (both PvP and bot)', () => {
    vi.useFakeTimers();
    const mm = new MatchManager({ onEvents: vi.fn() });

    const { match: pvp } = mm.createTournamentMatch(
      {
        socketId: 's1',
        meta: { dbUserId: 'u1', userId: 'e1', username: 'P1', trophies: 100 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 2 },
        ],
      },
      {
        socketId: 's2',
        meta: { dbUserId: 'u2', userId: 'e2', username: 'P2', trophies: 2000 },
        team: [
          { characterId: 'chung_myung', level: 12 },
          { characterId: 'arthur_leywin', level: 11 },
          { characterId: 'bai_xiaochun', level: 10 },
        ],
      },
    );
    expect(pvp.mode).toBe('tournament');
    expect(pvp.state.players.p1.units.map((u) => u.level)).toEqual([
      TOURNAMENT_STANDARD_LEVEL,
      TOURNAMENT_STANDARD_LEVEL,
      TOURNAMENT_STANDARD_LEVEL,
    ]);
    expect(pvp.state.players.p2.units.map((u) => u.level)).toEqual([
      TOURNAMENT_STANDARD_LEVEL,
      TOURNAMENT_STANDARD_LEVEL,
      TOURNAMENT_STANDARD_LEVEL,
    ]);
    mm.cleanupMatch(pvp.matchId);

    const { match: botMatch } = mm.createBotMatch(
      's3',
      'e3',
      [
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 12 },
        { characterId: 'ryu_hanbin', level: 3 },
      ],
      [
        { characterId: 'chung_myung', level: 1 },
        { characterId: 'arthur_leywin', level: 9 },
        { characterId: 'bai_xiaochun', level: 2 },
      ],
      { mode: 'tournament' },
    );
    expect(botMatch.mode).toBe('tournament');
    expect(botMatch.state.players.p1.units.map((u) => u.level)).toEqual([5, 5, 5]);
    expect(botMatch.state.players.p2.units.map((u) => u.level)).toEqual([5, 5, 5]);
    mm.cleanupMatch(botMatch.matchId);
  });

  it('does not affect PvP trophies or daily gold cap on tournament match result', async () => {
    const env = createTournamentTestEnv();
    env.addUser('u1', 'TourneyPlayer', 50, 750);

    const { p1Reward } = await env.economyService.recordMatchResult({
      matchId: 'tourn_match_01',
      mode: 'tournament',
      winnerSide: 'p1',
      turns: 6,
      p1UserId: 'u1',
      p1Name: 'TourneyPlayer',
      p2Name: 'Opponent',
    });

    expect(p1Reward?.mode).toBe('tournament');
    expect(p1Reward?.trophyDelta).toBe(0);
    expect(p1Reward?.goldEarned).toBe(0);
    expect(p1Reward?.chestAwarded).toBeNull();
    expect(env.users.get('u1')!.trophies).toBe(750);
    expect(env.users.get('u1')!.pvpGoldWinsToday).toBe(0);
  });

  it('matches players within ±2 wins and falls back to level-5 bot after 15 seconds', () => {
    vi.useFakeTimers();
    const onPvpMatched = vi.fn();
    const onBotMatched = vi.fn();
    const tmm = new TournamentMatchmakingService({ onPvpMatched, onBotMatched });

    tmm.enqueue({
      socketId: 's1',
      dbUserId: 'u1',
      userId: 'e1',
      username: 'One',
      trophies: 500,
      team: [],
      currentWins: 1,
    });
    tmm.enqueue({
      socketId: 's2',
      dbUserId: 'u2',
      userId: 'e2',
      username: 'Two',
      trophies: 600,
      team: [],
      currentWins: 3, // diff = 2 -> matches!
    });
    expect(onPvpMatched).toHaveBeenCalledTimes(1);

    tmm.enqueue({
      socketId: 's3',
      dbUserId: 'u3',
      userId: 'e3',
      username: 'Solo',
      trophies: 400,
      team: [],
      currentWins: 4,
    });
    vi.advanceTimersByTime(15_000);
    expect(onBotMatched).toHaveBeenCalledTimes(1);
    const matchedBot = onBotMatched.mock.calls[0]?.[1];
    expect(matchedBot.team.every((m: { level: number }) => m.level === 5)).toBe(true);

    tmm.dispose();
  });

  it('prevents duplicate milestone cards/passXp when recordTournamentMatchResult races via Promise.all', async () => {
    const env = createTournamentTestEnv();
    env.addUser('u1', 'RaceTester', 100);
    await env.tournamentService.enterTournament('u1');

    const results = await Promise.all([
      env.tournamentService.recordTournamentMatchResult({ userId: 'u1', won: true, matchId: 'race_m1' }),
      env.tournamentService.recordTournamentMatchResult({ userId: 'u1', won: true, matchId: 'race_m1' }),
      env.tournamentService.recordTournamentMatchResult({ userId: 'u1', won: true, matchId: 'race_m1' }),
    ]);

    const nonNull = results.filter((r) => r !== null);
    expect(nonNull).toHaveLength(1);
    expect(nonNull[0]!.currentWins).toBe(1);
    expect(env.entries[0]!.currentWins).toBe(1);
    // اگر پله ۱ جایزه XP/کارت داشته باشد، فقط یک‌بار اعمال شده است
    expect(env.wallet.credit).toHaveBeenCalledTimes(
      nonNull[0]!.milestoneReward ? (nonNull[0]!.milestoneReward.crystalsEarned > 0 ? 2 : 1) : 0,
    );
  });

  it('preserves active custom admin tournament and never re-activates ENDED weekly tournament', async () => {
    const env = createTournamentTestEnv();
    const now = new Date('2026-12-22T12:00:00.000Z');
    const endsAt = new Date(now.getTime() + 3 * 86_400_000);

    // شبیه‌سازی تورنمنت سفارشی فعال ادمین
    env.tournaments.push({
      id: 't_custom_1',
      code: 'CUSTOM-20261222-ABCDEF',
      title: 'تورنمنت ویژه شب یلدا',
      description: 'رویداد سفارشی ادمین',
      status: 'ACTIVE',
      startsAt: now,
      endsAt,
      maxWins: 8,
      maxLosses: 3,
      reentryCrystalCost: 30,
    });

    const fetched = await env.tournamentService.getOrCreateActiveTournament(now);
    expect(fetched.id).toBe('t_custom_1');
    expect(fetched.code).toBe('CUSTOM-20261222-ABCDEF');

    // بستن تورنمنت سفارشی و افزودن یک تورنمنت هفتگی با وضعیت ENDED
    env.tournaments[0]!.status = 'ENDED';
    env.tournaments.push({
      id: 't_week_ended',
      code: 'WEEK-2026-W52',
      title: 'تورنمنت هفتگی بسته‌شده',
      description: 'بسته‌شده توسط ادمین',
      status: 'ENDED',
      startsAt: new Date(now.getTime() - 86_400_000),
      endsAt,
      maxWins: 6,
      maxLosses: 3,
      reentryCrystalCost: 20,
    });

    const afterEnded = await env.tournamentService.getOrCreateActiveTournament(now);
    expect(afterEnded.id).toBe('t_week_ended');
    expect(afterEnded.status).toBe('ENDED');
  });
});
