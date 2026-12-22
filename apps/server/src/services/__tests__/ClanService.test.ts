import { describe, expect, it, vi } from 'vitest';
import {
  CHARACTERS,
  CLAN_CHAT_HISTORY_LIMIT,
  CLAN_CREATION_COST_GOLD,
  CLAN_DAILY_DONATION_LIMIT,
  CLAN_REQUEST_COOLDOWN_MS,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import type {
  IWalletProvider,
  WalletBalance,
  WalletOperationResult,
} from '../../adapters/wallet/IWalletProvider.js';
import type { BattlePassService } from '../BattlePassService.js';
import { ClanService, getUtcDateKey } from '../ClanService.js';

interface MemUser {
  id: string;
  externalId: string;
  username: string;
  trophies: number;
  gold: number;
  crystals: number;
  equippedFrameId: string;
  avatarHeroId?: string | null;
  collectorAvatarId?: string | null;
  deck?: Array<{ characterId: string; slotIndex: number }>;
  clanDonationsToday: number;
  clanDonationResetDate: string | null;
  lastCardRequestAt: Date | null;
  tournamentChampionships: number;
  totalMatchesPlayed: number;
  chatMutedUntil: Date | null;
}

interface MemClan {
  id: string;
  name: string;
  tag: string;
  description: string;
  badgeId: string;
  minTrophies: number;
  isOpen: boolean;
  totalTrophies: number;
  maxMembers: number;
  createdAt: Date;
}

interface MemMember {
  id: string;
  clanId: string;
  userId: string;
  role: string;
  donationsThisWeek: number;
  joinedAt: Date;
}

interface MemMessage {
  id: string;
  clanId: string;
  userId: string | null;
  type: string;
  content: string;
  cardId: string | null;
  requestedAmount: number | null;
  donatedAmount: number;
  donorIds: string[];
  createdAt: Date;
}

interface MemUserChar {
  userId: string;
  characterId: string;
  level: number;
  cardsCount: number;
}

function createClanTestEnv() {
  const users = new Map<string, MemUser>();
  const clans = new Map<string, MemClan>();
  const members = new Map<string, MemMember>();
  const messages: MemMessage[] = [];
  const userChars = new Map<string, MemUserChar>();
  const passXp = new Map<string, number>();

  let seq = 1;
  const charKey = (uid: string, cid: string) => `${uid}::${cid}`;

  const addUser = (
    id: string,
    username: string,
    gold = 1000,
    trophies = 200,
    totalMatchesPlayed = 5,
  ) => {
    users.set(id, {
      id,
      externalId: `ext_${id}`,
      username,
      trophies,
      gold,
      crystals: 100,
      equippedFrameId: 'frame_default',
      clanDonationsToday: 0,
      clanDonationResetDate: null,
      lastCardRequestAt: null,
      tournamentChampionships: 0,
      totalMatchesPlayed,
      chatMutedUntil: null,
    });
  };

  const setCards = (userId: string, characterId: string, cardsCount: number, level = 1) => {
    userChars.set(charKey(userId, characterId), { userId, characterId, level, cardsCount });
  };

  const getCards = (userId: string, characterId: string): number =>
    userChars.get(charKey(userId, characterId))?.cardsCount ?? 0;

  const findMemberByUser = (userId: string) =>
    Array.from(members.values()).find((m) => m.userId === userId) ?? null;

  const decorateUser = (u: MemUser) => ({
    ...u,
    clanMembership: findMemberByUser(u.id),
  });

  const decorateMessage = (m: MemMessage) => {
    const u = m.userId ? users.get(m.userId) : undefined;
    return {
      ...m,
      donorIds: [...m.donorIds],
      user: u
        ? {
            username: u.username,
            equippedFrameId: u.equippedFrameId,
            avatarHeroId: u.avatarHeroId ?? null,
            collectorAvatarId: u.collectorAvatarId ?? null,
            clanMembership: findMemberByUser(u.id),
          }
        : null,
    };
  };

  const prisma = {
    $transaction: vi.fn(async (fn: (tx: PrismaClient) => Promise<unknown>) => fn(prisma)),
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const u = users.get(where.id);
        return u ? decorateUser(u) : null;
      }),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { id: string } }) => {
        const u = users.get(where.id);
        if (!u) throw new Error('USER_NOT_FOUND');
        return decorateUser(u);
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MemUser> }) => {
        const u = users.get(where.id);
        if (!u) throw new Error('USER_NOT_FOUND');
        Object.assign(u, data);
        return decorateUser(u);
      }),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: {
            id: string;
            OR?: Array<{ lastCardRequestAt?: Date | null | { lte: Date } }>;
          };
          data: Partial<MemUser>;
        }) => {
          const u = users.get(where.id);
          if (!u) return { count: 0 };
          if (where.OR) {
            const matched = where.OR.some((cond) => {
              if (cond.lastCardRequestAt === null) return u.lastCardRequestAt === null;
              if (cond.lastCardRequestAt && 'lte' in cond.lastCardRequestAt) {
                return (
                  u.lastCardRequestAt !== null &&
                  u.lastCardRequestAt.getTime() <= cond.lastCardRequestAt.lte.getTime()
                );
              }
              return false;
            });
            if (!matched) return { count: 0 };
          }
          Object.assign(u, data);
          return { count: 1 };
        },
      ),
    },
    clan: {
      findFirst: vi.fn(async ({ where }: { where?: { name?: { equals?: string } } }) => {
        const target = where?.name?.equals?.toLowerCase();
        if (!target) return null;
        return Array.from(clans.values()).find((c) => c.name.toLowerCase() === target) ?? null;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id?: string; tag?: string } }) => {
        const clan = where.id
          ? clans.get(where.id)
          : Array.from(clans.values()).find((c) => c.tag === where.tag);
        if (!clan) return null;
        const clanMembers = Array.from(members.values())
          .filter((m) => m.clanId === clan.id)
          .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())
          .map((m) => ({
            ...m,
            user: users.get(m.userId)!,
          }));
        const clanMessages = messages
          .filter((m) => m.clanId === clan.id)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id))
          .slice(0, CLAN_CHAT_HISTORY_LIMIT)
          .map(decorateMessage);
        return {
          ...clan,
          _count: { members: clanMembers.length },
          members: clanMembers,
          messages: clanMessages,
        };
      }),
      findMany: vi.fn(async ({ where }: { where?: { tag?: { in?: string[] } } } = {}) => {
        const tagIn = where?.tag?.in;
        return Array.from(clans.values())
          .filter((c) => (tagIn ? tagIn.includes(c.tag) : true))
          .map((c) => {
            const clanMembers = Array.from(members.values())
              .filter((m) => m.clanId === c.id)
              .map((m) => ({ user: users.get(m.userId)! }));
            return { ...c, _count: { members: clanMembers.length }, members: clanMembers };
          });
      }),
      count: vi.fn(async ({ where }: { where?: { totalTrophies?: { gt?: number } } } = {}) => {
        const gt = where?.totalTrophies?.gt;
        return Array.from(clans.values()).filter((c) =>
          gt === undefined ? true : c.totalTrophies > gt,
        ).length;
      }),
      create: vi.fn(async ({ data }: { data: Omit<MemClan, 'id' | 'createdAt'> }) => {
        const clan: MemClan = {
          id: `clan_${seq++}`,
          ...data,
          createdAt: new Date(),
        };
        clans.set(clan.id, clan);
        return clan;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MemClan> }) => {
        const c = clans.get(where.id);
        if (!c) throw new Error('CLAN_NOT_FOUND');
        Object.assign(c, data);
        return c;
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        clans.delete(where.id);
        for (const [mid, m] of members) {
          if (m.clanId === where.id) members.delete(mid);
        }
        for (let i = messages.length - 1; i >= 0; i--) {
          if (messages[i]!.clanId === where.id) messages.splice(i, 1);
        }
        return {};
      }),
    },
    clanMember: {
      findUnique: vi.fn(async ({ where }: { where: { userId?: string; id?: string } }) => {
        const m = where.id
          ? members.get(where.id)
          : Array.from(members.values()).find((x) => x.userId === where.userId);
        if (!m) return null;
        return { ...m, user: users.get(m.userId)! };
      }),
      findMany: vi.fn(async ({ where }: { where: { clanId: string } }) =>
        Array.from(members.values())
          .filter((m) => m.clanId === where.clanId)
          .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())
          .map((m) => ({ ...m, user: users.get(m.userId)! })),
      ),
      create: vi.fn(async ({ data }: { data: Omit<MemMember, 'id' | 'joinedAt'> }) => {
        const m: MemMember = {
          id: `mem_${seq++}`,
          ...data,
          joinedAt: new Date(Date.now() + seq * 100),
        };
        members.set(m.id, m);
        return m;
      }),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { role?: string; donationsThisWeek?: { increment: number } };
        }) => {
          const m = members.get(where.id);
          if (!m) throw new Error('NOT_FOUND');
          if (data.role) m.role = data.role;
          if (data.donationsThisWeek?.increment) {
            m.donationsThisWeek += data.donationsThisWeek.increment;
          }
          return { ...m };
        },
      ),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        members.delete(where.id);
        return {};
      }),
    },
    clanMessage: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const found = messages.find((m) => m.id === where.id);
        return found ? decorateMessage(found) : null;
      }),
      findMany: vi.fn(
        async ({
          where,
          skip = 0,
        }: {
          where: { clanId: string; type?: string; createdAt?: { gte?: Date } };
          skip?: number;
        }) =>
          messages
            .filter((m) => {
              if (m.clanId !== where.clanId) return false;
              if (where.type && m.type !== where.type) return false;
              if (where.createdAt?.gte && m.createdAt.getTime() < where.createdAt.gte.getTime()) {
                return false;
              }
              return true;
            })
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id))
            .slice(skip)
            .map((m) => ({
              id: m.id,
              userId: m.userId,
              type: m.type,
              requestedAmount: m.requestedAmount,
              donatedAmount: m.donatedAmount,
              challengeStatus: null,
            })),
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            clanId: string;
            userId: string | null;
            type: string;
            content: string;
            cardId?: string | null;
            requestedAmount?: number | null;
            donatedAmount?: number;
            donorIds?: string[];
            createdAt?: Date;
          };
        }) => {
          const msg: MemMessage = {
            id: `msg_${String(seq++).padStart(4, '0')}`,
            clanId: data.clanId,
            userId: data.userId,
            type: data.type,
            content: data.content,
            cardId: data.cardId ?? null,
            requestedAmount: data.requestedAmount ?? null,
            donatedAmount: data.donatedAmount ?? 0,
            donorIds: Array.isArray(data.donorIds) ? [...data.donorIds] : [],
            createdAt: data.createdAt ?? new Date(Date.now() + seq),
          };
          messages.push(msg);
          return decorateMessage(msg);
        },
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string; donatedAmount?: number };
          data: { donatedAmount?: number; donorIds?: string[] };
        }) => {
          const msg = messages.find((m) => m.id === where.id);
          if (!msg) return { count: 0 };
          if (where.donatedAmount !== undefined && msg.donatedAmount !== where.donatedAmount) {
            return { count: 0 };
          }
          if (data.donatedAmount !== undefined) msg.donatedAmount = data.donatedAmount;
          if (data.donorIds !== undefined) msg.donorIds = [...data.donorIds];
          return { count: 1 };
        },
      ),
      deleteMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) => {
        const dropSet = new Set(where.id.in);
        let removed = 0;
        for (let i = messages.length - 1; i >= 0; i--) {
          if (dropSet.has(messages[i]!.id)) {
            messages.splice(i, 1);
            removed++;
          }
        }
        return { count: removed };
      }),
    },
    userCharacter: {
      findUnique: vi.fn(
        async ({ where }: { where: { userId_characterId: { userId: string; characterId: string } } }) => {
          const { userId, characterId } = where.userId_characterId;
          return userChars.get(charKey(userId, characterId)) ?? null;
        },
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { userId: string; characterId: string; cardsCount?: { gte: number } };
          data: { cardsCount: { decrement: number } };
        }) => {
          const row = userChars.get(charKey(where.userId, where.characterId));
          if (!row) return { count: 0 };
          if (where.cardsCount?.gte !== undefined && row.cardsCount < where.cardsCount.gte) {
            return { count: 0 };
          }
          row.cardsCount -= data.cardsCount.decrement;
          return { count: 1 };
        },
      ),
      upsert: vi.fn(
        async ({
          where,
          update,
          create,
        }: {
          where: { userId_characterId: { userId: string; characterId: string } };
          update: { cardsCount: { increment: number } };
          create: MemUserChar;
        }) => {
          const key = charKey(where.userId_characterId.userId, where.userId_characterId.characterId);
          const existing = userChars.get(key);
          if (existing) {
            existing.cardsCount += update.cardsCount.increment;
            return existing;
          }
          userChars.set(key, { ...create });
          return create;
        },
      ),
    },
  } as unknown as PrismaClient;

  const wallet: IWalletProvider = {
    providerName: 'mock_clan_test',
    getBalance: vi.fn(async (externalUserId): Promise<WalletBalance> => {
      const u = Array.from(users.values()).find((x) => x.externalId === externalUserId);
      return {
        externalUserId,
        gold: u?.gold ?? 0,
        crystals: u?.crystals ?? 0,
        tomanMock: 0,
      };
    }),
    debit: vi.fn(async (req): Promise<WalletOperationResult> => {
      const u = Array.from(users.values()).find((x) => x.externalId === req.externalUserId);
      if (!u) throw new Error('USER_NOT_FOUND');
      if (req.currency === 'gold') {
        if (u.gold < req.amount) throw new Error('INSUFFICIENT_GOLD');
        u.gold -= req.amount;
      }
      return {
        transactionId: `tx_${seq++}`,
        idempotencyKey: req.idempotencyKey,
        currency: req.currency,
        amount: req.amount,
        balanceAfter: u.gold,
        replayed: false,
      };
    }),
    credit: vi.fn(async (req): Promise<WalletOperationResult> => {
      const u = Array.from(users.values()).find((x) => x.externalId === req.externalUserId);
      if (!u) throw new Error('USER_NOT_FOUND');
      if (req.currency === 'gold') {
        u.gold += req.amount;
      }
      return {
        transactionId: `tx_${seq++}`,
        idempotencyKey: req.idempotencyKey,
        currency: req.currency,
        amount: req.amount,
        balanceAfter: u.gold,
        replayed: false,
      };
    }),
  };

  const battlePassService = {
    addXp: vi.fn(async (userId: string, amount: number) => {
      passXp.set(userId, (passXp.get(userId) ?? 0) + amount);
      return {};
    }),
  } as unknown as BattlePassService;

  const service = new ClanService(prisma, wallet, battlePassService);

  return {
    service,
    prisma,
    users,
    clans,
    members,
    messages,
    passXp,
    addUser,
    setCards,
    getCards,
  };
}

const commonHero = CHARACTERS.find((c) => c.rarity === 'common')!;
const rareHero = CHARACTERS.find((c) => c.rarity === 'rare')!;
const epicHero = CHARACTERS.find((c) => c.rarity === 'epic')!;
const legendaryHero = CHARACTERS.find((c) => c.rarity === 'legendary')!;

describe('ClanService — Phase 3 Step 1', () => {
  it('creates a clan, deducts 500 gold, assigns LEADER, logs system message, and validates uniqueness/tag', async () => {
    const env = createClanTestEnv();
    env.addUser('u1', 'LeaderOne', 800, 300);
    env.addUser('u2', 'PoorUser', 200, 100);
    env.addUser('u3', 'DupUser', 1000, 100);

    await expect(
      env.service.createClan('u2', { name: 'ارتش سایه', tag: 'SHDW' }),
    ).rejects.toThrow('INSUFFICIENT_GOLD');

    await expect(
      env.service.createClan('u1', { name: 'ارتش سایه', tag: 'ab' }),
    ).rejects.toThrow('CLAN_TAG_INVALID');

    const created = await env.service.createClan('u1', {
      name: 'ارتش سایه',
      tag: 'shdw',
      badgeId: 'badge_shadow',
      minTrophies: 100,
    });

    expect(created.clan.tag).toBe('SHDW');
    expect(created.clan.myRole).toBe('LEADER');
    expect(env.users.get('u1')!.gold).toBe(800 - CLAN_CREATION_COST_GOLD);
    expect(created.systemMessage?.type).toBe('SYSTEM');

    await expect(
      env.service.createClan('u3', { name: 'ارتش سایه', tag: 'OTHR' }),
    ).rejects.toThrow('CLAN_NAME_TAKEN');
    await expect(
      env.service.createClan('u3', { name: 'کلن دوم', tag: 'SHDW' }),
    ).rejects.toThrow('CLAN_TAG_TAKEN');
  });

  it('accepts alphanumeric 3-5 char clan tags with at least one letter, rejects invalid ones, and suggests only free tags', async () => {
    const env = createClanTestEnv();
    env.addUser('u1', 'LeaderOne', 2000, 300);
    env.addUser('u2', 'LeaderTwo', 2000, 300);

    // رد تگ صرفاً عددی، کاراکتر غیرمجاز، کوتاه‌تر از ۳ و بلندتر از ۵
    for (const invalidTag of ['1234', '12345', 'SH@DW', 'AB', 'ABCDEF']) {
      await expect(
        env.service.createClan('u1', { name: 'کلن تست', tag: invalidTag }),
      ).rejects.toThrow('CLAN_TAG_INVALID');
    }

    // پذیرش تگ ترکیبی حروف و عدد ۵ کاراکتری
    const created = await env.service.createClan('u1', { name: 'ارتش سایه ۷', tag: 'shdw7' });
    expect(created.clan.tag).toBe('SHDW7');

    // ساخت چند کلن با تگ‌های واریانت نزدیک به SHDW تا از پیشنهادها حذف شوند
    await env.service.createClan('u2', { name: 'کلن دوم', tag: 'SHDW9' });

    const suggestions = await env.service.suggestAvailableTags({
      preferredTag: 'SHDW',
      count: 4,
    });
    expect(suggestions).toHaveLength(4);
    expect(new Set(suggestions).size).toBe(4);
    expect(suggestions).not.toContain('SHDW');
    expect(suggestions).not.toContain('SHDW7');
    expect(suggestions).not.toContain('SHDW9');
    for (const tag of suggestions) {
      expect(tag).toMatch(/^[A-Z0-9]{3,5}$/);
      expect(tag).toMatch(/[A-Z]/);
    }
    // فقط یک کوئری واحد findMany برای بررسی تگ‌ها
    expect(env.prisma.clan.findMany).toHaveBeenCalledTimes(1);

    // پیشنهاد بدون preferredTag از لیست مانهوایی/گیمینگ
    const genericSuggestions = await env.service.suggestAvailableTags({ count: 4 });
    expect(genericSuggestions).toHaveLength(4);
    for (const tag of genericSuggestions) {
      expect(tag).toMatch(/^[A-Z0-9]{3,5}$/);
      expect(tag).toMatch(/[A-Z]/);
      expect(tag).not.toBe('SHDW7');
      expect(tag).not.toBe('SHDW9');
    }
  });

  it('transfers leadership to oldest CO_LEADER when leader leaves, and deletes clan when last member leaves', async () => {
    const env = createClanTestEnv();
    env.addUser('u1', 'Leader', 1000, 500);
    env.addUser('u2', 'MemberOld', 1000, 300);
    env.addUser('u3', 'CoLeader', 1000, 400);

    const { clanId } = await env.service.createClan('u1', { name: 'شکارچیان', tag: 'HUNT' });
    await env.service.joinClan('u2', clanId);
    await env.service.joinClan('u3', clanId);
    await env.service.updateMemberRole('u1', 'u3', 'promote');

    const leave1 = await env.service.leaveClan('u1');
    expect(leave1.clanDeleted).toBe(false);
    expect(leave1.newLeaderUserId).toBe('u3');

    const leave2 = await env.service.leaveClan('u3');
    expect(leave2.newLeaderUserId).toBe('u2');

    const leave3 = await env.service.leaveClan('u2');
    expect(leave3.clanDeleted).toBe(true);
    expect(env.clans.size).toBe(0);
  });

  it('keeps at most 200 chat messages per clan in storage while returning 100 to players', async () => {
    const env = createClanTestEnv();
    env.addUser('u1', 'Chatter', 1000, 100);
    const { clanId } = await env.service.createClan('u1', { name: 'چت کلن', tag: 'CHAT' });

    for (let i = 0; i < 215; i++) {
      await env.service.sendMessage('u1', `پیام شماره ${i}`);
    }
    await new Promise((r) => setImmediate(r));

    const storedForClan = env.messages.filter((m) => m.clanId === clanId);
    expect(storedForClan.length).toBeLessThanOrEqual(200);
    const myClan = await env.service.getMyClan('u1');
    expect(myClan.clan?.messages.length).toBeLessThanOrEqual(CLAN_CHAT_HISTORY_LIMIT);
  });

  it('blocks Epic and Legendary card requests and enforces the 7-hour cooldown', async () => {
    const env = createClanTestEnv();
    env.addUser('u1', 'Requester', 1000, 200);
    await env.service.createClan('u1', { name: 'تعادل', tag: 'BLNC' });

    await expect(env.service.requestCard('u1', epicHero.id)).rejects.toThrow(
      'CARD_RARITY_NOT_REQUESTABLE',
    );
    await expect(env.service.requestCard('u1', legendaryHero.id)).rejects.toThrow(
      'CARD_RARITY_NOT_REQUESTABLE',
    );

    const t0 = new Date('2026-12-20T10:00:00.000Z');
    const req = await env.service.requestCard('u1', commonHero.id, t0);
    expect(req.message.requestedAmount).toBe(6);

    // ۶ ساعت و ۵۹ دقیقه بعد هنوز روی کول‌داون است
    const tooEarly = new Date(t0.getTime() + CLAN_REQUEST_COOLDOWN_MS - 60_000);
    await expect(env.service.requestCard('u1', rareHero.id, tooEarly)).rejects.toThrow(
      'CARD_REQUEST_COOLDOWN_ACTIVE',
    );

    // بعد از ۷ ساعت مجاز می‌شود
    const allowed = new Date(t0.getTime() + CLAN_REQUEST_COOLDOWN_MS);
    const req2 = await env.service.requestCard('u1', rareHero.id, allowed);
    expect(req2.message.requestedAmount).toBe(2);
  });

  it('transfers cards atomically, grants rewards (+15g/+5xp Common, +40g/+10xp Rare), and enforces per-request (2) & daily (12) caps', async () => {
    const env = createClanTestEnv();
    env.addUser('req', 'Requester', 1000, 200);
    env.addUser('donor', 'Donor', 1000, 200);
    env.setCards('donor', commonHero.id, 30);
    env.setCards('donor', rareHero.id, 5);
    env.setCards('req', commonHero.id, 0);
    env.setCards('req', rareHero.id, 0);

    const { clanId } = await env.service.createClan('req', { name: 'اهداگران', tag: 'GIFT' });
    await env.service.joinClan('donor', clanId);

    const day1 = new Date('2026-12-20T12:00:00.000Z');
    const commonReq = await env.service.requestCard('req', commonHero.id, day1);

    // خود-اهدا ممنوع است
    await expect(
      env.service.donateCard('req', commonReq.message.id, day1),
    ).rejects.toThrow('CANNOT_DONATE_TO_SELF');

    // اهدای اول و دوم Common موفق (+15 سکه و +5 XP برای هرکدام)
    const d1 = await env.service.donateCard('donor', commonReq.message.id, day1);
    expect(d1.reward).toEqual({
      gold: 15,
      passXp: 5,
      cardId: commonHero.id,
      rarity: 'common',
    });
    const d2 = await env.service.donateCard('donor', commonReq.message.id, day1);
    expect(d2.message.donatedAmount).toBe(2);
    expect(env.getCards('donor', commonHero.id)).toBe(28);
    expect(env.getCards('req', commonHero.id)).toBe(2);
    expect(env.users.get('donor')!.gold).toBe(1030);
    expect(env.passXp.get('donor')).toBe(10);

    // اهدای سوم به همان درخواست ممنوع است
    await expect(
      env.service.donateCard('donor', commonReq.message.id, day1),
    ).rejects.toThrow('REQUEST_DONOR_LIMIT_REACHED');

    // تست پاداش Rare (+40 سکه و +10 XP)
    const rareReq = await env.service.requestCard(
      'req',
      rareHero.id,
      new Date(day1.getTime() + CLAN_REQUEST_COOLDOWN_MS),
    );
    const dRare = await env.service.donateCard(
      'donor',
      rareReq.message.id,
      new Date(day1.getTime() + CLAN_REQUEST_COOLDOWN_MS),
    );
    expect(dRare.reward.gold).toBe(40);
    expect(dRare.reward.passXp).toBe(10);
    expect(env.users.get('donor')!.gold).toBe(1070);
    expect(env.passXp.get('donor')).toBe(20);

    // پر کردن سقف روزانه ۱۲ اهدا
    const donorUser = env.users.get('donor')!;
    donorUser.clanDonationsToday = CLAN_DAILY_DONATION_LIMIT;
    donorUser.clanDonationResetDate = getUtcDateKey(day1);

    await expect(
      env.service.donateCard('donor', rareReq.message.id, day1),
    ).rejects.toThrow('DONATION_DAILY_LIMIT_REACHED');

    // در روز بعدی (UTC) سقف روزانه ریست می‌شود و اهدا دوباره ممکن است
    const day2 = new Date('2026-12-21T01:00:00.000Z');
    const dAfterReset = await env.service.donateCard('donor', rareReq.message.id, day2);
    expect(dAfterReset.donationState.donationsToday).toBe(1);
    expect(dAfterReset.message.donatedAmount).toBe(2);
  });

  it('rejects donating Epic or Legendary card even if a forged request message existed', async () => {
    const env = createClanTestEnv();
    env.addUser('req', 'ReqUser', 1000, 100);
    env.addUser('donor', 'DonorUser', 1000, 100);
    env.setCards('donor', epicHero.id, 5);
    const { clanId } = await env.service.createClan('req', { name: 'امنیت', tag: 'SAFE' });
    await env.service.joinClan('donor', clanId);

    env.messages.push({
      id: 'forged_epic_msg',
      clanId,
      userId: 'req',
      type: 'DONATION_REQUEST',
      content: 'forged',
      cardId: epicHero.id,
      requestedAmount: 1,
      donatedAmount: 0,
      donorIds: [],
      createdAt: new Date(),
    });

    await expect(
      env.service.donateCard('donor', 'forged_epic_msg'),
    ).rejects.toThrow('CARD_RARITY_NOT_REQUESTABLE');
  });

  it('returns public clan profile with globalRank, weekly totals, topDonor, champions, presenceStatus, and viewerMembership', async () => {
    const env = createClanTestEnv();
    env.addUser('strongLeader', 'StrongLead', 1000, 1200);
    env.addUser('leader', 'LeaderA', 1000, 400);
    env.addUser('member', 'MemberB', 1000, 900);
    env.addUser('outsider', 'OutsiderC', 1000, 500);
    env.users.get('member')!.tournamentChampionships = 2;

    await env.service.createClan('strongLeader', {
      name: 'کلن برتر',
      tag: 'TOPX',
      minTrophies: 0,
      isOpen: true,
    });
    const { clanId } = await env.service.createClan('leader', {
      name: 'کلن شکارچیان',
      tag: 'HUNT',
      description: 'فقط برای نبرد',
      minTrophies: 300,
      isOpen: true,
    });
    await env.service.joinClan('member', clanId);
    // مجموع کاپ: 1200 vs 1300 -> کلن شکارچیان رتبه ۱ است
    env.setCards('leader', commonHero.id, 5);
    const now = new Date('2026-12-21T10:00:00.000Z');
    const req = await env.service.requestCard('member', commonHero.id, now);
    await env.service.donateCard('leader', req.message.id, now);

    const presenceMap = new Map<string, 'online' | 'in_match' | 'offline'>([
      ['leader', 'online'],
      ['member', 'in_match'],
    ]);

    const profileAsOutsider = await env.service.getClanProfile('outsider', clanId, presenceMap, now);
    expect(profileAsOutsider.name).toBe('کلن شکارچیان');
    expect(profileAsOutsider.tag).toBe('HUNT');
    expect(profileAsOutsider.joinType).toBe('OPEN');
    expect(profileAsOutsider.globalRank).toBe(1);
    expect(profileAsOutsider.weeklyTotalDonations).toBe(1);
    expect(profileAsOutsider.topDonor).toEqual({
      userId: 'leader',
      username: 'LeaderA',
      weeklyDonations: 1,
    });
    expect(profileAsOutsider.champions).toHaveLength(1);
    expect(profileAsOutsider.champions[0]!.username).toBe('MemberB');
    expect(profileAsOutsider.champions[0]!.tournamentChampionships).toBe(2);
    // مرتب‌شده بر اساس کاپ نزولی
    expect(profileAsOutsider.members[0]!.userId).toBe('member');
    expect(profileAsOutsider.members[0]!.presenceStatus).toBe('in_match');
    expect(profileAsOutsider.members[0]!.weeklyReceived).toBe(1);
    expect(profileAsOutsider.members[1]!.userId).toBe('leader');
    expect(profileAsOutsider.members[1]!.presenceStatus).toBe('online');
    expect(profileAsOutsider.members[1]!.weeklyDonated).toBe(1);
    expect(profileAsOutsider.viewerMembership).toEqual({
      isMember: false,
      myRole: null,
      canJoin: true,
    });
  });

  it('exposes exact nextCardRequestAt on requestCard and getMyClan and clears after cooldown', async () => {
    const env = createClanTestEnv();
    env.addUser('u1', 'Requester', 1000, 200);
    await env.service.createClan('u1', { name: 'زمان‌سنج', tag: 'TIME' });

    const before = await env.service.getMyClan('u1', new Date('2026-12-21T08:00:00.000Z'));
    expect(before.nextCardRequestAt).toBeNull();

    const t0 = new Date('2026-12-21T08:00:00.000Z');
    const req = await env.service.requestCard('u1', commonHero.id, t0);
    const expectedIso = new Date(t0.getTime() + CLAN_REQUEST_COOLDOWN_MS).toISOString();
    expect(req.nextCardRequestAt).toBe(expectedIso);
    expect(req.donationState.nextCardRequestAt).toBe(expectedIso);

    const during = await env.service.getMyClan('u1', new Date(t0.getTime() + 60_000));
    expect(during.nextCardRequestAt).toBe(expectedIso);
    expect(during.donationState.canRequestCard).toBe(false);

    const after = await env.service.getMyClan('u1', new Date(t0.getTime() + CLAN_REQUEST_COOLDOWN_MS + 1));
    expect(after.nextCardRequestAt).toBeNull();
    expect(after.donationState.canRequestCard).toBe(true);
  });

  it('includes real avatarHeroId, collectorAvatarId, avatarFrameId, senderRole, and fallbackHeroId in clan chat and member lists', async () => {
    const env = createClanTestEnv();
    env.addUser('leader', 'ShadowLead', 1000, 600);
    env.addUser('member', 'HeroMember', 1000, 400);

    const leaderUser = env.users.get('leader')!;
    leaderUser.equippedFrameId = 'frame_shadow_monarch_gold';
    leaderUser.avatarHeroId = commonHero.id;
    leaderUser.collectorAvatarId = 'avatar_shadow_eye';
    leaderUser.deck = [{ characterId: rareHero.id, slotIndex: 0 }];

    const memberUser = env.users.get('member')!;
    memberUser.equippedFrameId = 'frame_plum_blossom';
    memberUser.avatarHeroId = null;
    memberUser.collectorAvatarId = null;
    memberUser.deck = [{ characterId: commonHero.id, slotIndex: 0 }];

    const { clanId } = await env.service.createClan('leader', { name: 'آواتار کلن', tag: 'AVTR' });
    await env.service.joinClan('member', clanId);
    await env.service.updateMemberRole('leader', 'member', 'promote');

    const sentMsg = await env.service.sendMessage('leader', 'سلام کلن!');
    expect(sentMsg.avatarFrameId).toBe('frame_shadow_monarch_gold');
    expect(sentMsg.avatarHeroId).toBe(commonHero.id);
    expect(sentMsg.collectorAvatarId).toBe('avatar_shadow_eye');
    expect(sentMsg.senderRole).toBe('LEADER');

    const myClan = await env.service.getMyClan('leader');
    const leaderMem = myClan.clan!.members.find((m) => m.userId === 'leader')!;
    const memberMem = myClan.clan!.members.find((m) => m.userId === 'member')!;
    expect(leaderMem.avatarFrameId).toBe('frame_shadow_monarch_gold');
    expect(leaderMem.avatarHeroId).toBe(commonHero.id);
    expect(leaderMem.collectorAvatarId).toBe('avatar_shadow_eye');
    expect(leaderMem.fallbackHeroId).toBe(rareHero.id);
    expect(memberMem.avatarFrameId).toBe('frame_plum_blossom');
    expect(memberMem.avatarHeroId).toBeNull();
    expect(memberMem.fallbackHeroId).toBe(commonHero.id);

    const chatMsg = myClan.clan!.messages.find((m) => m.id === sentMsg.id)!;
    expect(chatMsg.avatarHeroId).toBe(commonHero.id);
    expect(chatMsg.collectorAvatarId).toBe('avatar_shadow_eye');
    expect(chatMsg.avatarFrameId).toBe('frame_shadow_monarch_gold');
    expect(chatMsg.senderRole).toBe('LEADER');

    const pubProfile = await env.service.getClanProfile('member', clanId);
    const pubLeader = pubProfile.members.find((m) => m.userId === 'leader')!;
    expect(pubLeader.avatarHeroId).toBe(commonHero.id);
    expect(pubLeader.collectorAvatarId).toBe('avatar_shadow_eye');
    expect(pubLeader.avatarFrameId).toBe('frame_shadow_monarch_gold');
    expect(pubLeader.fallbackHeroId).toBe(rareHero.id);
  });

  it('blocks chatMutedUntil users from sending clan messages and prevents rapid duplicates', async () => {
    const env = createClanTestEnv();
    env.addUser('leader', 'رهبر');
    env.addUser('muted', 'میوت');

    const { clanId } = await env.service.createClan('leader', { name: 'کلن امنیت', tag: 'SECR' });
    await env.service.joinClan('muted', clanId);

    const futureMute = new Date(Date.now() + 60_000);
    env.users.get('muted')!.chatMutedUntil = futureMute;

    await expect(env.service.sendMessage('muted', 'سلام')).rejects.toThrow('CHAT_MUTED');

    const t0 = new Date('2026-12-20T12:00:00.000Z');
    await env.service.sendMessage('leader', 'سلام دوستان', t0);
    await expect(
      env.service.sendMessage('leader', 'سلام دوستان', new Date(t0.getTime() + 2_000)),
    ).rejects.toThrow('CLAN_MESSAGE_DUPLICATE');

    // بعد از ۵ ثانیه دوباره مجاز است
    const ok = await env.service.sendMessage('leader', 'سلام دوستان', new Date(t0.getTime() + 5_500));
    expect(ok.content).toBe('سلام دوستان');
  });

  it('preserves unfulfilled DONATION_REQUEST messages when pruning beyond 100 messages', async () => {
    const env = createClanTestEnv();
    env.addUser('leader', 'رهبر');
    const commonHero = CHARACTERS.find((c) => c.rarity === 'common')!;
    const { clanId } = await env.service.createClan('leader', { name: 'کلن هرس', tag: 'PRUN' });

    const reqRes = await env.service.requestCard('leader', commonHero.id);

    for (let i = 0; i < CLAN_CHAT_HISTORY_LIMIT + 15; i += 1) {
      await env.service.sendMessage('leader', `پیام شماره ${i}`);
    }
    // صبر برای اجرای async pruneMessages
    await new Promise((r) => setTimeout(r, 20));

    expect(env.messages.some((m) => m.id === reqRes.message.id)).toBe(true);
  });

  it('requires at least 3 played matches for requesting or donating cards', async () => {
    const env = createClanTestEnv();
    env.addUser('vet', 'کهنه‌کار', 1000, 200, 5);
    env.addUser('alt', 'اکانت‌جدید', 1000, 200, 1);

    const commonHero = CHARACTERS.find((c) => c.rarity === 'common')!;
    env.setCards('alt', commonHero.id, 5);
    env.setCards('vet', commonHero.id, 5);

    const { clanId } = await env.service.createClan('vet', { name: 'کلن ضد فارم', tag: 'FARM' });
    await env.service.joinClan('alt', clanId);

    // اکانت جدید با ۱ نبرد نمی‌تواند درخواست کارت بدهد
    await expect(env.service.requestCard('alt', commonHero.id)).rejects.toThrow(
      'CLAN_DONATION_MIN_MATCHES_REQUIRED',
    );

    // بازیکن قدیمی با ۵ نبرد می‌تواند درخواست بدهد
    const req = await env.service.requestCard('vet', commonHero.id);

    // اکانت جدید با ۱ نبرد نمی‌تواند اهدا کند
    await expect(env.service.donateCard('alt', req.message.id)).rejects.toThrow(
      'CLAN_DONATION_MIN_MATCHES_REQUIRED',
    );
  });
});
