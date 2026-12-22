import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import type { IAuthProvider } from '../../adapters/auth/IAuthProvider.js';
import type { ClanService } from '../../services/ClanService.js';
import type { EconomyService } from '../../services/EconomyService.js';
import { GlobalChatService } from '../../services/GlobalChatService.js';
import { registerSocketHandlers, type ArenaServer } from '../handlers.js';

type EventHandler = (...args: unknown[]) => unknown;

function createMockSocket(id: string, dbUserId: string, username: string) {
  const listeners = new Map<string, EventHandler[]>();
  const rooms = new Set<string>([id]);
  const emitted: Array<{ event: string; payload: unknown }> = [];

  const socket = {
    id,
    connected: true,
    handshake: { auth: {} },
    rooms,
    data: {
      userId: `ext_${dbUserId}`,
      dbUserId,
      externalId: `ext_${dbUserId}`,
      username,
      trophies: 1000,
    } as Record<string, unknown>,
    on: vi.fn((event: string, fn: EventHandler) => {
      const list = listeners.get(event) ?? [];
      list.push(fn);
      listeners.set(event, list);
      return socket;
    }),
    use: vi.fn(),
    join: vi.fn((room: string) => {
      rooms.add(room);
    }),
    leave: vi.fn((room: string) => {
      rooms.delete(room);
    }),
    emit: vi.fn((event: string, payload: unknown) => {
      emitted.push({ event, payload });
      return true;
    }),
    trigger: async (event: string, ...args: unknown[]) => {
      for (const fn of listeners.get(event) ?? []) {
        await fn(...args);
      }
    },
    emitted,
  };

  return socket;
}

describe('Socket chat room instant broadcast', () => {
  it('auto-joins connected sockets to user, clan, and global chat rooms and broadcasts instantly to both sockets', async () => {
    const socketsMap = new Map<string, ReturnType<typeof createMockSocket>>();
    let onConnection: ((socket: ReturnType<typeof createMockSocket>) => void) | undefined;

    const io = {
      sockets: { sockets: socketsMap },
      use: vi.fn(),
      on: vi.fn((event: string, fn: (socket: ReturnType<typeof createMockSocket>) => void) => {
        if (event === 'connection') onConnection = fn;
      }),
      to: vi.fn((room: string) => ({
        emit: vi.fn((event: string, payload: unknown) => {
          for (const s of socketsMap.values()) {
            if (s.rooms.has(room)) {
              s.emit(event, payload);
            }
          }
        }),
      })),
      emit: vi.fn(),
    } as unknown as ArenaServer;

    const users = new Map([
      [
        'u1',
        {
          id: 'u1',
          username: 'آرش',
          playerTag: 'ARASH1',
          trophies: 1200,
          equippedFrameId: 'frame_default',
          avatarHeroId: null,
          collectorAvatarId: null,
          deck: [{ characterId: 'han_yoojin' }],
          titleId: 'title_rookie',
          chatStyleId: 'chat_default',
          chatMutedUntil: null,
          cosmetics: [],
          clanMembership: { clanId: 'clan_1', role: 'LEADER', clan: { tag: 'MANH', badgeId: 'badge_shadow' } },
        },
      ],
      [
        'u2',
        {
          id: 'u2',
          username: 'کیان',
          playerTag: 'KIAN1',
          trophies: 1150,
          equippedFrameId: 'frame_default',
          avatarHeroId: null,
          collectorAvatarId: null,
          deck: [{ characterId: 'jin_taekyung' }],
          titleId: 'title_rookie',
          chatStyleId: 'chat_default',
          chatMutedUntil: null,
          cosmetics: [],
          clanMembership: { clanId: 'clan_1', role: 'MEMBER', clan: { tag: 'MANH', badgeId: 'badge_shadow' } },
        },
      ],
    ]);

    const prisma = {
      user: {
        findUnique: vi.fn(async ({ where }: { where: { id: string } }) => users.get(where.id) ?? null),
      },
    } as unknown as PrismaClient;

    const globalChatService = new GlobalChatService(prisma);
    const clanService = {
      getUserClanId: vi.fn(async () => 'clan_1'),
      sendMessage: vi.fn(async (userId: string, content: string) => ({
        id: 'cm_1',
        clanId: 'clan_1',
        userId,
        username: users.get(userId)?.username ?? null,
        userRole: 'MEMBER' as const,
        userFrameId: 'frame_default',
        fallbackHeroId: users.get(userId)?.deck?.[0]?.characterId ?? null,
        type: 'CHAT' as const,
        content,
        cardId: null,
        cardRarity: null,
        requestedAmount: null,
        donatedAmount: 0,
        donorIds: [],
        createdAt: new Date().toISOString(),
      })),
    } as unknown as ClanService;

    registerSocketHandlers(io, {
      prisma,
      authProvider: {} as IAuthProvider,
      economyService: {} as EconomyService,
      clanService,
      globalChatService,
    });

    const s1 = createMockSocket('sock_1', 'u1', 'آرش');
    const s2 = createMockSocket('sock_2', 'u2', 'کیان');
    socketsMap.set(s1.id, s1);
    socketsMap.set(s2.id, s2);

    onConnection?.(s1);
    onConnection?.(s2);

    // Wait one microtask for async clanId lookup on connect
    await Promise.resolve();
    await Promise.resolve();

    expect(s1.rooms.has('user:u1')).toBe(true);
    expect(s2.rooms.has('user:u2')).toBe(true);
    expect(s1.rooms.has('clan:clan_1')).toBe(true);
    expect(s2.rooms.has('clan:clan_1')).toBe(true);
    expect(s1.rooms.has('global:1')).toBe(true);
    expect(s2.rooms.has('global:1')).toBe(true);

    // Send global chat message from s1 -> both s1 and s2 receive it instantly
    await s1.trigger('global_chat:send', { content: 'سلام یعنی همه آنلاینن؟' });
    expect(s1.emitted.some((e) => e.event === 'global_chat:message_new')).toBe(true);
    expect(s2.emitted.some((e) => e.event === 'global_chat:message_new')).toBe(true);

    // Send clan chat message from s1 -> both s1 and s2 receive it instantly
    await s1.trigger('clan:send_message', { content: 'سلام هم‌کلنی!' });
    expect(s1.emitted.some((e) => e.event === 'clan:message_new')).toBe(true);
    expect(s2.emitted.some((e) => e.event === 'clan:message_new')).toBe(true);
  });
});
