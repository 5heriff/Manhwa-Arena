import { describe, expect, it, vi } from 'vitest';
import {
  CHARACTERS,
  PLAYER_TAG_ALPHABET,
  PLAYER_TAG_LENGTH,
  PROFILE_BIO_MAX_LEN,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import type { IWalletProvider } from '../../adapters/wallet/IWalletProvider.js';
import { EconomyService } from '../EconomyService.js';
import {
  ProfileService,
  generatePlayerTag,
  generateUniquePlayerTag,
  normalizePlayerTag,
  sanitizeBio,
} from '../ProfileService.js';
import type { RealtimeSyncService } from '../RealtimeSyncService.js';
import { defaultProfanityFilter } from '../../utils/ProfanityFilter.js';

interface MemUser {
  id: string;
  externalId: string;
  playerTag: string;
  username: string;
  bio: string | null;
  avatarHeroId: string | null;
  showcaseHeroId: string | null;
  trophies: number;
  peakTrophies: number;
  bestWinStreak: number;
  currentWinStreak: number;
  highestPveStage: number;
  tournamentBestWins: number;
  tournamentChampionships: number;
  gold: number;
  crystals: number;
  chestCycleIndex: number;
  totalMatchesPlayed: number;
  pveMaxStageUnlocked: number;
  claimedPveStages: number[];
  pvpGoldWinsToday: number;
  pvpGoldLastResetDate: string | null;
  equippedFrameId: string;
  createdAt: Date;
}

interface MemClan {
  id: string;
  name: string;
  tag: string;
  badgeId: string;
  minTrophies: number;
  totalTrophies: number;
  maxMembers: number;
}

interface MemClanMember {
  id: string;
  clanId: string;
  userId: string;
  role: string;
  donationsThisWeek: number;
}

interface MemClanInvite {
  id: string;
  clanId: string;
  inviterId: string;
  inviteeId: string;
  status: string;
  createdAt: Date;
}

function createProfileTestEnv() {
  const users = new Map<string, MemUser>();
  const userChars = new Map<string, { characterId: string; level: number }[]>();
  const userDecks = new Map<string, { slotIndex: number; characterId: string }[]>();
  const userCosmetics = new Set<string>();
  const clans = new Map<string, MemClan>();
  const clanMembers = new Map<string, MemClanMember>(); // key: userId
  const clanInvites = new Map<string, MemClanInvite>(); // key: inviteId
  const clanMessages: Array<{
    id: string;
    clanId: string;
    userId: string | null;
    type: string;
    content: string;
    createdAt: Date;
  }> = [];
  const matchLogs: Array<{
    matchId: string;
    mode: string;
    player1Id: string | null;
    player2Id: string | null;
    winnerSide: string;
  }> = [];

  let seq = 1;

  const starterHero = CHARACTERS[0]!;
  const secondHero = CHARACTERS[1]!;
  const lockedHero = CHARACTERS[CHARACTERS.length - 1]!;

  const addUser = (overrides: Partial<MemUser> & { id: string; username: string; playerTag: string }) => {
    const u: MemUser = {
      externalId: `ext_${overrides.id}`,
      bio: null,
      avatarHeroId: null,
      showcaseHeroId: null,
      trophies: 100,
      peakTrophies: 100,
      bestWinStreak: 0,
      currentWinStreak: 0,
      highestPveStage: 0,
      tournamentBestWins: 0,
      tournamentChampionships: 0,
      gold: 500,
      crystals: 100,
      chestCycleIndex: 0,
      totalMatchesPlayed: 0,
      pveMaxStageUnlocked: 1,
      claimedPveStages: [],
      pvpGoldWinsToday: 0,
      pvpGoldLastResetDate: null,
      equippedFrameId: 'frame_default',
      createdAt: new Date('2026-12-01T00:00:00Z'),
      ...overrides,
    };
    users.set(u.id, u);
    userChars.set(u.id, [
      { characterId: starterHero.id, level: 2 },
      { characterId: secondHero.id, level: 3 },
    ]);
    userDecks.set(u.id, [
      { slotIndex: 0, characterId: starterHero.id },
      { slotIndex: 1, characterId: secondHero.id },
    ]);
    return u;
  };

  const addClan = (overrides: Partial<MemClan> & { id: string; name: string; tag: string }) => {
    const c: MemClan = {
      badgeId: 'badge_shadow',
      minTrophies: 0,
      totalTrophies: 0,
      maxMembers: 30,
      ...overrides,
    };
    clans.set(c.id, c);
    return c;
  };

  const addClanMember = (clanId: string, userId: string, role: string, donationsThisWeek = 0) => {
    const m: MemClanMember = {
      id: `cm_${seq++}`,
      clanId,
      userId,
      role,
      donationsThisWeek,
    };
    clanMembers.set(userId, m);
    return m;
  };

  const getClanMemberCount = (clanId: string) =>
    Array.from(clanMembers.values()).filter((m) => m.clanId === clanId).length;

  const hydrateUser = (u: MemUser) => {
    const cm = clanMembers.get(u.id) ?? null;
    const clan = cm ? clans.get(cm.clanId) ?? null : null;
    return {
      ...u,
      chests: [],
      characters: userChars.get(u.id) ?? [],
      deck: userDecks.get(u.id) ?? [],
      clanMembership: cm && clan ? { ...cm, clan } : null,
    };
  };

  const prisma = {
    $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prisma)),
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; playerTag?: string } }) => {
        if (where.playerTag) {
          const found = Array.from(users.values()).find((u) => u.playerTag === where.playerTag);
          return found ? hydrateUser(found) : null;
        }
        if (where.id) {
          const found = users.get(where.id);
          return found ? hydrateUser(found) : null;
        }
        return null;
      }),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Partial<MemUser> }) => {
          const u = users.get(where.id);
          if (!u) throw new Error('USER_NOT_FOUND');
          Object.assign(u, data);
          return hydrateUser(u);
        },
      ),
    },
    userCharacter: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: { userId_characterId: { userId: string; characterId: string } };
        }) => {
          const list = userChars.get(where.userId_characterId.userId) ?? [];
          const found = list.find((c) => c.characterId === where.userId_characterId.characterId);
          return found ? { id: `${where.userId_characterId.userId}_${found.characterId}`, ...found } : null;
        },
      ),
    },
    userCosmetic: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: { userId_cosmeticId: { userId: string; cosmeticId: string } };
        }) => {
          const key = `${where.userId_cosmeticId.userId}:${where.userId_cosmeticId.cosmeticId}`;
          return userCosmetics.has(key) ? { id: key } : null;
        },
      ),
    },
    userChest: {
      create: vi.fn(async () => ({})),
    },
    matchLog: {
      findUnique: vi.fn(
        async ({ where }: { where: { matchId: string } }) =>
          matchLogs.find((m) => m.matchId === where.matchId) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: (typeof matchLogs)[number] }) => {
        matchLogs.push(data);
        return data;
      }),
      count: vi.fn(
        async ({
          where,
        }: {
          where: {
            OR?: Array<{
              player1Id?: string;
              player2Id?: string;
              winnerSide?: string;
            }>;
          };
        }) => {
          return matchLogs.filter((log) => {
            if (log.mode === 'practice' || log.mode === 'friendly') return false;
            return (where.OR ?? []).some(
              (cond) =>
                (cond.player1Id && log.player1Id === cond.player1Id && log.winnerSide === cond.winnerSide) ||
                (cond.player2Id && log.player2Id === cond.player2Id && log.winnerSide === cond.winnerSide),
            );
          }).length;
        },
      ),
    },
    friendship: {
      findFirst: vi.fn(async () => null),
    },
    clan: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const c = clans.get(where.id);
        if (!c) return null;
        return {
          ...c,
          _count: { members: getClanMemberCount(c.id) },
        };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<MemClan> }) => {
        const c = clans.get(where.id);
        if (!c) throw new Error('CLAN_NOT_FOUND');
        Object.assign(c, data);
        return c;
      }),
    },
    clanMember: {
      findUnique: vi.fn(async ({ where }: { where: { userId: string } }) => {
        const m = clanMembers.get(where.userId);
        if (!m) return null;
        const c = clans.get(m.clanId)!;
        const u = users.get(m.userId)!;
        return {
          ...m,
          user: { username: u.username },
          clan: { ...c, _count: { members: getClanMemberCount(c.id) } },
        };
      }),
      findMany: vi.fn(async ({ where }: { where: { clanId: string } }) => {
        return Array.from(clanMembers.values())
          .filter((m) => m.clanId === where.clanId)
          .map((m) => ({ ...m, user: { trophies: users.get(m.userId)?.trophies ?? 0 } }));
      }),
      create: vi.fn(async ({ data }: { data: { clanId: string; userId: string; role: string } }) => {
        return addClanMember(data.clanId, data.userId, data.role);
      }),
    },
    clanInvite: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: { id?: string; clanId_inviteeId?: { clanId: string; inviteeId: string } };
        }) => {
          if (where.id) return clanInvites.get(where.id) ?? null;
          if (where.clanId_inviteeId) {
            return (
              Array.from(clanInvites.values()).find(
                (i) =>
                  i.clanId === where.clanId_inviteeId!.clanId &&
                  i.inviteeId === where.clanId_inviteeId!.inviteeId,
              ) ?? null
            );
          }
          return null;
        },
      ),
      findMany: vi.fn(async ({ where }: { where: { inviteeId: string; status: string } }) => {
        return Array.from(clanInvites.values())
          .filter((i) => i.inviteeId === where.inviteeId && i.status === where.status)
          .map((i) => {
            const c = clans.get(i.clanId)!;
            const inviter = users.get(i.inviterId)!;
            const inviterRole = clanMembers.get(i.inviterId)?.role ?? 'LEADER';
            return {
              ...i,
              clan: { ...c, _count: { members: getClanMemberCount(c.id) } },
              inviter: {
                username: inviter.username,
                clanMembership: { role: inviterRole },
              },
            };
          });
      }),
      create: vi.fn(
        async ({ data }: { data: Omit<MemClanInvite, 'id' | 'createdAt'> }) => {
          const inv: MemClanInvite = {
            id: `inv_${seq++}`,
            createdAt: new Date(),
            ...data,
          };
          clanInvites.set(inv.id, inv);
          return inv;
        },
      ),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Partial<MemClanInvite> }) => {
          const inv = clanInvites.get(where.id);
          if (!inv) throw new Error('CLAN_INVITE_NOT_FOUND');
          Object.assign(inv, data);
          return inv;
        },
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { inviteeId: string; status: string; id?: { not?: string } };
          data: Partial<MemClanInvite>;
        }) => {
          for (const inv of clanInvites.values()) {
            if (
              inv.inviteeId === where.inviteeId &&
              inv.status === where.status &&
              (!where.id?.not || inv.id !== where.id.not)
            ) {
              Object.assign(inv, data);
            }
          }
          return { count: 1 };
        },
      ),
    },
    clanMessage: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: { clanId: string; userId: string | null; type: string; content: string };
        }) => {
          const msg = { id: `msg_${seq++}`, createdAt: new Date(), ...data };
          clanMessages.push(msg);
          return msg;
        },
      ),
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
    credit: vi.fn(async ({ amount, currency, idempotencyKey }) => ({
      transactionId: `tx_${seq++}`,
      idempotencyKey,
      currency,
      amount,
      balanceAfter: 500 + amount,
      replayed: false,
    })),
    debit: vi.fn(async ({ amount, currency, idempotencyKey }) => ({
      transactionId: `tx_${seq++}`,
      idempotencyKey,
      currency,
      amount,
      balanceAfter: Math.max(0, 500 - amount),
      replayed: false,
    })),
  };

  const realtimeSync = {
    notifyProfileSync: vi.fn(),
  } as unknown as RealtimeSyncService;

  const profileService = new ProfileService(prisma, realtimeSync);
  const economyService = new EconomyService(prisma, wallet);

  return {
    users,
    clans,
    clanMembers,
    clanInvites,
    clanMessages,
    starterHero,
    secondHero,
    lockedHero,
    addUser,
    addClan,
    addClanMember,
    prisma,
    realtimeSync,
    profileService,
    economyService,
  };
}

describe('ProfileService', () => {
  it('تولید تگ یکتای ۵ حرفی فقط انگلیسی (^[A-Z]{5}$)، فیلتر کلمات نامناسب و ارتقا به ۶ حرفی پس از ۸ برخورد', async () => {
    const env = createProfileTestEnv();
    env.addUser({ id: 'u1', username: 'Ali', playerTag: 'ABCDE' });

    const single = generatePlayerTag();
    expect(single).toHaveLength(PLAYER_TAG_LENGTH);
    expect(single).toMatch(/^[A-Z]{5}$/);
    for (const ch of single) {
      expect(PLAYER_TAG_ALPHABET).toContain(ch);
    }
    expect(normalizePlayerTag(' #4f9k ')).toBe('4F9K');

    // برخورد عمدی روی اولین تولید (ABCDE) و پذیرش دومین کاندید (FGHIJ)
    let call = 0;
    const seqValues = [
      ...'ABCDE'.split('').map((ch) => PLAYER_TAG_ALPHABET.indexOf(ch)),
      ...'FGHIJ'.split('').map((ch) => PLAYER_TAG_ALPHABET.indexOf(ch)),
    ];
    const tag = await generateUniquePlayerTag(env.prisma, 10, () => seqValues[call++] ?? 0);
    expect(tag).toBe('FGHIJ');
    expect(tag).toMatch(/^[A-Z]{5}$/);
    expect(tag).not.toBe('ABCDE');

    // بعد از ۸ برخورد متوالی باید خودکار به تگ ۶ حرفی ارتقا یابد
    env.addUser({ id: 'u2', username: 'Collide', playerTag: 'AAAAA' });
    const escalated = await generateUniquePlayerTag(env.prisma, 12, () => 0);
    expect(escalated).toBe('AAAAAA');
    expect(escalated).toMatch(/^[A-Z]{6}$/);

    // رد کاندید توهین‌آمیز توسط فیلتر کلمات نامناسب
    const profaneSpy = vi.spyOn(defaultProfanityFilter, 'isProfane');
    profaneSpy.mockImplementationOnce(() => true);
    const seq2 = [
      ...'BADWD'.split('').map((ch) => PLAYER_TAG_ALPHABET.indexOf(ch)),
      ...'CLEAN'.split('').map((ch) => PLAYER_TAG_ALPHABET.indexOf(ch)),
    ];
    let call2 = 0;
    const cleanTag = await generateUniquePlayerTag(env.prisma, 10, () => seq2[call2++] ?? 0);
    expect(cleanTag).toBe('CLEAN');
    profaneSpy.mockRestore();
  });

  it('جلوگیری از انتخاب قهرمان قفل‌شده به‌عنوان آواتار و قهرمان محبوب', async () => {
    const env = createProfileTestEnv();
    env.addUser({ id: 'u1', username: 'Shadow', playerTag: '2B3C' });

    await expect(
      env.profileService.updateOwnProfile('u1', { avatarHeroId: env.lockedHero.id }),
    ).rejects.toThrow('CHARACTER_NOT_OWNED');

    await expect(
      env.profileService.updateOwnProfile('u1', { showcaseHeroId: env.lockedHero.id }),
    ).rejects.toThrow('CHARACTER_NOT_OWNED');

    const updated = await env.profileService.updateOwnProfile('u1', {
      bio: '  <script>سلام</script> ' + 'ا'.repeat(120),
      avatarHeroId: env.secondHero.id,
      showcaseHeroId: env.starterHero.id,
    });

    expect(updated.avatarHeroId).toBe(env.secondHero.id);
    expect(updated.showcaseHeroId).toBe(env.starterHero.id);
    expect(updated.bio).not.toBeNull();
    expect(updated.bio!).not.toContain('<');
    expect(updated.bio!).not.toContain('>');
    expect(updated.bio!.length).toBeLessThanOrEqual(PROFILE_BIO_MAX_LEN);
    expect(sanitizeBio('   ')).toBeNull();
    expect(env.realtimeSync.notifyProfileSync).toHaveBeenCalledWith('u1', 'profile_updated');
  });

  it('جستجوی پروفایل با playerTag (#XXXX) و ثبت رکوردهای peakTrophies و bestWinStreak در EconomyService', async () => {
    const env = createProfileTestEnv();
    env.addUser({
      id: 'u1',
      username: 'Monarch',
      playerTag: '4F9K',
      trophies: 100,
      peakTrophies: 100,
      currentWinStreak: 0,
      bestWinStreak: 0,
      highestPveStage: 0,
    });

    await env.economyService.recordMatchResult({
      matchId: 'm1',
      mode: 'pvp',
      winnerSide: 'p1',
      turns: 5,
      p1UserId: 'u1',
      p1Name: 'Monarch',
      p2Name: 'Rival',
    });
    await env.economyService.recordMatchResult({
      matchId: 'm2',
      mode: 'pvp',
      winnerSide: 'p1',
      turns: 6,
      p1UserId: 'u1',
      p1Name: 'Monarch',
      p2Name: 'Rival2',
    });
    await env.economyService.recordMatchResult({
      matchId: 'm3',
      mode: 'pvp',
      winnerSide: 'p2',
      turns: 7,
      p1UserId: 'u1',
      p1Name: 'Monarch',
      p2Name: 'Rival3',
    });
    await env.economyService.recordMatchResult({
      matchId: 'm4',
      mode: 'pve',
      winnerSide: 'p1',
      turns: 4,
      pveStage: 3,
      p1UserId: 'u1',
      p1Name: 'Monarch',
      p2Name: 'Boss',
    });

    const prof = await env.profileService.getPublicProfile('u1', '#4f9k');
    expect(prof.userId).toBe('u1');
    expect(prof.peakTrophies).toBe(160); // 100 + 30 + 30 (باخت -15 نباید اوج را کم کند)
    expect(prof.bestWinStreak).toBe(2);
    expect(env.users.get('u1')!.currentWinStreak).toBe(0);
    expect(prof.highestPveStage).toBe(3);
    expect(prof.wins).toBe(3);
    expect(prof.losses).toBe(1);
    expect(prof.winRate).toBe(75);
  });

  it('جریان کامل ارسال و پذیرش دعوت‌نامه کلن و جلوگیری از دعوت غیرمجاز', async () => {
    const env = createProfileTestEnv();
    env.addUser({ id: 'leader', username: 'Leader', playerTag: 'AA22' });
    env.addUser({ id: 'member', username: 'Member', playerTag: 'BB33' });
    env.addUser({ id: 'target', username: 'Target', playerTag: 'CC44' });

    env.addClan({ id: 'c1', name: 'Shadow Army', tag: 'SHDW', maxMembers: 30 });
    env.addClanMember('c1', 'leader', 'LEADER');
    env.addClanMember('c1', 'member', 'MEMBER');

    // عضو عادی اجازه ارسال دعوت ندارد
    await expect(env.profileService.sendClanInvite('member', 'target')).rejects.toThrow(
      'CLAN_PERMISSION_DENIED',
    );

    // رهبر می‌تواند دعوت بفرستد و روی پروفایل canInviteToClan=true است
    const targetBefore = await env.profileService.getPublicProfile('leader', 'target');
    expect(targetBefore.canInviteToClan).toBe(true);
    expect(targetBefore.hasPendingClanInvite).toBe(false);

    const sent = await env.profileService.sendClanInvite('leader', 'target');
    expect(sent.invite.status).toBe('PENDING');

    const targetAfter = await env.profileService.getPublicProfile('leader', 'target');
    expect(targetAfter.hasPendingClanInvite).toBe(true);

    // دعوت تکراری در حالت PENDING مسدود است
    await expect(env.profileService.sendClanInvite('leader', 'target')).rejects.toThrow(
      'CLAN_INVITE_ALREADY_SENT',
    );

    const myInvites = await env.profileService.getMyClanInvites('target');
    expect(myInvites).toHaveLength(1);

    // پذیرش دعوت و عضویت اتمیک
    const res = await env.profileService.respondClanInvite('target', sent.invite.id, true);
    expect(res.status).toBe('ACCEPTED');
    expect(res.clanId).toBe('c1');
    expect(env.clanMembers.get('target')?.role).toBe('MEMBER');
    expect(env.clanMessages.some((m) => m.type === 'SYSTEM')).toBe(true);
  });
});
