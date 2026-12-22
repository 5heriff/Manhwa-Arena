import { describe, expect, it, vi } from 'vitest';
import {
  GLOBAL_CHAT_AUTO_MUTE_MS,
  GLOBAL_CHAT_RATE_LIMIT_MS,
  GLOBAL_CHAT_RECRUIT_COOLDOWN_MS,
  GLOBAL_CHAT_ROOM_CAPACITY,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import { ChatError, GlobalChatService, containsBlockedWord } from '../GlobalChatService.js';
import { ClanService } from '../ClanService.js';
import type { IWalletProvider } from '../../adapters/wallet/IWalletProvider.js';

interface MockUserRow {
  id: string;
  username: string;
  playerTag: string;
  trophies: number;
  equippedFrameId: string;
  titleId: string;
  chatStyleId: string;
  chatMutedUntil: Date | null;
  cosmetics: Array<{ cosmeticId: string }>;
  clanMembership: {
    clanId: string;
    role: string;
    clan: { tag: string; badgeId: string };
  } | null;
}

interface MockClanRow {
  id: string;
  name: string;
  tag: string;
  badgeId: string;
  maxMembers: number;
  minTrophies: number;
  isOpen: boolean;
  lastRecruitAt: Date | null;
  _count: { members: number };
}

function createMockChatPrisma() {
  const users = new Map<string, MockUserRow>();
  const clans = new Map<string, MockClanRow>();

  const seedUser = (id: string, overrides: Partial<MockUserRow> = {}) => {
    users.set(id, {
      id,
      username: `user_${id}`,
      playerTag: `TAG${id.toUpperCase()}`,
      trophies: 1200,
      equippedFrameId: 'frame_default',
      titleId: 'title_rookie',
      chatStyleId: 'chat_default',
      chatMutedUntil: null,
      cosmetics: [],
      clanMembership: null,
      ...overrides,
    });
  };

  const seedClan = (id: string, overrides: Partial<MockClanRow> = {}) => {
    clans.set(id, {
      id,
      name: `کلن ${id}`,
      tag: 'MANH',
      badgeId: 'badge_shadow',
      maxMembers: 30,
      minTrophies: 0,
      isOpen: true,
      lastRecruitAt: null,
      _count: { members: 5 },
      ...overrides,
    });
  };

  const prisma = {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => users.get(where.id) ?? null),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: { chatMutedUntil?: Date | null } }) => {
          const u = users.get(where.id);
          if (!u) throw new Error('USER_NOT_FOUND');
          if (data.chatMutedUntil !== undefined) u.chatMutedUntil = data.chatMutedUntil;
          return u;
        },
      ),
    },
    clan: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => clans.get(where.id) ?? null),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { id: string } }) => {
        const c = clans.get(where.id);
        if (!c) throw new Error('CLAN_NOT_FOUND');
        return c;
      }),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; OR?: Array<{ lastRecruitAt: null | { lte: Date } }> };
          data: { lastRecruitAt: Date };
        }) => {
          const c = clans.get(where.id);
          if (!c) return { count: 0 };
          const cutoff = where.OR?.[1]?.lastRecruitAt;
          const allowed =
            c.lastRecruitAt === null ||
            (cutoff && typeof cutoff === 'object' && 'lte' in cutoff && c.lastRecruitAt <= cutoff.lte);
          if (!allowed) return { count: 0 };
          c.lastRecruitAt = data.lastRecruitAt;
          return { count: 1 };
        },
      ),
    },
  } as unknown as PrismaClient;

  return { prisma, users, clans, seedUser, seedClan };
}

describe('GlobalChatService', () => {
  it('shards rooms at max 60 players and allows switching to room with capacity', () => {
    const { prisma } = createMockChatPrisma();
    const service = new GlobalChatService(prisma);

    for (let i = 1; i <= GLOBAL_CHAT_ROOM_CAPACITY; i += 1) {
      const joined = service.joinRoom(`u${i}`);
      expect(joined.roomId).toBe('global:1');
    }

    const overflow = service.joinRoom('u61');
    expect(overflow.roomId).toBe('global:2');
    expect(service.getRoomMemberCount('global:1')).toBe(GLOBAL_CHAT_ROOM_CAPACITY);
    expect(service.getRoomMemberCount('global:2')).toBe(1);

    // Switching into full room 1 must fail
    expect(() => service.switchRoom('u61', 'global:1')).toThrow(ChatError);

    // Free a slot in room 1 and switch successfully
    service.leaveRoom('u1');
    const switched = service.switchRoom('u61', 'global:1');
    expect(switched.roomId).toBe('global:1');
  });

  it('enforces 3s rate limit, duplicate blocking, link filtering, and 5-min auto-mute after 3 strikes', async () => {
    let nowMs = 1_000_000;
    const { prisma, users, seedUser } = createMockChatPrisma();
    seedUser('u1');
    const service = new GlobalChatService(prisma, { now: () => nowMs });

    service.joinRoom('u1');
    const first = await service.sendMessage('u1', { content: 'سلام به همه' });
    expect(first.type).toBe('TEXT');

    // Strike 1: too fast (within 3s)
    nowMs += 1_000;
    await expect(service.sendMessage('u1', { content: 'دومین پیام سریع' })).rejects.toMatchObject({
      code: 'CHAT_RATE_LIMITED',
    });

    // Advance past 3s -> duplicate consecutive message (Strike 2)
    nowMs += GLOBAL_CHAT_RATE_LIMIT_MS;
    await expect(service.sendMessage('u1', { content: 'سلام به همه' })).rejects.toMatchObject({
      code: 'CHAT_DUPLICATE',
    });

    // Strike 3: link forbidden -> triggers 5-min auto-mute
    nowMs += GLOBAL_CHAT_RATE_LIMIT_MS;
    await expect(service.sendMessage('u1', { content: 'https://spam.example' })).rejects.toMatchObject({
      code: 'CHAT_AUTO_MUTED',
    });

    const mutedUntil = users.get('u1')?.chatMutedUntil;
    expect(mutedUntil).not.toBeNull();
    expect(mutedUntil!.getTime()).toBe(nowMs + GLOBAL_CHAT_AUTO_MUTE_MS);

    // Subsequent send while muted must return CHAT_MUTED
    nowMs += 5_000;
    await expect(service.sendMessage('u1', { content: 'پیام بعدی' })).rejects.toMatchObject({
      code: 'CHAT_MUTED',
    });
  });

  it('enforces leader/co-leader permission and 15-minute cooldown for clan recruit cards', async () => {
    let nowMs = 2_000_000;
    const { prisma, seedUser, seedClan } = createMockChatPrisma();
    seedClan('c1');
    seedUser('member1', {
      clanMembership: { clanId: 'c1', role: 'MEMBER', clan: { tag: 'MANH', badgeId: 'badge_shadow' } },
    });
    seedUser('leader1', {
      clanMembership: { clanId: 'c1', role: 'LEADER', clan: { tag: 'MANH', badgeId: 'badge_shadow' } },
    });

    const service = new GlobalChatService(prisma, { now: () => nowMs });
    service.joinRoom('member1');
    service.joinRoom('leader1');

    await expect(service.sendRecruitClan('member1')).rejects.toMatchObject({
      code: 'CLAN_RECRUIT_FORBIDDEN',
    });

    const sent = await service.sendRecruitClan('leader1');
    expect(sent.message.type).toBe('CLAN_RECRUIT');
    expect(sent.message.recruitClan?.clanId).toBe('c1');

    // Cooldown active immediately after
    nowMs += 60_000;
    await expect(service.sendRecruitClan('leader1')).rejects.toMatchObject({
      code: 'CLAN_RECRUIT_COOLDOWN',
    });

    // After 15 minutes allowed again
    nowMs += GLOBAL_CHAT_RECRUIT_COOLDOWN_MS;
    const sentAgain = await service.sendRecruitClan('leader1');
    expect(sentAgain.message.type).toBe('CLAN_RECRUIT');
  });

  it('does NOT block normal Persian words containing short profanity substrings', () => {
    expect(containsBlockedWord('یعنی چی؟')).toBe(false);
    expect(containsBlockedWord('معنی این کلمه چیه')).toBe(false);
    expect(containsBlockedWord('عنوان کلن خیلی خوبه')).toBe(false);
    expect(containsBlockedWord('لعنت به این باگ')).toBe(false);
    expect(containsBlockedWord('گوهر ارزشمند')).toBe(false);

    // Still blocks standalone profanity words with or without punctuation
    expect(containsBlockedWord('عن')).toBe(true);
    expect(containsBlockedWord('گوه!')).toBe(true);
    expect(containsBlockedWord('این پیام گوه است')).toBe(true);
    expect(containsBlockedWord('fuck')).toBe(true);
    expect(containsBlockedWord('بی‌ناموس')).toBe(true);
  });
});

describe('ClanService friendly challenge flow', () => {
  it('supports post, single OPEN limit, atomic claim, complete, and cancel', async () => {
    const messages = new Map<
      string,
      {
        id: string;
        clanId: string;
        userId: string;
        type: string;
        content: string;
        cardId: string | null;
        requestedAmount: number | null;
        donatedAmount: number;
        donorIds: string[];
        challengeStatus: string | null;
        challengeOpponentName: string | null;
        challengeWinnerName: string | null;
        challengeMatchId: string | null;
        createdAt: Date;
        user: { username: string; equippedFrameId: string; clanMembership: { role: string } };
      }
    >();
    let seq = 0;

    const members = new Map([
      ['u1', { clanId: 'c1', role: 'LEADER', user: { username: 'آرین', equippedFrameId: 'frame_default' } }],
      ['u2', { clanId: 'c1', role: 'MEMBER', user: { username: 'کیان', equippedFrameId: 'frame_default' } }],
    ]);

    const prisma = {
      clanMember: {
        findUnique: vi.fn(async ({ where }: { where: { userId: string } }) => members.get(where.userId) ?? null),
      },
      clanMessage: {
        findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
          for (const m of messages.values()) {
            if (where.challengeMatchId && m.challengeMatchId === where.challengeMatchId) return m;
            if (
              where.userId &&
              m.userId === where.userId &&
              m.type === where.type &&
              m.challengeStatus === where.challengeStatus
            ) {
              return m;
            }
          }
          return null;
        }),
        findMany: vi.fn(async () => []),
        findUnique: vi.fn(async ({ where }: { where: { id: string } }) => messages.get(where.id) ?? null),
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const id = `msg_${++seq}`;
          const row = {
            id,
            clanId: data.clanId as string,
            userId: data.userId as string,
            type: data.type as string,
            content: data.content as string,
            cardId: null,
            requestedAmount: null,
            donatedAmount: 0,
            donorIds: [],
            challengeStatus: (data.challengeStatus as string) ?? null,
            challengeOpponentName: null,
            challengeWinnerName: null,
            challengeMatchId: null,
            createdAt: new Date(),
            user: {
              username: members.get(data.userId as string)?.user.username ?? 'user',
              equippedFrameId: 'frame_default',
              clanMembership: { role: 'MEMBER' },
            },
          };
          messages.set(id, row);
          return row;
        }),
        updateMany: vi.fn(
          async ({
            where,
            data,
          }: {
            where: { id: string; challengeStatus?: string };
            data: Partial<{ challengeStatus: string; challengeOpponentName: string | null }>;
          }) => {
            const m = messages.get(where.id);
            if (!m) return { count: 0 };
            if (where.challengeStatus && m.challengeStatus !== where.challengeStatus) return { count: 0 };
            if (data.challengeStatus !== undefined) m.challengeStatus = data.challengeStatus;
            if (data.challengeOpponentName !== undefined) m.challengeOpponentName = data.challengeOpponentName;
            return { count: 1 };
          },
        ),
        update: vi.fn(
          async ({
            where,
            data,
          }: {
            where: { id: string };
            data: Partial<{ challengeMatchId: string; challengeStatus: string; challengeWinnerName: string }>;
          }) => {
            const m = messages.get(where.id);
            if (!m) throw new Error('NOT_FOUND');
            Object.assign(m, data);
            return m;
          },
        ),
      },
    } as unknown as PrismaClient;

    const wallet = {} as IWalletProvider;
    const clanService = new ClanService(prisma, wallet);

    const posted = await clanService.postFriendlyChallenge('u1');
    expect(posted.message.challengeStatus).toBe('OPEN');

    // Duplicate OPEN challenge by same user rejected
    await expect(clanService.postFriendlyChallenge('u1')).rejects.toThrow('CLAN_CHALLENGE_ALREADY_OPEN');

    // Claiming transitions atomically to IN_PROGRESS
    const claimed = await clanService.claimFriendlyChallenge('u2', posted.message.id);
    expect(claimed.message.challengeStatus).toBe('IN_PROGRESS');
    expect(claimed.message.challengeOpponentName).toBe('کیان');

    // Second claim attempt fails
    await expect(clanService.claimFriendlyChallenge('u2', posted.message.id)).rejects.toThrow(
      'CLAN_CHALLENGE_NOT_OPEN',
    );

    await clanService.attachMatchToChallenge(posted.message.id, 'friendly_test_1');
    const completed = await clanService.completeFriendlyChallengeByMatchId('friendly_test_1', 'آرین');
    expect(completed?.message.challengeStatus).toBe('COMPLETED');
    expect(completed?.message.challengeWinnerName).toBe('آرین');

    // Posting again after completion succeeds, and creator can cancel it
    const posted2 = await clanService.postFriendlyChallenge('u1');
    const cancelled = await clanService.cancelFriendlyChallenge('u1', posted2.message.id);
    expect(cancelled.message.challengeStatus).toBe('CANCELLED');
  });
});
