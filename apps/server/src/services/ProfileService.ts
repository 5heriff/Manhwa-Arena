import { randomInt } from 'node:crypto';
import {
  ARENA_THEME_BY_ID,
  AVATAR_FRAME_BY_ID,
  BANNER_BY_ID,
  CHARACTER_BY_ID,
  CHAT_STYLE_BY_ID,
  COLLECTOR_AVATAR_BY_ID,
  DEFAULT_ARENA_THEME_ID,
  DEFAULT_BANNER_ID,
  DEFAULT_CHAT_STYLE_ID,
  DEFAULT_EQUIPPED_FRAME_ID,
  DEFAULT_FINISHER_VFX_ID,
  DEFAULT_PROFILE_SKIN_ID,
  DEFAULT_SHOWCASE_AURA_ID,
  DEFAULT_TITLE_ID,
  FINISHER_VFX_BY_ID,
  MAX_EQUIPPED_BADGES,
  PLAYER_TAG_ALPHABET,
  PLAYER_TAG_ESCALATED_LENGTH,
  PLAYER_TAG_ESCALATION_ATTEMPTS,
  PLAYER_TAG_LENGTH,
  PLAYER_TAG_LOOKUP_REGEX,
  PROFILE_BADGE_BY_ID,
  PROFILE_BIO_MAX_LEN,
  PROFILE_SKIN_BY_ID,
  SHOWCASE_AURA_BY_ID,
  TITLE_BY_ID,
  getLeagueForTrophies,
  type ClanInviteDTO,
  type ClanInviteStatus,
  type ClanMessageDTO,
  type ClanRole,
  type ProfileDeckHeroDTO,
  type ProfileFriendshipStatus,
  type PublicPlayerProfileDTO,
  type UpdateProfilePayload,
  type UserPresenceStatus,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import { defaultProfanityFilter } from '../utils/ProfanityFilter.js';
import { sanitizeDisplayText } from '../utils/textSanitizer.js';
import type { RealtimeSyncService } from './RealtimeSyncService.js';

export function normalizePlayerTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').toUpperCase();
}

export function generatePlayerTag(
  rng: (max: number) => number = (max) => randomInt(0, max),
  length: number = PLAYER_TAG_LENGTH,
): string {
  let tag = '';
  for (let i = 0; i < length; i++) {
    tag += PLAYER_TAG_ALPHABET[rng(PLAYER_TAG_ALPHABET.length)];
  }
  return tag;
}

export async function generateUniquePlayerTag(
  prisma: Pick<PrismaClient, 'user'>,
  maxAttempts = 25,
  rng: (max: number) => number = (max) => randomInt(0, max),
): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    const length =
      i >= PLAYER_TAG_ESCALATION_ATTEMPTS ? PLAYER_TAG_ESCALATED_LENGTH : PLAYER_TAG_LENGTH;
    const candidate = generatePlayerTag(rng, length);
    if (defaultProfanityFilter.isProfane(candidate)) {
      continue;
    }
    const exists = await prisma.user.findUnique({
      where: { playerTag: candidate },
      select: { id: true },
    });
    if (!exists) {
      return candidate;
    }
  }
  throw new Error('PLAYER_TAG_GENERATION_FAILED');
}

export function sanitizeBio(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'string') return null;
  // حذف کاراکترهای کنترلی، BiDi، Zalgo و براکت‌های HTML برای جلوگیری از تزریق
  const cleaned = sanitizeDisplayText(raw.replace(/[<>]/g, ''), PROFILE_BIO_MAX_LEN);
  if (!cleaned) return null;
  return cleaned;
}

export function isLikelyPlayerTag(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const withoutHash = trimmed.replace(/^#+/, '').toUpperCase();
  if (trimmed.startsWith('#') && PLAYER_TAG_LOOKUP_REGEX.test(withoutHash)) {
    return true;
  }
  return PLAYER_TAG_LOOKUP_REGEX.test(withoutHash);
}

export interface SendClanInviteResult {
  invite: ClanInviteDTO;
  targetUserId: string;
  clanId: string;
}

export interface RespondClanInviteResult {
  status: ClanInviteStatus;
  clanId: string;
  systemMessage?: ClanMessageDTO;
}

export class ProfileService {
  private readonly prisma: PrismaClient;
  private readonly realtimeSync?: RealtimeSyncService;

  constructor(prisma: PrismaClient, realtimeSync?: RealtimeSyncService) {
    this.prisma = prisma;
    this.realtimeSync = realtimeSync;
  }

  public async getPublicProfile(
    viewerUserId: string,
    targetUserIdOrTag: string,
    onlineUserIds: ReadonlySet<string> = new Set(),
    presenceMap?: ReadonlyMap<string, UserPresenceStatus>,
  ): Promise<PublicPlayerProfileDTO> {
    const raw = (targetUserIdOrTag ?? '').trim();
    if (!raw) throw new Error('USER_NOT_FOUND');

    // پشتیبانی از جستجو با `userId`، `#TAG`، `TAG` و `username#TAG`
    let tagPart = '';
    let usernamePart = '';
    const hashIdx = raw.indexOf('#');
    if (hashIdx !== -1) {
      usernamePart = raw.slice(0, hashIdx).trim();
      tagPart = raw.slice(hashIdx + 1).replace(/[^0-9a-zA-Z]/g, '').toUpperCase();
    } else {
      tagPart = normalizePlayerTag(raw);
    }

    const shouldTryTag =
      (hashIdx !== -1 && tagPart.length > 0) || PLAYER_TAG_LOOKUP_REGEX.test(tagPart);

    const includeSpec = {
      characters: {
        select: { characterId: true, level: true },
      },
      deck: {
        orderBy: { slotIndex: 'asc' as const },
        select: { slotIndex: true, characterId: true },
      },
      clanMembership: {
        include: {
          clan: {
            select: { id: true, name: true, tag: true, badgeId: true },
          },
        },
      },
    };

    let target = shouldTryTag
      ? await this.prisma.user.findUnique({
          where: { playerTag: tagPart },
          include: includeSpec,
        })
      : null;

    // اگر کاربر فرمت `username#TAG` وارد کرده بود، تطابق نام کاربری را هم بررسی کن
    if (target && usernamePart) {
      if (!target.username.toLowerCase().includes(usernamePart.toLowerCase())) {
        target = null;
      }
    }

    if (!target) {
      target = await this.prisma.user.findUnique({
        where: { id: raw },
        include: includeSpec,
      });
    }

    if (!target) {
      throw new Error('USER_NOT_FOUND');
    }

    const isSelf = viewerUserId === target.id;

    // محاسبه برد و باخت از MatchLog (بدون تمرین و دوستانه)
    const [winsCount, lossesCount, viewerMembership, friendship] = await Promise.all([
      this.prisma.matchLog.count({
        where: {
          mode: { notIn: ['practice', 'friendly'] },
          OR: [
            { player1Id: target.id, winnerSide: 'p1' },
            { player2Id: target.id, winnerSide: 'p2' },
          ],
        },
      }),
      this.prisma.matchLog.count({
        where: {
          mode: { notIn: ['practice', 'friendly'] },
          OR: [
            { player1Id: target.id, winnerSide: 'p2' },
            { player2Id: target.id, winnerSide: 'p1' },
          ],
        },
      }),
      !isSelf
        ? this.prisma.clanMember.findUnique({
            where: { userId: viewerUserId },
            select: { clanId: true, role: true },
          })
        : Promise.resolve(null),
      !isSelf
        ? this.prisma.friendship.findFirst({
            where: {
              OR: [
                { requesterId: viewerUserId, addresseeId: target.id },
                { requesterId: target.id, addresseeId: viewerUserId },
              ],
            },
            select: { id: true, requesterId: true, status: true },
          })
        : Promise.resolve(null),
    ]);

    const totalDecided = winsCount + lossesCount;
    const winRate = totalDecided > 0 ? Math.round((winsCount / totalDecided) * 100) : 0;

    let friendshipStatus: ProfileFriendshipStatus = 'none';
    let friendshipRequestId: string | undefined;
    if (friendship) {
      if (friendship.status === 'ACCEPTED') {
        friendshipStatus = 'friends';
      } else if (friendship.requesterId === viewerUserId) {
        friendshipStatus = 'outgoing_pending';
        friendshipRequestId = friendship.id;
      } else {
        friendshipStatus = 'incoming_pending';
        friendshipRequestId = friendship.id;
      }
    }

    const viewerCanLead =
      viewerMembership?.role === 'LEADER' || viewerMembership?.role === 'CO_LEADER';
    const targetHasClan = Boolean(target.clanMembership);
    const canInviteToClan = Boolean(!isSelf && viewerCanLead && !targetHasClan);

    let hasPendingClanInvite = false;
    if (canInviteToClan && viewerMembership) {
      const pendingInvite = await this.prisma.clanInvite.findUnique({
        where: {
          clanId_inviteeId: {
            clanId: viewerMembership.clanId,
            inviteeId: target.id,
          },
        },
        select: { status: true },
      });
      hasPendingClanInvite = pendingInvite?.status === 'PENDING';
    }

    const charLevelById = new Map(target.characters.map((c) => [c.characterId, c.level]));
    const deckHeroes: ProfileDeckHeroDTO[] = target.deck
      .slice(0, 5)
      .map((d) => {
        const def = CHARACTER_BY_ID.get(d.characterId);
        if (!def) return null;
        return {
          heroId: d.characterId,
          level: charLevelById.get(d.characterId) ?? 1,
          rarity: def.rarity,
        };
      })
      .filter((x): x is ProfileDeckHeroDTO => x !== null);

    const presenceStatus: UserPresenceStatus =
      presenceMap?.get(target.id) ?? (onlineUserIds.has(target.id) ? 'online' : 'offline');

    const fallbackHeroId = deckHeroes[0]?.heroId ?? target.characters[0]?.characterId ?? null;

    return {
      userId: target.id,
      username: target.username,
      playerTag: target.playerTag,
      bio: target.bio ?? null,
      trophies: target.trophies,
      peakTrophies: Math.max(target.peakTrophies, target.trophies),
      league: getLeagueForTrophies(target.trophies),
      avatarFrameId: target.equippedFrameId ?? DEFAULT_EQUIPPED_FRAME_ID,
      avatarHeroId: target.avatarHeroId ?? fallbackHeroId,
      collectorAvatarId: target.collectorAvatarId ?? null,
      showcaseHeroId: target.showcaseHeroId ?? fallbackHeroId,
      showcaseAuraId: target.showcaseAuraId ?? DEFAULT_SHOWCASE_AURA_ID,
      profileSkinId: target.profileSkinId ?? DEFAULT_PROFILE_SKIN_ID,
      equippedBadges: Array.isArray(target.equippedBadges)
        ? target.equippedBadges.filter((v): v is string => typeof v === 'string' && v.length > 0)
        : [],
      bannerId: target.bannerId ?? DEFAULT_BANNER_ID,
      titleId: target.titleId ?? DEFAULT_TITLE_ID,
      chatStyleId: target.chatStyleId ?? DEFAULT_CHAT_STYLE_ID,
      finisherVfxId: target.finisherVfxId ?? DEFAULT_FINISHER_VFX_ID,
      arenaThemeId: target.arenaThemeId ?? DEFAULT_ARENA_THEME_ID,
      presenceStatus,
      createdAt: target.createdAt.toISOString(),
      wins: winsCount,
      losses: lossesCount,
      winRate,
      bestWinStreak: target.bestWinStreak,
      highestPveStage: target.highestPveStage,
      tournamentBestWins: target.tournamentBestWins,
      tournamentChampionships: target.tournamentChampionships,
      totalClanDonations: target.clanMembership?.donationsThisWeek ?? 0,
      clanId: target.clanMembership?.clan?.id ?? null,
      clanName: target.clanMembership?.clan?.name ?? null,
      clanTag: target.clanMembership?.clan?.tag ?? null,
      clanBadgeId: target.clanMembership?.clan?.badgeId ?? null,
      clanRole: (target.clanMembership?.role as ClanRole | undefined) ?? null,
      deckHeroes,
      isSelf,
      friendshipStatus,
      ...(friendshipRequestId ? { friendshipRequestId } : {}),
      canInviteToClan,
      hasPendingClanInvite,
    };
  }

  public async updateOwnProfile(
    userId: string,
    payload: UpdateProfilePayload,
  ): Promise<PublicPlayerProfileDTO> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, trophies: true, tournamentBestWins: true, tournamentChampionships: true },
    });
    if (!user) throw new Error('USER_NOT_FOUND');

    const updateData: {
      bio?: string | null;
      avatarHeroId?: string | null;
      collectorAvatarId?: string | null;
      showcaseHeroId?: string | null;
      showcaseAuraId?: string;
      profileSkinId?: string;
      equippedBadges?: string[];
      equippedFrameId?: string;
      bannerId?: string;
      titleId?: string;
      chatStyleId?: string;
      finisherVfxId?: string;
      arenaThemeId?: string;
    } = {};

    if (payload.bio !== undefined) {
      const cleanedBio = sanitizeBio(payload.bio);
      if (cleanedBio && defaultProfanityFilter.isProfane(cleanedBio)) {
        throw new Error('PROFILE_BIO_PROFANITY');
      }
      updateData.bio = cleanedBio;
    }

    if (payload.avatarHeroId !== undefined) {
      if (payload.avatarHeroId === null || payload.avatarHeroId === '') {
        updateData.avatarHeroId = null;
      } else {
        if (!CHARACTER_BY_ID.has(payload.avatarHeroId)) {
          throw new Error('CHARACTER_NOT_FOUND');
        }
        const owned = await this.prisma.userCharacter.findUnique({
          where: {
            userId_characterId: {
              userId,
              characterId: payload.avatarHeroId,
            },
          },
          select: { id: true },
        });
        if (!owned) {
          throw new Error('CHARACTER_NOT_OWNED');
        }
        updateData.avatarHeroId = payload.avatarHeroId;
        // اگر کاربر آواتار قهرمان انتخاب کرد، آواتار کلکسیونی پاک شود
        updateData.collectorAvatarId = null;
      }
    }

    if (payload.showcaseHeroId !== undefined) {
      if (payload.showcaseHeroId === null || payload.showcaseHeroId === '') {
        updateData.showcaseHeroId = null;
      } else {
        if (!CHARACTER_BY_ID.has(payload.showcaseHeroId)) {
          throw new Error('CHARACTER_NOT_FOUND');
        }
        const owned = await this.prisma.userCharacter.findUnique({
          where: {
            userId_characterId: {
              userId,
              characterId: payload.showcaseHeroId,
            },
          },
          select: { id: true },
        });
        if (!owned) {
          throw new Error('CHARACTER_NOT_OWNED');
        }
        updateData.showcaseHeroId = payload.showcaseHeroId;
      }
    }

    if (payload.avatarFrameId !== undefined) {
      const frame = AVATAR_FRAME_BY_ID.get(payload.avatarFrameId);
      if (!frame) {
        throw new Error('COSMETIC_NOT_FOUND');
      }
      if (!frame.unlockedByDefault) {
        const ownedCosmetic = await this.prisma.userCosmetic.findUnique({
          where: {
            userId_cosmeticId: {
              userId,
              cosmeticId: frame.id,
            },
          },
          select: { id: true },
        });
        if (!ownedCosmetic) {
          throw new Error('COSMETIC_NOT_OWNED');
        }
      }
      updateData.equippedFrameId = frame.id;
    }

    const assertOwnedCosmetic = async (cosmeticId: string) => {
      const ownedCosmetic = await this.prisma.userCosmetic.findUnique({
        where: {
          userId_cosmeticId: {
            userId,
            cosmeticId,
          },
        },
        select: { id: true },
      });
      if (!ownedCosmetic) {
        throw new Error('COSMETIC_NOT_OWNED');
      }
    };

    if (payload.bannerId !== undefined) {
      const item = BANNER_BY_ID.get(payload.bannerId);
      if (!item) throw new Error('COSMETIC_NOT_FOUND');
      if (!item.unlockedByDefault) await assertOwnedCosmetic(item.id);
      updateData.bannerId = item.id;
    }

    if (payload.titleId !== undefined) {
      const item = TITLE_BY_ID.get(payload.titleId);
      if (!item) throw new Error('COSMETIC_NOT_FOUND');
      const conditionMet =
        item.unlockCondition?.type === 'trophies'
          ? (user.trophies ?? 0) >= item.unlockCondition.value
          : item.unlockCondition?.type === 'tournament_wins'
            ? (user.tournamentBestWins ?? 0) >= item.unlockCondition.value
            : false;
      if (!item.unlockedByDefault && !conditionMet) {
        await assertOwnedCosmetic(item.id);
      }
      updateData.titleId = item.id;
    }

    if (payload.chatStyleId !== undefined) {
      const item = CHAT_STYLE_BY_ID.get(payload.chatStyleId);
      if (!item) throw new Error('COSMETIC_NOT_FOUND');
      if (!item.unlockedByDefault) await assertOwnedCosmetic(item.id);
      updateData.chatStyleId = item.id;
    }

    if (payload.finisherVfxId !== undefined) {
      const item = FINISHER_VFX_BY_ID.get(payload.finisherVfxId);
      if (!item) throw new Error('COSMETIC_NOT_FOUND');
      if (!item.unlockedByDefault) await assertOwnedCosmetic(item.id);
      updateData.finisherVfxId = item.id;
    }

    if (payload.arenaThemeId !== undefined) {
      const item = ARENA_THEME_BY_ID.get(payload.arenaThemeId);
      if (!item) throw new Error('COSMETIC_NOT_FOUND');
      if (!item.unlockedByDefault) await assertOwnedCosmetic(item.id);
      updateData.arenaThemeId = item.id;
    }

    if (payload.collectorAvatarId !== undefined) {
      if (payload.collectorAvatarId === null || payload.collectorAvatarId === '') {
        updateData.collectorAvatarId = null;
      } else {
        const item = COLLECTOR_AVATAR_BY_ID.get(payload.collectorAvatarId);
        if (!item) throw new Error('COSMETIC_NOT_FOUND');
        if (!item.unlockedByDefault) await assertOwnedCosmetic(item.id);
        updateData.collectorAvatarId = item.id;
      }
    }

    if (payload.showcaseAuraId !== undefined) {
      const item = SHOWCASE_AURA_BY_ID.get(payload.showcaseAuraId);
      if (!item) throw new Error('COSMETIC_NOT_FOUND');
      if (!item.unlockedByDefault) await assertOwnedCosmetic(item.id);
      updateData.showcaseAuraId = item.id;
    }

    if (payload.profileSkinId !== undefined) {
      const item = PROFILE_SKIN_BY_ID.get(payload.profileSkinId);
      if (!item) throw new Error('COSMETIC_NOT_FOUND');
      if (!item.unlockedByDefault) await assertOwnedCosmetic(item.id);
      updateData.profileSkinId = item.id;
    }

    if (payload.equippedBadges !== undefined) {
      if (!Array.isArray(payload.equippedBadges)) {
        throw new Error('INVALID_BADGE_LIST');
      }
      const uniqueBadges = Array.from(
        new Set(payload.equippedBadges.filter((v): v is string => typeof v === 'string' && v.length > 0)),
      );
      if (uniqueBadges.length > MAX_EQUIPPED_BADGES) {
        throw new Error('TOO_MANY_BADGES');
      }
      for (const badgeId of uniqueBadges) {
        const item = PROFILE_BADGE_BY_ID.get(badgeId);
        if (!item) throw new Error('COSMETIC_NOT_FOUND');
        const conditionMet =
          item.unlockCondition?.type === 'tournament_championships'
            ? (user.tournamentChampionships ?? 0) >= item.unlockCondition.value
            : false;
        if (!item.unlockedByDefault && !conditionMet) {
          await assertOwnedCosmetic(item.id);
        }
      }
      updateData.equippedBadges = uniqueBadges;
    }

    if (Object.keys(updateData).length > 0) {
      await this.prisma.user.update({
        where: { id: userId },
        data: updateData,
      });
      this.realtimeSync?.notifyProfileSync(userId, 'profile_updated');
    }

    return this.getPublicProfile(userId, userId);
  }

  public async sendClanInvite(
    inviterId: string,
    targetUserId: string,
  ): Promise<SendClanInviteResult> {
    if (!targetUserId || inviterId === targetUserId) {
      throw new Error('CLAN_CANNOT_TARGET_SELF');
    }

    const inviterMembership = await this.prisma.clanMember.findUnique({
      where: { userId: inviterId },
      include: {
        user: { select: { username: true } },
        clan: {
          include: {
            _count: { select: { members: true } },
          },
        },
      },
    });

    if (!inviterMembership) {
      throw new Error('NOT_IN_CLAN');
    }

    const inviterRole = inviterMembership.role as ClanRole;
    if (inviterRole !== 'LEADER' && inviterRole !== 'CO_LEADER') {
      throw new Error('CLAN_PERMISSION_DENIED');
    }

    if (inviterMembership.clan._count.members >= inviterMembership.clan.maxMembers) {
      throw new Error('CLAN_FULL');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      include: {
        clanMembership: { select: { clanId: true } },
      },
    });
    if (!target) {
      throw new Error('USER_NOT_FOUND');
    }
    if (target.clanMembership) {
      throw new Error('CLAN_TARGET_ALREADY_IN_CLAN');
    }

    const existing = await this.prisma.clanInvite.findUnique({
      where: {
        clanId_inviteeId: {
          clanId: inviterMembership.clanId,
          inviteeId: targetUserId,
        },
      },
    });

    if (existing && existing.status === 'PENDING') {
      throw new Error('CLAN_INVITE_ALREADY_SENT');
    }

    const saved = existing
      ? await this.prisma.clanInvite.update({
          where: { id: existing.id },
          data: {
            inviterId,
            status: 'PENDING',
            createdAt: new Date(),
          },
        })
      : await this.prisma.clanInvite.create({
          data: {
            clanId: inviterMembership.clanId,
            inviterId,
            inviteeId: targetUserId,
            status: 'PENDING',
          },
        });

    const inviteDTO: ClanInviteDTO = {
      id: saved.id,
      clanId: inviterMembership.clan.id,
      clanName: inviterMembership.clan.name,
      clanTag: inviterMembership.clan.tag,
      clanBadgeId: inviterMembership.clan.badgeId,
      clanMemberCount: inviterMembership.clan._count.members,
      clanMaxMembers: inviterMembership.clan.maxMembers,
      clanTotalTrophies: inviterMembership.clan.totalTrophies,
      clanMinTrophies: inviterMembership.clan.minTrophies,
      inviterId,
      inviterUsername: inviterMembership.user.username,
      inviterRole,
      status: saved.status as ClanInviteStatus,
      createdAt: saved.createdAt.toISOString(),
    };

    return {
      invite: inviteDTO,
      targetUserId,
      clanId: inviterMembership.clanId,
    };
  }

  public async getMyClanInvites(userId: string): Promise<ClanInviteDTO[]> {
    const rows = await this.prisma.clanInvite.findMany({
      where: {
        inviteeId: userId,
        status: 'PENDING',
      },
      include: {
        clan: {
          include: {
            _count: { select: { members: true } },
          },
        },
        inviter: {
          select: {
            username: true,
            clanMembership: { select: { role: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((row) => ({
      id: row.id,
      clanId: row.clan.id,
      clanName: row.clan.name,
      clanTag: row.clan.tag,
      clanBadgeId: row.clan.badgeId,
      clanMemberCount: row.clan._count.members,
      clanMaxMembers: row.clan.maxMembers,
      clanTotalTrophies: row.clan.totalTrophies,
      clanMinTrophies: row.clan.minTrophies,
      inviterId: row.inviterId,
      inviterUsername: row.inviter.username,
      inviterRole: (row.inviter.clanMembership?.role as ClanRole | undefined) ?? 'LEADER',
      status: row.status as ClanInviteStatus,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  public async respondClanInvite(
    userId: string,
    inviteId: string,
    accept: boolean,
  ): Promise<RespondClanInviteResult> {
    const invite = await this.prisma.clanInvite.findUnique({
      where: { id: inviteId },
    });
    if (!invite) {
      throw new Error('CLAN_INVITE_NOT_FOUND');
    }
    if (invite.inviteeId !== userId) {
      throw new Error('CLAN_INVITE_PERMISSION_DENIED');
    }
    if (invite.status !== 'PENDING') {
      throw new Error('CLAN_INVITE_NOT_PENDING');
    }

    if (!accept) {
      const updated = await this.prisma.clanInvite.updateMany({
        where: { id: inviteId, inviteeId: userId, status: 'PENDING' },
        data: { status: 'DECLINED' },
      });
      if (updated.count !== 1) {
        throw new Error('CLAN_INVITE_NOT_PENDING');
      }
      return { status: 'DECLINED', clanId: invite.clanId };
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.clanInvite.updateMany({
        where: { id: inviteId, inviteeId: userId, status: 'PENDING' },
        data: { status: 'ACCEPTED' },
      });
      if (claimed.count !== 1) {
        throw new Error('CLAN_INVITE_NOT_PENDING');
      }

      const existingMembership = await tx.clanMember.findUnique({
        where: { userId },
      });
      if (existingMembership) {
        throw new Error('CLAN_ALREADY_IN_CLAN');
      }

      const clan = await tx.clan.findUnique({
        where: { id: invite.clanId },
        include: {
          _count: { select: { members: true } },
        },
      });
      if (!clan) {
        throw new Error('CLAN_NOT_FOUND');
      }
      if (clan._count.members >= clan.maxMembers) {
        throw new Error('CLAN_FULL');
      }

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { username: true },
      });
      if (!user) {
        throw new Error('USER_NOT_FOUND');
      }

      await tx.clanMember.create({
        data: {
          clanId: clan.id,
          userId,
          role: 'MEMBER',
        },
      });

      const members = await tx.clanMember.findMany({
        where: { clanId: clan.id },
        select: { user: { select: { trophies: true } } },
      });
      const totalTrophies = members.reduce((sum, m) => sum + (m.user?.trophies ?? 0), 0);
      await tx.clan.update({
        where: { id: clan.id },
        data: { totalTrophies },
      });

      await tx.clanInvite.updateMany({
        where: {
          inviteeId: userId,
          status: 'PENDING',
          id: { not: inviteId },
        },
        data: { status: 'DECLINED' },
      });

      const createdMsg = await tx.clanMessage.create({
        data: {
          clanId: clan.id,
          userId: null,
          type: 'SYSTEM',
          content: `${user.username} با دعوت‌نامه به کلن پیوست.`,
        },
      });

      const systemMessage: ClanMessageDTO = {
        id: createdMsg.id,
        clanId: createdMsg.clanId,
        userId: null,
        username: null,
        userRole: null,
        userFrameId: null,
        type: 'SYSTEM',
        content: createdMsg.content,
        cardId: null,
        cardRarity: null,
        requestedAmount: null,
        donatedAmount: 0,
        donorIds: [],
        createdAt: createdMsg.createdAt.toISOString(),
      };

      return { status: 'ACCEPTED' as const, clanId: clan.id, systemMessage };
    });

    return result;
  }
}
