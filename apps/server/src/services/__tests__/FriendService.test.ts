import { afterEach, describe, expect, it, vi } from 'vitest';
import { FRIENDLY_DUEL_TOURNAMENT_LEVEL } from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import type { IWalletProvider } from '../../adapters/wallet/IWalletProvider.js';
import type { BattlePassService } from '../BattlePassService.js';
import { EconomyService } from '../EconomyService.js';
import { FriendService } from '../FriendService.js';
import { MatchManager } from '../MatchManager.js';
import { QuestService } from '../QuestService.js';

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
  clanTag: string | null;
}

interface MemFriendship {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

function createFriendTestEnv() {
  const users = new Map<string, MemUser>();
  const friendships: MemFriendship[] = [];
  let seq = 1;

  const addUser = (id: string, username: string, trophies = 100, clanTag: string | null = null) => {
    const u: MemUser = {
      id,
      externalId: `ext_${id}`,
      username,
      trophies,
      gold: 500,
      crystals: 100,
      chestCycleIndex: 0,
      totalMatchesPlayed: 5,
      pveMaxStageUnlocked: 1,
      claimedPveStages: [],
      pvpGoldWinsToday: 0,
      pvpGoldLastResetDate: null,
      equippedFrameId: 'frame_default',
      clanTag,
    };
    users.set(id, u);
    return u;
  };

  const toUserSummary = (u: MemUser) => ({
    id: u.id,
    username: u.username,
    trophies: u.trophies,
    equippedFrameId: u.equippedFrameId,
    clanMembership: u.clanTag ? { clan: { tag: u.clanTag } } : null,
  });

  const matchOr = (
    row: MemFriendship,
    orList: Array<Record<string, unknown>>,
  ): boolean => {
    return orList.some((cond) => {
      if (cond.requesterId && typeof cond.requesterId === 'string' && row.requesterId !== cond.requesterId) {
        return false;
      }
      if (cond.addresseeId && typeof cond.addresseeId === 'string' && row.addresseeId !== cond.addresseeId) {
        return false;
      }
      if (
        cond.requesterId &&
        typeof cond.requesterId === 'object' &&
        'in' in cond.requesterId &&
        !(cond.requesterId.in as string[]).includes(row.requesterId)
      ) {
        return false;
      }
      if (
        cond.addresseeId &&
        typeof cond.addresseeId === 'object' &&
        'in' in cond.addresseeId &&
        !(cond.addresseeId.in as string[]).includes(row.addresseeId)
      ) {
        return false;
      }
      return true;
    });
  };

  const prisma = {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string } }) => {
        const u = where.id ? users.get(where.id) : undefined;
        if (!u) return null;
        return { ...u, chests: [], ...toUserSummary(u) };
      }),
      findMany: vi.fn(
        async ({
          where,
          take,
        }: {
          where: {
            id?: { not?: string };
            username?: { contains?: string; mode?: string };
          };
          take?: number;
        }) => {
          const needle = where.username?.contains?.toLowerCase() ?? '';
          const matched = [...users.values()]
            .filter((u) => (!where.id?.not || u.id !== where.id.not))
            .filter((u) => u.username.toLowerCase().includes(needle))
            .sort((a, b) => b.trophies - a.trophies);
          return (take ? matched.slice(0, take) : matched).map(toUserSummary);
        },
      ),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MemUser> }) => {
        const u = users.get(where.id);
        if (!u) throw new Error('USER_NOT_FOUND');
        Object.assign(u, data);
        return u;
      }),
    },
    friendship: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return friendships.find((f) => f.id === where.id) ?? null;
      }),
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: { status?: string; OR?: Array<Record<string, unknown>> };
        }) => {
          return (
            friendships.find((f) => {
              if (where.status && f.status !== where.status) return false;
              if (where.OR && !matchOr(f, where.OR)) return false;
              return true;
            }) ?? null
          );
        },
      ),
      findMany: vi.fn(
        async ({
          where,
          include,
        }: {
          where: { OR?: Array<Record<string, unknown>> };
          include?: { requester?: unknown; addressee?: unknown };
        }) => {
          return friendships
            .filter((f) => (!where.OR ? true : matchOr(f, where.OR)))
            .map((f) => {
              if (!include) return f;
              return {
                ...f,
                requester: toUserSummary(users.get(f.requesterId)!),
                addressee: toUserSummary(users.get(f.addresseeId)!),
              };
            });
        },
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: { requesterId: string; addresseeId: string; status: string };
        }) => {
          const now = new Date();
          const row: MemFriendship = {
            id: `fr_${seq++}`,
            requesterId: data.requesterId,
            addresseeId: data.addresseeId,
            status: data.status,
            createdAt: now,
            updatedAt: now,
          };
          friendships.push(row);
          return row;
        },
      ),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: { status: string } }) => {
          const row = friendships.find((f) => f.id === where.id);
          if (!row) throw new Error('NOT_FOUND');
          row.status = data.status;
          row.updatedAt = new Date();
          return row;
        },
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const idx = friendships.findIndex((f) => f.id === where.id);
        if (idx >= 0) friendships.splice(idx, 1);
      }),
    },
    matchLog: {
      findUnique: vi.fn(async () => null),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => data),
    },
    userChest: {
      create: vi.fn(async () => {
        throw new Error('Should not create chest in friendly match');
      }),
    },
    dailyQuest: {
      findMany: vi.fn(async () => []),
      createMany: vi.fn(async () => ({ count: 0 })),
      update: vi.fn(async () => {
        throw new Error('Should not update quest in friendly match');
      }),
    },
  } as unknown as PrismaClient;

  const wallet: IWalletProvider = {
    providerName: 'mock',
    getBalance: vi.fn(async (externalUserId: string) => ({
      externalUserId,
      gold: 500,
      crystals: 100,
      tomanMock: 0,
    })),
    credit: vi.fn(async () => {
      throw new Error('Should not credit wallet in friendly match');
    }),
    debit: vi.fn(async () => {
      throw new Error('Should not debit wallet in friendly match');
    }),
  };

  return {
    users,
    friendships,
    prisma,
    wallet,
    addUser,
    friendService: new FriendService(prisma),
    economyService: new EconomyService(prisma, wallet),
  };
}

describe('FriendService & Friendly Duel', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('prevents self-request, duplicate request, and already-friends request', async () => {
    const env = createFriendTestEnv();
    env.addUser('u1', 'SungJinWoo', 600, 'SHDW');
    env.addUser('u2', 'ArthurLeywin', 450);

    await expect(env.friendService.sendRequest('u1', 'u1')).rejects.toThrow(
      'FRIEND_CANNOT_ADD_SELF',
    );

    const first = await env.friendService.sendRequest('u1', 'u2');
    expect(first.status).toBe('PENDING');
    expect(first.autoAccepted).toBe(false);

    await expect(env.friendService.sendRequest('u1', 'u2')).rejects.toThrow(
      'FRIEND_REQUEST_ALREADY_SENT',
    );

    await env.friendService.acceptRequest('u2', first.friendshipId);
    expect(await env.friendService.areFriends('u1', 'u2')).toBe(true);

    await expect(env.friendService.sendRequest('u1', 'u2')).rejects.toThrow('ALREADY_FRIENDS');
    await expect(env.friendService.sendRequest('u2', 'u1')).rejects.toThrow('ALREADY_FRIENDS');
  });

  it('auto-accepts when target already sent a pending friend request', async () => {
    const env = createFriendTestEnv();
    env.addUser('u1', 'HunterOne', 300);
    env.addUser('u2', 'HunterTwo', 350);

    await env.friendService.sendRequest('u2', 'u1');
    const reverse = await env.friendService.sendRequest('u1', 'u2');

    expect(reverse.autoAccepted).toBe(true);
    expect(reverse.status).toBe('ACCEPTED');
    expect(await env.friendService.areFriends('u1', 'u2')).toBe(true);
  });

  it('searches users excluding self and limits results to 10', async () => {
    const env = createFriendTestEnv();
    env.addUser('me', 'HeroMe', 100);
    for (let i = 1; i <= 14; i++) {
      env.addUser(`u_${i}`, `Hero_${i}`, i * 20);
    }

    const results = await env.friendService.searchUsers('me', 'Hero', new Set(['u_14']));
    expect(results).toHaveLength(10);
    expect(results.some((r) => r.userId === 'me')).toBe(false);
    expect(results[0]?.isOnline).toBe(true);
  });

  it('lists friends with online/offline status sorted online first and supports removal', async () => {
    const env = createFriendTestEnv();
    env.addUser('u1', 'Alice', 500, 'CLAN');
    env.addUser('u2', 'Bob', 900);
    env.addUser('u3', 'Charlie', 200);

    const r1 = await env.friendService.sendRequest('u1', 'u2');
    await env.friendService.acceptRequest('u2', r1.friendshipId);
    const r2 = await env.friendService.sendRequest('u1', 'u3');
    await env.friendService.acceptRequest('u3', r2.friendshipId);

    const list = await env.friendService.getFriendsList('u1', new Set(['u3']));
    expect(list.friends).toHaveLength(2);
    expect(list.friends[0]?.userId).toBe('u3');
    expect(list.friends[0]?.isOnline).toBe(true);
    expect(list.friends[1]?.userId).toBe('u2');
    expect(list.friends[1]?.isOnline).toBe(false);

    await env.friendService.removeFriend('u1', 'u3');
    expect(await env.friendService.areFriends('u1', 'u3')).toBe(false);
  });

  it('supports decline and cancel of pending requests', async () => {
    const env = createFriendTestEnv();
    env.addUser('u1', 'Alice');
    env.addUser('u2', 'Bob');
    env.addUser('u3', 'Charlie');

    const incoming = await env.friendService.sendRequest('u2', 'u1');
    const outgoing = await env.friendService.sendRequest('u1', 'u3');

    await env.friendService.declineRequest('u1', incoming.friendshipId);
    await env.friendService.cancelRequest('u1', outgoing.friendshipId);

    const list = await env.friendService.getFriendsList('u1');
    expect(list.friends).toHaveLength(0);
    expect(list.incoming).toHaveLength(0);
    expect(list.outgoing).toHaveLength(0);
  });

  it('normalizes all heroes on both teams to level 5 in friendly matches', () => {
    vi.useFakeTimers();
    const mm = new MatchManager({ onEvents: vi.fn() });

    const { match } = mm.createFriendlyMatch(
      {
        socketId: 'sock_p1',
        meta: { dbUserId: 'u1', userId: 'ext_1', username: 'Alice', trophies: 1200 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 2 },
          { characterId: 'ryu_hanbin', level: 3 },
        ],
      },
      {
        socketId: 'sock_p2',
        meta: { dbUserId: 'u2', userId: 'ext_2', username: 'Bob', trophies: 100 },
        team: [
          { characterId: 'chung_myung', level: 12 },
          { characterId: 'arthur_leywin', level: 10 },
          { characterId: 'bai_xiaochun', level: 9 },
        ],
      },
    );

    expect(match.mode).toBe('friendly');
    expect(match.isBotMatch).toBe(false);
    expect(match.state.players.p1.units.map((u) => u.level)).toEqual([
      FRIENDLY_DUEL_TOURNAMENT_LEVEL,
      FRIENDLY_DUEL_TOURNAMENT_LEVEL,
      FRIENDLY_DUEL_TOURNAMENT_LEVEL,
    ]);
    expect(match.state.players.p2.units.map((u) => u.level)).toEqual([
      FRIENDLY_DUEL_TOURNAMENT_LEVEL,
      FRIENDLY_DUEL_TOURNAMENT_LEVEL,
      FRIENDLY_DUEL_TOURNAMENT_LEVEL,
    ]);

    mm.cleanupMatch(match.matchId);
  });

  it('awards zero trophies, gold, crystals, chests, and quest progress for friendly matches', async () => {
    const env = createFriendTestEnv();
    env.addUser('u1', 'Alice', 500);
    env.addUser('u2', 'Bob', 500);

    const { p1Reward, p2Reward } = await env.economyService.recordMatchResult({
      matchId: 'friendly_test_01',
      mode: 'friendly',
      winnerSide: 'p1',
      turns: 7,
      p1UserId: 'u1',
      p2UserId: 'u2',
      p1Name: 'Alice',
      p2Name: 'Bob',
    });

    expect(p1Reward?.mode).toBe('friendly');
    expect(p1Reward?.trophyDelta).toBe(0);
    expect(p1Reward?.goldEarned).toBe(0);
    expect(p1Reward?.crystalsEarned).toBe(0);
    expect(p1Reward?.chestAwarded).toBeNull();
    expect(p1Reward?.totalMatchesPlayed).toBe(5);

    expect(p2Reward?.mode).toBe('friendly');
    expect(p2Reward?.trophyDelta).toBe(0);
    expect(p2Reward?.goldEarned).toBe(0);
    expect(p2Reward?.crystalsEarned).toBe(0);
    expect(p2Reward?.chestAwarded).toBeNull();
    expect(p2Reward?.totalMatchesPlayed).toBe(5);

    expect(env.wallet.credit).not.toHaveBeenCalled();

    const questService = new QuestService(
      env.prisma,
      env.wallet,
      {} as BattlePassService,
      env.economyService,
    );
    await questService.recordMatchStats('u1', {
      won: true,
      mode: 'friendly',
      ultimatesCast: 4,
      damageDealt: 9999,
    });
    expect(env.prisma.dailyQuest.findMany).not.toHaveBeenCalled();
  });
});
