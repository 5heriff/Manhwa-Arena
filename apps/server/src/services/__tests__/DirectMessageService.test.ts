import { describe, expect, it, vi } from 'vitest';
import { DM_STORAGE_LIMIT } from '@manhwa-arena/shared';
import { DirectMessageService, DmError, buildDmPairKey } from '../DirectMessageService.js';

function makeMockPrisma() {
  const messages: Array<{
    id: string;
    pairKey: string;
    senderId: string;
    receiverId: string;
    type: string;
    content: string;
    stickerId: string | null;
    readAt: Date | null;
    createdAt: Date;
  }> = [];

  const users = new Map<
    string,
    {
      id: string;
      username: string;
      playerTag: string;
      trophies: number;
      equippedFrameId: string;
      avatarHeroId: string | null;
      collectorAvatarId: string | null;
      chatMutedUntil: Date | null;
      cosmetics: Array<{ cosmeticId: string }>;
      deck: Array<{ characterId: string }>;
      clanMembership: { clan: { tag: string } } | null;
    }
  >([
    [
      'u1',
      {
        id: 'u1',
        username: 'آریا',
        playerTag: 'AAAA',
        trophies: 1200,
        equippedFrameId: 'frame_default',
        avatarHeroId: null,
        collectorAvatarId: null,
        chatMutedUntil: null,
        cosmetics: [],
        deck: [],
        clanMembership: null,
      },
    ],
    [
      'u2',
      {
        id: 'u2',
        username: 'سارا',
        playerTag: 'BBBB',
        trophies: 1300,
        equippedFrameId: 'frame_default',
        avatarHeroId: null,
        collectorAvatarId: null,
        chatMutedUntil: null,
        cosmetics: [],
        deck: [],
        clanMembership: null,
      },
    ],
  ]);

  let seq = 1;
  const prisma = {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => users.get(where.id) ?? null),
      findMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) =>
        where.id.in.map((id) => users.get(id)).filter(Boolean),
      ),
    },
    directMessage: {
      create: vi.fn(async ({ data }: { data: Omit<(typeof messages)[number], 'id' | 'readAt'> }) => {
        const row = {
          id: `dm_${seq++}`,
          ...data,
          readAt: null,
        };
        messages.push(row);
        return row;
      }),
      findMany: vi.fn(async ({ where, skip, take, orderBy }: {
        where?: { pairKey?: string | { in: string[] } };
        skip?: number;
        take?: number;
        orderBy?: Array<{ createdAt?: 'asc' | 'desc' }>;
      }) => {
        let list = [...messages];
        if (where?.pairKey) {
          if (typeof where.pairKey === 'string') {
            list = list.filter((m) => m.pairKey === where.pairKey);
          } else {
            list = list.filter((m) => where.pairKey && typeof where.pairKey !== 'string' && where.pairKey.in.includes(m.pairKey));
          }
        }
        const desc = orderBy?.[0]?.createdAt === 'desc';
        list.sort((a, b) => (desc ? b.createdAt.getTime() - a.createdAt.getTime() : a.createdAt.getTime() - b.createdAt.getTime()));
        if (skip) list = list.slice(skip);
        if (take) list = list.slice(0, take);
        return list;
      }),
      deleteMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) => {
        const delSet = new Set(where.id.in);
        const before = messages.length;
        for (let i = messages.length - 1; i >= 0; i -= 1) {
          if (delSet.has(messages[i]!.id)) messages.splice(i, 1);
        }
        return { count: before - messages.length };
      }),
      updateMany: vi.fn(async ({ where, data }: {
        where: { pairKey: string; senderId: string; receiverId: string; readAt: null };
        data: { readAt: Date };
      }) => {
        let count = 0;
        for (const m of messages) {
          if (
            m.pairKey === where.pairKey &&
            m.senderId === where.senderId &&
            m.receiverId === where.receiverId &&
            m.readAt === null
          ) {
            m.readAt = data.readAt;
            count += 1;
          }
        }
        return { count };
      }),
      groupBy: vi.fn(async ({ where }: { where: { receiverId: string; readAt: null } }) => {
        const counts = new Map<string, number>();
        for (const m of messages) {
          if (m.receiverId === where.receiverId && m.readAt === null) {
            counts.set(m.pairKey, (counts.get(m.pairKey) ?? 0) + 1);
          }
        }
        return [...counts.entries()].map(([pairKey, id]) => ({ pairKey, _count: { id } }));
      }),
      count: vi.fn(async ({ where }: { where: { receiverId: string; readAt: null } }) =>
        messages.filter((m) => m.receiverId === where.receiverId && m.readAt === null).length,
      ),
    },
  };

  return { prisma, messages, users };
}

describe('DirectMessageService', () => {
  it('blocks messaging when users are not friends', async () => {
    const { prisma } = makeMockPrisma();
    const friendService = {
      areFriends: vi.fn(async () => false),
      getAcceptedFriendIds: vi.fn(async () => []),
    };
    const service = new DirectMessageService(prisma as never, friendService as never);

    await expect(service.sendMessage('u1', 'u2', { content: 'سلام' })).rejects.toMatchObject({
      code: 'FRIEND_NOT_FRIENDS',
    });
  });

  it('exempts DM completely from ProfanityFilter while still sanitizing BiDi/control chars', async () => {
    const { prisma } = makeMockPrisma();
    const friendService = {
      areFriends: vi.fn(async () => true),
      getAcceptedFriendIds: vi.fn(async () => ['u2']),
    };
    const service = new DirectMessageService(prisma as never, friendService as never);

    // کلمه رکیک در DM نباید بلاک شود، اما کاراکتر BiDi باید پاک‌سازی شود
    const msg = await service.sendMessage('u1', 'u2', {
      content: 'کصکش \u202E سلام',
    });
    expect(msg.type).toBe('TEXT');
    expect(msg.content).toContain('کصکش');
    expect(msg.content).not.toContain('\u202E');
  });

  it('blocks muted user from sending DM', async () => {
    const { prisma, users } = makeMockPrisma();
    users.get('u1')!.chatMutedUntil = new Date(Date.now() + 60_000);
    const friendService = {
      areFriends: vi.fn(async () => true),
      getAcceptedFriendIds: vi.fn(async () => ['u2']),
    };
    const service = new DirectMessageService(prisma as never, friendService as never);

    await expect(service.sendMessage('u1', 'u2', { content: 'سلام' })).rejects.toBeInstanceOf(
      DmError,
    );
  });

  it('tracks unread count and updates readAt via markAsRead', async () => {
    const { prisma } = makeMockPrisma();
    const friendService = {
      areFriends: vi.fn(async () => true),
      getAcceptedFriendIds: vi.fn(async () => ['u2']),
    };
    const service = new DirectMessageService(prisma as never, friendService as never);

    await service.sendMessage('u1', 'u2', { content: 'پیام اول' });
    await service.sendMessage('u1', 'u2', { content: 'پیام دوم' });

    expect(await service.getUnreadTotal('u2')).toBe(2);

    const receipt = await service.markAsRead('u2', 'u1');
    expect(receipt.updatedCount).toBe(2);
    expect(receipt.pairKey).toBe(buildDmPairKey('u1', 'u2'));
    expect(await service.getUnreadTotal('u2')).toBe(0);
  });

  it('prunes old messages beyond 200 per conversation', async () => {
    const { prisma, messages } = makeMockPrisma();
    const friendService = {
      areFriends: vi.fn(async () => true),
      getAcceptedFriendIds: vi.fn(async () => ['u2']),
    };
    let t = Date.now();
    const service = new DirectMessageService(prisma as never, friendService as never, {
      now: () => (t += 1000),
    });

    for (let i = 0; i < DM_STORAGE_LIMIT + 15; i += 1) {
      await service.sendMessage('u1', 'u2', { content: `msg ${i}` });
      await new Promise((r) => setImmediate(r));
    }
    await new Promise((r) => setTimeout(r, 20));

    expect(messages.length).toBeLessThanOrEqual(DM_STORAGE_LIMIT);
  });
});
