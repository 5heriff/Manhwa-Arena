import { randomInt, randomUUID } from 'node:crypto';
import {
  CHARACTERS_CATALOG,
  CHARACTER_BY_ID,
  CLAN_BADGE_BY_ID,
  CLAN_CHAT_HISTORY_LIMIT,
  CLAN_CHAT_STORAGE_LIMIT,
  CLAN_CREATION_COST_GOLD,
  CLAN_DAILY_DONATION_LIMIT,
  CLAN_DEFAULT_MAX_MEMBERS,
  CLAN_DESCRIPTION_MAX_LEN,
  CLAN_DONATION_REWARD_BY_RARITY,
  CLAN_MAX_DONATIONS_PER_REQUEST,
  CLAN_MESSAGE_MAX_LEN,
  CLAN_NAME_MAX_LEN,
  CLAN_NAME_MIN_LEN,
  CLAN_PINNED_MESSAGE_MAX_LEN,
  CLAN_REQUESTABLE_RARITIES,
  CLAN_REQUEST_AMOUNT_BY_RARITY,
  CLAN_REQUEST_COOLDOWN_MS,
  CLAN_TAG_MAX_LEN,
  DEFAULT_EQUIPPED_FRAME_ID,
  getLeagueForTrophies,
  isValidClanTag,
  type ClanChallengeStatus,
  type ClanChampionDTO,
  type ClanDetailDTO,
  type ClanDonationRewardDTO,
  type ClanDonationStateDTO,
  type ClanMemberDTO,
  type ClanMessageDTO,
  type ClanMessageType,
  type ClanProfileDTO,
  type ClanProfileMemberDTO,
  type ClanRole,
  type ClanSummaryDTO,
  type ClanTopDonorDTO,
  type MyClanResponseDTO,
  type RarityId,
  type UpdateClanSettingsInput,
  type UserPresenceStatus,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import type { IWalletProvider } from '../adapters/wallet/IWalletProvider.js';
import { defaultProfanityFilter } from '../utils/ProfanityFilter.js';
import { sanitizeDisplayText } from '../utils/textSanitizer.js';
import type { BattlePassService } from './BattlePassService.js';

export const CLAN_DONATION_MIN_MATCHES = 3;
const CLAN_DUPLICATE_MESSAGE_WINDOW_MS = 5_000;

export function getUtcDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function parseDonorIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string');
}

const CLAN_TAG_THEMED_PREFIXES = [
  'SHDW',
  'DARK',
  'FANG',
  'KING',
  'WOLF',
  'APEX',
  'NOVA',
  'IRON',
  'RAGE',
  'SOUL',
  'MURI',
  'AURA',
  'ZERO',
  'BLAD',
  'CLAN',
] as const;

const CLAN_TAG_SINGLE_SUFFIXES = ['7', '9', 'X', '1', 'Z', '3', '5', '8', '2', '4', '6', '0', 'K', 'V'] as const;
const CLAN_TAG_DOUBLE_SUFFIXES = ['99', '77', '07', '01', '13', '24', '88', '11', '44', '66'] as const;

function shuffleStrings(items: readonly string[]): string[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

export function normalizeClanTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').toUpperCase();
}

export function computeClanDonationState(
  user: {
    clanDonationsToday: number;
    clanDonationResetDate: string | null;
    lastCardRequestAt: Date | null;
  },
  now = new Date(),
): ClanDonationStateDTO {
  const todayKey = getUtcDateKey(now);
  const donationsToday = user.clanDonationResetDate === todayKey ? user.clanDonationsToday : 0;
  const remainingToday = Math.max(0, CLAN_DAILY_DONATION_LIMIT - donationsToday);

  let nextCardRequestAt: string | null = null;
  let requestCooldownRemainingSec = 0;
  if (user.lastCardRequestAt) {
    const nextMs = user.lastCardRequestAt.getTime() + CLAN_REQUEST_COOLDOWN_MS;
    if (nextMs > now.getTime()) {
      nextCardRequestAt = new Date(nextMs).toISOString();
      requestCooldownRemainingSec = Math.ceil((nextMs - now.getTime()) / 1000);
    }
  }

  return {
    donationsToday,
    dailyLimit: CLAN_DAILY_DONATION_LIMIT,
    remainingToday,
    resetDate: todayKey,
    lastCardRequestAt: user.lastCardRequestAt ? user.lastCardRequestAt.toISOString() : null,
    nextCardRequestAt,
    requestCooldownRemainingSec,
    canRequestCard: requestCooldownRemainingSec === 0,
  };
}

const ROLE_ORDER: Record<ClanRole, number> = {
  LEADER: 0,
  CO_LEADER: 1,
  MEMBER: 2,
};

const CLAN_MESSAGE_USER_SELECT = {
  username: true,
  equippedFrameId: true,
  avatarHeroId: true,
  collectorAvatarId: true,
  deck: {
    orderBy: { slotIndex: 'asc' as const },
    take: 1,
    select: { characterId: true },
  },
  clanMembership: { select: { role: true } },
} as const;

const CLAN_MEMBER_USER_SELECT = {
  id: true,
  username: true,
  trophies: true,
  equippedFrameId: true,
  avatarHeroId: true,
  collectorAvatarId: true,
  tournamentChampionships: true,
  deck: {
    orderBy: { slotIndex: 'asc' as const },
    take: 1,
    select: { characterId: true },
  },
} as const;

export interface CreateClanInput {
  name: string;
  tag: string;
  description?: string;
  badgeId?: string;
  minTrophies?: number;
  isOpen?: boolean;
  idempotencyKey?: string;
}

export interface ClanMutationResult {
  clanId: string;
  systemMessage?: ClanMessageDTO;
  newGold?: number;
}

export interface DonateCardResult {
  clanId: string;
  message: ClanMessageDTO;
  reward: ClanDonationRewardDTO;
  donationState: ClanDonationStateDTO;
  donorDonationsThisWeek: number;
  newGold: number;
  newCardCount: number;
}

export class ClanService {
  private readonly prisma: PrismaClient;
  private readonly wallet: IWalletProvider;
  private readonly battlePassService?: BattlePassService;
  private readonly lastUserMessage = new Map<string, { content: string; sentAt: number }>();
  private onAutoModBlocked?: (entry: {
    userId: string;
    username: string;
    roomId: string;
    rawContent: string;
    reason: string;
  }) => void;

  public setOnAutoModBlocked(
    cb: (entry: {
      userId: string;
      username: string;
      roomId: string;
      rawContent: string;
      reason: string;
    }) => void,
  ): void {
    this.onAutoModBlocked = cb;
  }

  constructor(
    prisma: PrismaClient,
    wallet: IWalletProvider,
    battlePassService?: BattlePassService,
  ) {
    this.prisma = prisma;
    this.wallet = wallet;
    this.battlePassService = battlePassService;
  }

  public async getUserClanId(userId: string): Promise<string | null> {
    const membership = await this.prisma.clanMember.findUnique({
      where: { userId },
      select: { clanId: true },
    });
    return membership?.clanId ?? null;
  }

  private mapMessageToDTO(
    msg: {
      id: string;
      clanId: string;
      userId: string | null;
      type: string;
      content: string;
      cardId: string | null;
      requestedAmount: number | null;
      donatedAmount: number;
      donorIds: unknown;
      challengeStatus?: string | null;
      challengeOpponentName?: string | null;
      challengeWinnerName?: string | null;
      challengeMatchId?: string | null;
      createdAt: Date;
      user?: {
        username: string;
        equippedFrameId: string;
        avatarHeroId?: string | null;
        collectorAvatarId?: string | null;
        deck?: Array<{ characterId: string }>;
        clanMembership?: { role: string } | null;
      } | null;
    },
    roleByUserId?: Map<string, ClanRole>,
  ): ClanMessageDTO {
    const cardDef = msg.cardId ? CHARACTER_BY_ID.get(msg.cardId) : undefined;
    const roleFromMap = msg.userId ? roleByUserId?.get(msg.userId) : undefined;
    const roleFromJoin = msg.user?.clanMembership?.role as ClanRole | undefined;
    const resolvedRole = roleFromMap ?? roleFromJoin ?? null;
    const resolvedFrameId = msg.user?.equippedFrameId ?? null;
    const resolvedAvatarHeroId = msg.user?.avatarHeroId ?? null;
    const resolvedFallbackHeroId = msg.user?.deck?.[0]?.characterId ?? null;
    const resolvedCollectorAvatarId = msg.user?.collectorAvatarId ?? null;
    return {
      id: msg.id,
      clanId: msg.clanId,
      userId: msg.userId,
      username: msg.user?.username ?? null,
      userRole: resolvedRole,
      senderRole: resolvedRole,
      userFrameId: resolvedFrameId,
      avatarFrameId: resolvedFrameId,
      avatarHeroId: resolvedAvatarHeroId,
      fallbackHeroId: resolvedFallbackHeroId,
      userCollectorAvatarId: resolvedCollectorAvatarId,
      collectorAvatarId: resolvedCollectorAvatarId,
      type: msg.type as ClanMessageType,
      content: msg.content,
      cardId: msg.cardId,
      cardRarity: cardDef?.rarity ?? null,
      requestedAmount: msg.requestedAmount,
      donatedAmount: msg.donatedAmount,
      donorIds: parseDonorIds(msg.donorIds),
      challengeStatus: (msg.challengeStatus as ClanChallengeStatus | null) ?? null,
      challengeOpponentName: msg.challengeOpponentName ?? null,
      challengeWinnerName: msg.challengeWinnerName ?? null,
      challengeMatchId: msg.challengeMatchId ?? null,
      createdAt: msg.createdAt.toISOString(),
    };
  }

  private async pruneMessages(clanId: string): Promise<void> {
    const extras = await this.prisma.clanMessage.findMany({
      where: { clanId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: CLAN_CHAT_STORAGE_LIMIT,
      select: {
        id: true,
        type: true,
        donatedAmount: true,
        requestedAmount: true,
        challengeStatus: true,
      },
    });
    const deletableIds = extras
      .filter((msg) => {
        // حفظ کارت‌های فعال اهدای کارت که هنوز تکمیل نشده‌اند
        if (
          msg.type === 'DONATION_REQUEST' &&
          msg.requestedAmount !== null &&
          msg.donatedAmount < msg.requestedAmount
        ) {
          return false;
        }
        // حفظ چالش‌های دوستانه باز یا در حال اجرا
        if (
          msg.type === 'FRIENDLY_CHALLENGE' &&
          (msg.challengeStatus === 'OPEN' || msg.challengeStatus === 'IN_PROGRESS')
        ) {
          return false;
        }
        return true;
      })
      .map((e) => e.id);
    if (deletableIds.length > 0) {
      await this.prisma.clanMessage.deleteMany({
        where: { id: { in: deletableIds } },
      });
    }
  }

  private async recalculateTotalTrophies(
    tx: Pick<PrismaClient, 'clanMember' | 'clan'>,
    clanId: string,
  ): Promise<number> {
    const members = await tx.clanMember.findMany({
      where: { clanId },
      select: { user: { select: { trophies: true } } },
    });
    const totalTrophies = members.reduce((sum, m) => sum + (m.user?.trophies ?? 0), 0);
    await tx.clan.update({
      where: { id: clanId },
      data: { totalTrophies },
    });
    return totalTrophies;
  }

  public async searchClans(query?: string, limit = 30): Promise<ClanSummaryDTO[]> {
    const trimmed = (query ?? '').trim();
    const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));

    const clans = await this.prisma.clan.findMany({
      where: trimmed
        ? {
            OR: [
              { name: { contains: trimmed, mode: 'insensitive' } },
              { tag: { contains: trimmed.toUpperCase(), mode: 'insensitive' } },
            ],
          }
        : undefined,
      include: {
        _count: { select: { members: true } },
      },
      orderBy: [{ totalTrophies: 'desc' }, { createdAt: 'desc' }],
      take: safeLimit,
    });

    const mapped: ClanSummaryDTO[] = clans.map((c) => ({
      id: c.id,
      name: c.name,
      tag: c.tag,
      description: c.description,
      badgeId: c.badgeId,
      minTrophies: c.minTrophies,
      isOpen: c.isOpen,
      totalTrophies: c.totalTrophies,
      memberCount: c._count.members,
      maxMembers: c.maxMembers,
      createdAt: c.createdAt.toISOString(),
    }));

    if (!trimmed) {
      // پیشنهاد کلن‌های دارای ظرفیت در صدر
      mapped.sort((a, b) => {
        const aHasSpace = a.memberCount < a.maxMembers ? 0 : 1;
        const bHasSpace = b.memberCount < b.maxMembers ? 0 : 1;
        if (aHasSpace !== bHasSpace) return aHasSpace - bHasSpace;
        return b.totalTrophies - a.totalTrophies;
      });
    }

    return mapped;
  }

  private async computeGlobalRank(totalTrophies: number): Promise<number> {
    if (typeof this.prisma.clan.count === 'function') {
      const higherCount = await this.prisma.clan.count({
        where: { totalTrophies: { gt: totalTrophies } },
      });
      return higherCount + 1;
    }
    const allClans = await this.prisma.clan.findMany({
      select: { totalTrophies: true },
    });
    const higherCount = allClans.filter((c) => c.totalTrophies > totalTrophies).length;
    return higherCount + 1;
  }

  private async computeWeeklyReceivedByUser(
    clanId: string,
    now = new Date(),
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const rows = await this.prisma.clanMessage.findMany({
      where: {
        clanId,
        type: 'DONATION_REQUEST',
        createdAt: { gte: weekAgo },
      },
      select: {
        userId: true,
        donatedAmount: true,
      },
    });
    for (const row of rows) {
      if (!row.userId || !row.donatedAmount) continue;
      map.set(row.userId, (map.get(row.userId) ?? 0) + row.donatedAmount);
    }
    return map;
  }

  private buildClanHighlights(
    members: Array<{
      userId: string;
      username: string;
      equippedFrameId: string;
      avatarFrameId?: string | null;
      avatarHeroId?: string | null;
      collectorAvatarId?: string | null;
      fallbackHeroId?: string | null;
      role: ClanRole;
      donationsThisWeek: number;
      tournamentChampionships: number;
    }>,
  ): {
    weeklyTotalDonations: number;
    topDonor: ClanTopDonorDTO | null;
    champions: ClanChampionDTO[];
  } {
    const weeklyTotalDonations = members.reduce((sum, m) => sum + m.donationsThisWeek, 0);

    let topDonor: ClanTopDonorDTO | null = null;
    for (const m of members) {
      if (m.donationsThisWeek <= 0) continue;
      if (!topDonor || m.donationsThisWeek > topDonor.weeklyDonations) {
        topDonor = {
          userId: m.userId,
          username: m.username,
          weeklyDonations: m.donationsThisWeek,
        };
      }
    }

    const champions: ClanChampionDTO[] = members
      .filter((m) => m.tournamentChampionships > 0)
      .sort((a, b) => b.tournamentChampionships - a.tournamentChampionships)
      .map((m) => ({
        userId: m.userId,
        username: m.username,
        equippedFrameId: m.equippedFrameId,
        avatarFrameId: m.avatarFrameId ?? m.equippedFrameId,
        avatarHeroId: m.avatarHeroId ?? null,
        collectorAvatarId: m.collectorAvatarId ?? null,
        fallbackHeroId: m.fallbackHeroId ?? null,
        role: m.role,
        tournamentChampionships: m.tournamentChampionships,
      }));

    return { weeklyTotalDonations, topDonor, champions };
  }

  public async getClanProfile(
    viewerUserId: string | null,
    clanId: string,
    presenceMap?: ReadonlyMap<string, UserPresenceStatus>,
    now = new Date(),
  ): Promise<ClanProfileDTO> {
    const [clan, viewer] = await Promise.all([
      this.prisma.clan.findUnique({
        where: { id: clanId },
        include: {
          members: {
            include: {
              user: {
                select: CLAN_MEMBER_USER_SELECT,
              },
            },
            orderBy: { joinedAt: 'asc' },
          },
        },
      }),
      viewerUserId
        ? this.prisma.user.findUnique({
            where: { id: viewerUserId },
            select: {
              id: true,
              trophies: true,
              clanDonationsToday: true,
              clanDonationResetDate: true,
              lastCardRequestAt: true,
              clanMembership: { select: { clanId: true, role: true } },
            },
          })
        : Promise.resolve(null),
    ]);

    if (!clan) throw new Error('CLAN_NOT_FOUND');

    const weeklyReceivedMap = await this.computeWeeklyReceivedByUser(clan.id, now);

    const members: ClanProfileMemberDTO[] = clan.members.map((m) => {
      const frameId = m.user.equippedFrameId ?? DEFAULT_EQUIPPED_FRAME_ID;
      const deckFirst = (m.user as { deck?: Array<{ characterId: string }> }).deck?.[0]?.characterId ?? null;
      return {
        id: m.id,
        userId: m.userId,
        username: m.user.username,
        role: m.role as ClanRole,
        trophies: m.user.trophies,
        league: getLeagueForTrophies(m.user.trophies),
        equippedFrameId: frameId,
        avatarFrameId: frameId,
        avatarHeroId: m.user.avatarHeroId ?? null,
        collectorAvatarId: m.user.collectorAvatarId ?? null,
        fallbackHeroId: deckFirst,
        presenceStatus: presenceMap?.get(m.userId) ?? 'offline',
        weeklyDonated: m.donationsThisWeek,
        weeklyReceived: weeklyReceivedMap.get(m.userId) ?? 0,
        donationsThisWeek: m.donationsThisWeek,
        tournamentChampionships: m.user.tournamentChampionships ?? 0,
        joinedAt: m.joinedAt.toISOString(),
      };
    });

    members.sort((a, b) => {
      if (b.trophies !== a.trophies) return b.trophies - a.trophies;
      return ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
    });

    const totalTrophies = members.reduce((sum, m) => sum + m.trophies, 0);
    const [globalRank] = await Promise.all([this.computeGlobalRank(totalTrophies)]);
    const { weeklyTotalDonations, topDonor, champions } = this.buildClanHighlights(members);

    const isMember = Boolean(viewer?.clanMembership && viewer.clanMembership.clanId === clan.id);
    const myRole = isMember ? ((viewer!.clanMembership!.role as ClanRole) ?? null) : null;
    const isInAnyClan = Boolean(viewer?.clanMembership);
    const canJoin =
      Boolean(viewer) &&
      !isInAnyClan &&
      clan.isOpen &&
      members.length < clan.maxMembers &&
      (viewer?.trophies ?? 0) >= clan.minTrophies;

    const donationState = viewer ? computeClanDonationState(viewer, now) : null;

    return {
      id: clan.id,
      name: clan.name,
      tag: clan.tag,
      badgeId: clan.badgeId,
      description: clan.description,
      joinType: clan.isOpen ? 'OPEN' : 'INVITE_ONLY',
      isOpen: clan.isOpen,
      minTrophies: clan.minTrophies,
      totalTrophies,
      globalRank,
      memberCount: members.length,
      maxMembers: clan.maxMembers,
      weeklyTotalDonations,
      topDonor,
      champions,
      members,
      viewerMembership: {
        isMember,
        myRole,
        canJoin,
      },
      nextCardRequestAt: donationState?.nextCardRequestAt ?? null,
      createdAt: clan.createdAt.toISOString(),
    };
  }

  public async getMyClan(
    userId: string,
    now = new Date(),
    presenceMap?: ReadonlyMap<string, UserPresenceStatus>,
  ): Promise<MyClanResponseDTO> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        clanDonationsToday: true,
        clanDonationResetDate: true,
        lastCardRequestAt: true,
        clanMembership: {
          select: {
            clanId: true,
            role: true,
          },
        },
      },
    });
    if (!user) throw new Error('USER_NOT_FOUND');

    const donationState = computeClanDonationState(user, now);

    if (!user.clanMembership) {
      return { clan: null, donationState, nextCardRequestAt: donationState.nextCardRequestAt };
    }

    const clan = await this.prisma.clan.findUnique({
      where: { id: user.clanMembership.clanId },
      include: {
        members: {
          include: {
            user: {
              select: CLAN_MEMBER_USER_SELECT,
            },
          },
          orderBy: { joinedAt: 'asc' },
        },
        messages: {
          include: {
            user: {
              select: CLAN_MESSAGE_USER_SELECT,
            },
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: CLAN_CHAT_HISTORY_LIMIT,
        },
      },
    });

    if (!clan) {
      return { clan: null, donationState, nextCardRequestAt: donationState.nextCardRequestAt };
    }

    const weeklyReceivedMap = await this.computeWeeklyReceivedByUser(clan.id, now);
    const roleByUserId = new Map<string, ClanRole>();
    const members: ClanMemberDTO[] = clan.members.map((m) => {
      const role = m.role as ClanRole;
      roleByUserId.set(m.userId, role);
      const frameId = m.user.equippedFrameId ?? DEFAULT_EQUIPPED_FRAME_ID;
      const deckFirst = (m.user as { deck?: Array<{ characterId: string }> }).deck?.[0]?.characterId ?? null;
      return {
        id: m.id,
        userId: m.userId,
        username: m.user.username,
        trophies: m.user.trophies,
        league: getLeagueForTrophies(m.user.trophies),
        equippedFrameId: frameId,
        avatarFrameId: frameId,
        avatarHeroId: m.user.avatarHeroId ?? null,
        collectorAvatarId: m.user.collectorAvatarId ?? null,
        fallbackHeroId: deckFirst,
        role,
        donationsThisWeek: m.donationsThisWeek,
        weeklyDonated: m.donationsThisWeek,
        weeklyReceived: weeklyReceivedMap.get(m.userId) ?? 0,
        presenceStatus: presenceMap?.get(m.userId) ?? 'offline',
        tournamentChampionships: m.user.tournamentChampionships ?? 0,
        joinedAt: m.joinedAt.toISOString(),
      };
    });

    members.sort((a, b) => {
      if (b.trophies !== a.trophies) return b.trophies - a.trophies;
      return ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
    });

    const totalTrophies = members.reduce((sum, m) => sum + m.trophies, 0);
    const globalRank = await this.computeGlobalRank(totalTrophies);
    const { weeklyTotalDonations, topDonor, champions } = this.buildClanHighlights(
      members.map((m) => ({
        userId: m.userId,
        username: m.username,
        equippedFrameId: m.equippedFrameId,
        avatarFrameId: m.avatarFrameId,
        avatarHeroId: m.avatarHeroId,
        collectorAvatarId: m.collectorAvatarId,
        fallbackHeroId: m.fallbackHeroId,
        role: m.role,
        donationsThisWeek: m.donationsThisWeek,
        tournamentChampionships: m.tournamentChampionships ?? 0,
      })),
    );
    const messages = clan.messages
      .slice()
      .reverse()
      .map((msg) => this.mapMessageToDTO(msg, roleByUserId));

    const detail: ClanDetailDTO = {
      id: clan.id,
      name: clan.name,
      tag: clan.tag,
      description: clan.description,
      badgeId: clan.badgeId,
      minTrophies: clan.minTrophies,
      isOpen: clan.isOpen,
      totalTrophies,
      globalRank,
      weeklyTotalDonations,
      topDonor,
      champions,
      memberCount: members.length,
      maxMembers: clan.maxMembers,
      createdAt: clan.createdAt.toISOString(),
      myRole: user.clanMembership.role as ClanRole,
      pinnedMessage: clan.pinnedMessage ?? null,
      pinnedByUsername: clan.pinnedByUsername ?? null,
      lastRecruitAt: clan.lastRecruitAt ? clan.lastRecruitAt.toISOString() : null,
      members,
      messages,
    };

    return {
      clan: detail,
      donationState,
      nextCardRequestAt: donationState.nextCardRequestAt,
    };
  }

  public async updateClanSettings(
    actorUserId: string,
    input: UpdateClanSettingsInput,
  ): Promise<{ clanId: string; clan: ClanDetailDTO }> {
    const membership = await this.prisma.clanMember.findUnique({
      where: { userId: actorUserId },
      select: { clanId: true, role: true },
    });
    if (!membership) throw new Error('NOT_IN_CLAN');
    if (membership.role !== 'LEADER') throw new Error('CLAN_PERMISSION_DENIED');

    const data: {
      description?: string;
      badgeId?: string;
      minTrophies?: number;
      isOpen?: boolean;
    } = {};

    if (input.description !== undefined) {
      const rawDesc = input.description.trim();
      if (rawDesc.length > CLAN_DESCRIPTION_MAX_LEN) {
        throw new Error('CLAN_DESCRIPTION_TOO_LONG');
      }
      data.description = sanitizeDisplayText(rawDesc, CLAN_DESCRIPTION_MAX_LEN);
      if (data.description && defaultProfanityFilter.isProfane(data.description)) {
        throw new Error('CLAN_DESCRIPTION_PROFANITY');
      }
    }

    if (input.badgeId !== undefined) {
      if (!CLAN_BADGE_BY_ID.has(input.badgeId)) {
        throw new Error('CLAN_BADGE_INVALID');
      }
      data.badgeId = input.badgeId;
    }

    if (input.minTrophies !== undefined) {
      const mt = Math.floor(Number(input.minTrophies));
      if (!Number.isFinite(mt) || mt < 0 || mt > 100_000) {
        throw new Error('CLAN_MIN_TROPHIES_INVALID');
      }
      data.minTrophies = mt;
    }

    if (input.isOpen !== undefined) {
      data.isOpen = Boolean(input.isOpen);
    }

    if (Object.keys(data).length > 0) {
      await this.prisma.clan.update({
        where: { id: membership.clanId },
        data,
      });
    }

    const myClan = await this.getMyClan(actorUserId);
    if (!myClan.clan) throw new Error('CLAN_NOT_FOUND');
    return { clanId: membership.clanId, clan: myClan.clan };
  }

  public async suggestAvailableTags(options?: {
    preferredTag?: string;
    clanName?: string;
    count?: number;
  }): Promise<string[]> {
    const targetCount = Math.max(1, Math.min(12, Math.floor(options?.count ?? 4)));
    const preferred = normalizeClanTag(options?.preferredTag ?? '').replace(/[^A-Z0-9]/g, '');
    const seen = new Set<string>();
    const candidates: string[] = [];

    const tryAdd = (raw: string) => {
      const cleaned = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, CLAN_TAG_MAX_LEN);
      if (!cleaned || seen.has(cleaned)) return;
      if (preferred && cleaned === preferred) return;
      if (!isValidClanTag(cleaned)) return;
      if (defaultProfanityFilter.isProfane(cleaned)) return;
      seen.add(cleaned);
      candidates.push(cleaned);
    };

    const addVariantsForBase = (rawBase: string) => {
      const base = rawBase.replace(/[^A-Z0-9]/g, '').toUpperCase();
      if (!base) return;
      const base4 = base.slice(0, 4);
      const base3 = base.slice(0, 3);

      for (const sfx of ['7', '9', 'X', '1', 'Z', '3', '5', '8', '2', '4', '6']) {
        if (base4.length >= 2) tryAdd(`${base4}${sfx}`);
      }
      for (const dbl of ['99', '77', '01', '07', '24', '88']) {
        if (base3.length === 3) tryAdd(`${base3}${dbl}`);
      }
      for (const sfx of ['7', '9', 'X', '1', 'Z']) {
        if (base3.length === 3) tryAdd(`${base3}${sfx}`);
      }
    };

    if (preferred) {
      addVariantsForBase(preferred);
    }

    const nameAscii = (options?.clanName ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (nameAscii.length >= 3) {
      tryAdd(nameAscii.slice(0, 4));
      tryAdd(nameAscii.slice(0, 5));
      addVariantsForBase(nameAscii);
    }

    const shuffledPrefixes = shuffleStrings(CLAN_TAG_THEMED_PREFIXES);
    const shuffledSingles = shuffleStrings(CLAN_TAG_SINGLE_SUFFIXES);
    const shuffledDoubles = shuffleStrings(CLAN_TAG_DOUBLE_SUFFIXES);

    for (let i = 0; i < shuffledPrefixes.length; i++) {
      const prefix = shuffledPrefixes[i]!;
      const sfx1 = shuffledSingles[i % shuffledSingles.length]!;
      const sfx2 = shuffledSingles[(i + 5) % shuffledSingles.length]!;
      const dbl = shuffledDoubles[i % shuffledDoubles.length]!;
      tryAdd(`${prefix}${sfx1}`);
      tryAdd(`${prefix.slice(0, 3)}${dbl}`);
      tryAdd(`${prefix}${sfx2}`);
      tryAdd(prefix);
    }

    const takenRows =
      candidates.length > 0
        ? await this.prisma.clan.findMany({
            where: { tag: { in: candidates } },
            select: { tag: true },
          })
        : [];
    const takenSet = new Set(takenRows.map((row) => row.tag));

    const available: string[] = [];
    for (const candidate of candidates) {
      if (!takenSet.has(candidate)) {
        available.push(candidate);
        if (available.length >= targetCount) return available;
      }
    }

    const fallbackCandidates: string[] = [];
    const fallbackSeen = new Set<string>(seen);
    if (preferred) fallbackSeen.add(preferred);
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (let attempt = 0; attempt < 40 && fallbackCandidates.length < targetCount * 4; attempt++) {
      let code = '';
      for (let i = 0; i < 3; i++) {
        code += letters[randomInt(0, letters.length)]!;
      }
      code += String(randomInt(10, 99));
      if (!fallbackSeen.has(code) && isValidClanTag(code) && !defaultProfanityFilter.isProfane(code)) {
        fallbackSeen.add(code);
        fallbackCandidates.push(code);
      }
    }

    if (fallbackCandidates.length > 0) {
      const fallbackTakenRows = await this.prisma.clan.findMany({
        where: { tag: { in: fallbackCandidates } },
        select: { tag: true },
      });
      const fallbackTaken = new Set(fallbackTakenRows.map((row) => row.tag));
      for (const candidate of fallbackCandidates) {
        if (!fallbackTaken.has(candidate)) {
          available.push(candidate);
          if (available.length >= targetCount) break;
        }
      }
    }

    return available;
  }

  public async createClan(
    userId: string,
    input: CreateClanInput,
  ): Promise<ClanMutationResult & { clan: ClanDetailDTO; donationState: ClanDonationStateDTO }> {
    const name = sanitizeDisplayText(input.name ?? '', CLAN_NAME_MAX_LEN);
    if (name.length < CLAN_NAME_MIN_LEN || name.length > CLAN_NAME_MAX_LEN) {
      throw new Error('CLAN_NAME_INVALID');
    }
    if (defaultProfanityFilter.isProfane(name)) {
      throw new Error('CLAN_NAME_PROFANITY');
    }

    const tag = normalizeClanTag(input.tag ?? '');
    if (!isValidClanTag(tag)) {
      throw new Error('CLAN_TAG_INVALID');
    }

    const rawDescription = (input.description ?? '').trim();
    if (rawDescription.length > CLAN_DESCRIPTION_MAX_LEN) {
      throw new Error('CLAN_DESCRIPTION_TOO_LONG');
    }
    const description = sanitizeDisplayText(rawDescription, CLAN_DESCRIPTION_MAX_LEN);
    if (description && defaultProfanityFilter.isProfane(description)) {
      throw new Error('CLAN_DESCRIPTION_PROFANITY');
    }

    const badgeId = input.badgeId ?? 'badge_shadow';
    if (!CLAN_BADGE_BY_ID.has(badgeId)) {
      throw new Error('CLAN_BADGE_INVALID');
    }

    const minTrophies =
      input.minTrophies === undefined ? 0 : Math.floor(Number(input.minTrophies));
    if (!Number.isFinite(minTrophies) || minTrophies < 0 || minTrophies > 100_000) {
      throw new Error('CLAN_MIN_TROPHIES_INVALID');
    }

    const isOpen = input.isOpen ?? true;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        externalId: true,
        username: true,
        trophies: true,
        gold: true,
        clanMembership: { select: { id: true } },
      },
    });
    if (!user) throw new Error('USER_NOT_FOUND');
    if (user.clanMembership) throw new Error('CLAN_ALREADY_IN_CLAN');

    const [existingName, existingTag] = await Promise.all([
      this.prisma.clan.findFirst({
        where: { name: { equals: name, mode: 'insensitive' } },
        select: { id: true },
      }),
      this.prisma.clan.findUnique({
        where: { tag },
        select: { id: true },
      }),
    ]);
    if (existingName) throw new Error('CLAN_NAME_TAKEN');
    if (existingTag) throw new Error('CLAN_TAG_TAKEN');

    if (user.gold < CLAN_CREATION_COST_GOLD) {
      throw new Error('INSUFFICIENT_GOLD');
    }

    const debitKey =
      input.idempotencyKey ?? `clan_create_${userId}_${randomUUID().slice(0, 8)}`;
    const debitRes = await this.wallet.debit({
      externalUserId: user.externalId,
      currency: 'gold',
      amount: CLAN_CREATION_COST_GOLD,
      idempotencyKey: debitKey,
      reason: 'clan_create',
      metadata: { name, tag },
    });

    let createdClanId: string;
    let systemMessageRow;
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const clan = await tx.clan.create({
          data: {
            name,
            tag,
            description,
            badgeId,
            minTrophies,
            isOpen,
            totalTrophies: user.trophies,
            maxMembers: CLAN_DEFAULT_MAX_MEMBERS,
          },
        });

        await tx.clanMember.create({
          data: {
            clanId: clan.id,
            userId: user.id,
            role: 'LEADER',
            donationsThisWeek: 0,
          },
        });

        const sysMsg = await tx.clanMessage.create({
          data: {
            clanId: clan.id,
            userId: user.id,
            type: 'SYSTEM',
            content: `کلن «${name}» [${tag}] توسط ${user.username} تأسیس شد.`,
            donorIds: [],
          },
          include: {
            user: {
              select: CLAN_MESSAGE_USER_SELECT,
            },
          },
        });

        return { clan, sysMsg };
      });
      createdClanId = result.clan.id;
      systemMessageRow = result.sysMsg;
    } catch (err) {
      // اگر در شرایط رقابتی خطای یکتایی رخ داد، هزینه را برگردان
      await this.wallet
        .credit({
          externalUserId: user.externalId,
          currency: 'gold',
          amount: CLAN_CREATION_COST_GOLD,
          idempotencyKey: `${debitKey}:refund`,
          reason: 'clan_create_refund',
        })
        .catch(() => {});
      throw err;
    }

    const myClan = await this.getMyClan(userId);
    if (!myClan.clan) throw new Error('CLAN_NOT_FOUND');

    return {
      clanId: createdClanId,
      clan: myClan.clan,
      donationState: myClan.donationState,
      systemMessage: this.mapMessageToDTO(systemMessageRow),
      newGold: debitRes.balanceAfter,
    };
  }

  public async joinClan(
    userId: string,
    clanId: string,
  ): Promise<ClanMutationResult & { clan: ClanDetailDTO; donationState: ClanDonationStateDTO }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        trophies: true,
        clanMembership: { select: { id: true } },
      },
    });
    if (!user) throw new Error('USER_NOT_FOUND');
    if (user.clanMembership) throw new Error('CLAN_ALREADY_IN_CLAN');

    const sysMsg = await this.prisma.$transaction(async (tx) => {
      const clan = await tx.clan.findUnique({
        where: { id: clanId },
        include: { _count: { select: { members: true } } },
      });
      if (!clan) throw new Error('CLAN_NOT_FOUND');
      if (!clan.isOpen) throw new Error('CLAN_NOT_OPEN');
      if (clan._count.members >= clan.maxMembers) throw new Error('CLAN_FULL');
      if (user.trophies < clan.minTrophies) throw new Error('CLAN_TROPHIES_TOO_LOW');

      await tx.clanMember.create({
        data: {
          clanId: clan.id,
          userId: user.id,
          role: 'MEMBER',
          donationsThisWeek: 0,
        },
      });

      await this.recalculateTotalTrophies(tx, clan.id);

      return tx.clanMessage.create({
        data: {
          clanId: clan.id,
          userId: user.id,
          type: 'SYSTEM',
          content: `${user.username} به کلن پیوست.`,
          donorIds: [],
        },
        include: {
          user: {
            select: CLAN_MESSAGE_USER_SELECT,
          },
        },
      });
    });

    await this.pruneMessages(clanId);

    const myClan = await this.getMyClan(userId);
    if (!myClan.clan) throw new Error('CLAN_NOT_FOUND');

    return {
      clanId,
      clan: myClan.clan,
      donationState: myClan.donationState,
      systemMessage: this.mapMessageToDTO(sysMsg),
    };
  }

  public async leaveClan(userId: string): Promise<{
    clanId: string;
    clanDeleted: boolean;
    newLeaderUserId: string | null;
    systemMessages: ClanMessageDTO[];
  }> {
    const membership = await this.prisma.clanMember.findUnique({
      where: { userId },
      include: {
        user: { select: { id: true, username: true } },
      },
    });
    if (!membership) throw new Error('NOT_IN_CLAN');

    const outcome = await this.prisma.$transaction(async (tx) => {
      await tx.clanMember.delete({ where: { id: membership.id } });

      const remaining = await tx.clanMember.findMany({
        where: { clanId: membership.clanId },
        include: { user: { select: { id: true, username: true, trophies: true } } },
        orderBy: { joinedAt: 'asc' },
      });

      if (remaining.length === 0) {
        await tx.clan.delete({ where: { id: membership.clanId } });
        return {
          clanDeleted: true,
          newLeaderUserId: null,
          systemMessages: [] as ClanMessageDTO[],
        };
      }

      const systemRows = [];
      const leaveMsg = await tx.clanMessage.create({
        data: {
          clanId: membership.clanId,
          userId: null,
          type: 'SYSTEM',
          content: `${membership.user.username} کلن را ترک کرد.`,
          donorIds: [],
        },
      });
      systemRows.push(leaveMsg);

      let newLeaderUserId: string | null = null;
      if (membership.role === 'LEADER') {
        const oldestCoLeader = remaining.find((m) => m.role === 'CO_LEADER');
        const successor = oldestCoLeader ?? remaining[0]!;
        await tx.clanMember.update({
          where: { id: successor.id },
          data: { role: 'LEADER' },
        });
        newLeaderUserId = successor.userId;

        const promoMsg = await tx.clanMessage.create({
          data: {
            clanId: membership.clanId,
            userId: null,
            type: 'SYSTEM',
            content: `رهبری کلن به ${successor.user.username} منتقل شد.`,
            donorIds: [],
          },
        });
        systemRows.push(promoMsg);
      }

      await this.recalculateTotalTrophies(tx, membership.clanId);

      return {
        clanDeleted: false,
        newLeaderUserId,
        systemMessages: systemRows.map((row) => this.mapMessageToDTO(row)),
      };
    });

    if (!outcome.clanDeleted) {
      await this.pruneMessages(membership.clanId);
    }

    return {
      clanId: membership.clanId,
      ...outcome,
    };
  }

  public async updateMemberRole(
    actorUserId: string,
    targetUserId: string,
    action: 'promote' | 'demote',
  ): Promise<ClanMutationResult & { newRole: ClanRole; clan: ClanDetailDTO }> {
    if (actorUserId === targetUserId) throw new Error('CLAN_CANNOT_TARGET_SELF');
    if (action !== 'promote' && action !== 'demote') {
      throw new Error('CLAN_INVALID_ROLE_ACTION');
    }

    const [actor, target] = await Promise.all([
      this.prisma.clanMember.findUnique({
        where: { userId: actorUserId },
        include: { user: { select: { username: true } } },
      }),
      this.prisma.clanMember.findUnique({
        where: { userId: targetUserId },
        include: { user: { select: { username: true } } },
      }),
    ]);

    if (!actor) throw new Error('NOT_IN_CLAN');
    if (actor.role !== 'LEADER') throw new Error('CLAN_PERMISSION_DENIED');
    if (!target || target.clanId !== actor.clanId) {
      throw new Error('CLAN_TARGET_NOT_FOUND');
    }

    let nextRole: ClanRole;
    if (action === 'promote') {
      if (target.role !== 'MEMBER') throw new Error('CLAN_INVALID_ROLE_ACTION');
      nextRole = 'CO_LEADER';
    } else {
      if (target.role !== 'CO_LEADER') throw new Error('CLAN_INVALID_ROLE_ACTION');
      nextRole = 'MEMBER';
    }

    const sysMsg = await this.prisma.$transaction(async (tx) => {
      await tx.clanMember.update({
        where: { id: target.id },
        data: { role: nextRole },
      });

      const content =
        action === 'promote'
          ? `${target.user.username} به مقام معاون ارتقا یافت.`
          : `${target.user.username} به مقام عضو تنزل یافت.`;

      return tx.clanMessage.create({
        data: {
          clanId: actor.clanId,
          userId: null,
          type: 'SYSTEM',
          content,
          donorIds: [],
        },
      });
    });

    await this.pruneMessages(actor.clanId);
    const myClan = await this.getMyClan(actorUserId);
    if (!myClan.clan) throw new Error('CLAN_NOT_FOUND');

    return {
      clanId: actor.clanId,
      newRole: nextRole,
      systemMessage: this.mapMessageToDTO(sysMsg),
      clan: myClan.clan,
    };
  }

  public async kickMember(
    actorUserId: string,
    targetUserId: string,
  ): Promise<ClanMutationResult & { clan: ClanDetailDTO }> {
    if (actorUserId === targetUserId) throw new Error('CLAN_CANNOT_TARGET_SELF');

    const [actor, target] = await Promise.all([
      this.prisma.clanMember.findUnique({
        where: { userId: actorUserId },
        include: { user: { select: { username: true } } },
      }),
      this.prisma.clanMember.findUnique({
        where: { userId: targetUserId },
        include: { user: { select: { username: true } } },
      }),
    ]);

    if (!actor) throw new Error('NOT_IN_CLAN');
    if (actor.role !== 'LEADER' && actor.role !== 'CO_LEADER') {
      throw new Error('CLAN_PERMISSION_DENIED');
    }
    if (!target || target.clanId !== actor.clanId) {
      throw new Error('CLAN_TARGET_NOT_FOUND');
    }

    if (actor.role === 'CO_LEADER' && target.role !== 'MEMBER') {
      throw new Error('CLAN_PERMISSION_DENIED');
    }
    if (target.role === 'LEADER') {
      throw new Error('CLAN_PERMISSION_DENIED');
    }

    const sysMsg = await this.prisma.$transaction(async (tx) => {
      await tx.clanMember.delete({ where: { id: target.id } });
      await this.recalculateTotalTrophies(tx, actor.clanId);

      return tx.clanMessage.create({
        data: {
          clanId: actor.clanId,
          userId: null,
          type: 'SYSTEM',
          content: `${target.user.username} توسط ${actor.user.username} از کلن اخراج شد.`,
          donorIds: [],
        },
      });
    });

    await this.pruneMessages(actor.clanId);
    const myClan = await this.getMyClan(actorUserId);
    if (!myClan.clan) throw new Error('CLAN_NOT_FOUND');

    return {
      clanId: actor.clanId,
      systemMessage: this.mapMessageToDTO(sysMsg),
      clan: myClan.clan,
    };
  }

  public async sendMessage(
    userId: string,
    rawContent: string,
    now = new Date(),
  ): Promise<ClanMessageDTO> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, chatMutedUntil: true },
    });
    if (user?.chatMutedUntil && user.chatMutedUntil.getTime() > now.getTime()) {
      throw new Error('CHAT_MUTED');
    }

    const rawTrimmed = (rawContent ?? '').trim();
    if (rawTrimmed.length > CLAN_MESSAGE_MAX_LEN) {
      throw new Error('CLAN_MESSAGE_INVALID');
    }
    const content = sanitizeDisplayText(rawTrimmed, CLAN_MESSAGE_MAX_LEN);
    if (content.length < 1 || content.length > CLAN_MESSAGE_MAX_LEN) {
      throw new Error('CLAN_MESSAGE_INVALID');
    }

    const membership = await this.prisma.clanMember.findUnique({
      where: { userId },
      select: { clanId: true, role: true },
    });
    if (!membership) throw new Error('NOT_IN_CLAN');

    const profanityCheck = defaultProfanityFilter.check(rawTrimmed);
    if (profanityCheck.isProfane) {
      this.onAutoModBlocked?.({
        userId,
        username: user?.username ?? '',
        roomId: membership.clanId,
        rawContent: rawTrimmed.slice(0, 300),
        reason: profanityCheck.reason ?? 'profanity',
      });
      throw new Error('CLAN_MESSAGE_PROFANITY');
    }

    const nowMs = now.getTime();
    const prev = this.lastUserMessage.get(userId);
    if (
      prev &&
      prev.content === content.toLowerCase() &&
      nowMs - prev.sentAt < CLAN_DUPLICATE_MESSAGE_WINDOW_MS
    ) {
      throw new Error('CLAN_MESSAGE_DUPLICATE');
    }

    const created = await this.prisma.clanMessage.create({
      data: {
        clanId: membership.clanId,
        userId,
        type: 'CHAT',
        content,
        donorIds: [],
      },
      include: {
        user: {
          select: CLAN_MESSAGE_USER_SELECT,
        },
      },
    });

    this.lastUserMessage.set(userId, { content: content.toLowerCase(), sentAt: nowMs });
    if (this.lastUserMessage.size > 5000) {
      for (const [k, v] of this.lastUserMessage) {
        if (nowMs - v.sentAt >= CLAN_DUPLICATE_MESSAGE_WINDOW_MS) {
          this.lastUserMessage.delete(k);
        }
      }
    }

    void this.pruneMessages(membership.clanId).catch((err) => {
      console.error('[ClanService] pruneMessages failed:', err);
    });
    return this.mapMessageToDTO(created);
  }

  public async requestCard(
    userId: string,
    cardId: string,
    now = new Date(),
  ): Promise<{
    message: ClanMessageDTO;
    donationState: ClanDonationStateDTO;
    nextCardRequestAt: string | null;
  }> {
    const charDef = CHARACTER_BY_ID.get(cardId);
    if (!charDef) throw new Error('CHARACTER_NOT_FOUND');

    if (!CLAN_REQUESTABLE_RARITIES.includes(charDef.rarity)) {
      throw new Error('CARD_RARITY_NOT_REQUESTABLE');
    }

    const requestedAmount = CLAN_REQUEST_AMOUNT_BY_RARITY[charDef.rarity];
    if (!requestedAmount) throw new Error('CARD_RARITY_NOT_REQUESTABLE');

    const membership = await this.prisma.clanMember.findUnique({
      where: { userId },
      select: { clanId: true, role: true },
    });
    if (!membership) throw new Error('NOT_IN_CLAN');

    const requesterUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { totalMatchesPlayed: true },
    });
    if ((requesterUser?.totalMatchesPlayed ?? 0) < CLAN_DONATION_MIN_MATCHES) {
      throw new Error('CLAN_DONATION_MIN_MATCHES_REQUIRED');
    }

    const cutoff = new Date(now.getTime() - CLAN_REQUEST_COOLDOWN_MS);

    const { msg, updatedUser } = await this.prisma.$transaction(async (tx) => {
      const claim = await tx.user.updateMany({
        where: {
          id: userId,
          OR: [{ lastCardRequestAt: null }, { lastCardRequestAt: { lte: cutoff } }],
        },
        data: { lastCardRequestAt: now },
      });
      if (claim.count !== 1) {
        throw new Error('CARD_REQUEST_COOLDOWN_ACTIVE');
      }

      const freshUser = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          username: true,
          clanDonationsToday: true,
          clanDonationResetDate: true,
          lastCardRequestAt: true,
        },
      });

      const createdMsg = await tx.clanMessage.create({
        data: {
          clanId: membership.clanId,
          userId,
          type: 'DONATION_REQUEST',
          content: `درخواست کارت ${charDef.nameFa}`,
          cardId: charDef.id,
          requestedAmount,
          donatedAmount: 0,
          donorIds: [],
          createdAt: now,
        },
        include: {
          user: {
            select: CLAN_MESSAGE_USER_SELECT,
          },
        },
      });

      return { msg: createdMsg, updatedUser: freshUser };
    });

    await this.pruneMessages(membership.clanId);

    const donationState = computeClanDonationState(updatedUser, now);

    return {
      message: this.mapMessageToDTO(msg),
      donationState,
      nextCardRequestAt: donationState.nextCardRequestAt,
    };
  }

  public async donateCard(
    donorUserId: string,
    messageId: string,
    now = new Date(),
  ): Promise<DonateCardResult> {
    const todayKey = getUtcDateKey(now);

    const txResult = await this.prisma.$transaction(async (tx) => {
      const donorMembership = await tx.clanMember.findUnique({
        where: { userId: donorUserId },
        include: {
          user: {
            select: {
              id: true,
              externalId: true,
              username: true,
              totalMatchesPlayed: true,
              clanDonationsToday: true,
              clanDonationResetDate: true,
              lastCardRequestAt: true,
            },
          },
        },
      });
      if (!donorMembership) throw new Error('NOT_IN_CLAN');
      if ((donorMembership.user.totalMatchesPlayed ?? 0) < CLAN_DONATION_MIN_MATCHES) {
        throw new Error('CLAN_DONATION_MIN_MATCHES_REQUIRED');
      }

      const message = await tx.clanMessage.findUnique({
        where: { id: messageId },
        include: {
          user: {
            select: CLAN_MESSAGE_USER_SELECT,
          },
        },
      });
      if (!message || message.type !== 'DONATION_REQUEST' || !message.cardId) {
        throw new Error('DONATION_REQUEST_NOT_FOUND');
      }
      if (message.clanId !== donorMembership.clanId) {
        throw new Error('DONATION_REQUEST_WRONG_CLAN');
      }
      if (!message.userId || message.userId === donorUserId) {
        throw new Error('CANNOT_DONATE_TO_SELF');
      }

      const charDef = CHARACTER_BY_ID.get(message.cardId);
      if (!charDef) throw new Error('CHARACTER_NOT_FOUND');
      if (!CLAN_REQUESTABLE_RARITIES.includes(charDef.rarity)) {
        throw new Error('CARD_RARITY_NOT_REQUESTABLE');
      }

      const requestedAmount =
        message.requestedAmount ?? CLAN_REQUEST_AMOUNT_BY_RARITY[charDef.rarity] ?? 0;
      if (message.donatedAmount >= requestedAmount) {
        throw new Error('REQUEST_ALREADY_FULFILLED');
      }

      const currentTodayDonations =
        donorMembership.user.clanDonationResetDate === todayKey
          ? donorMembership.user.clanDonationsToday
          : 0;
      if (currentTodayDonations >= CLAN_DAILY_DONATION_LIMIT) {
        throw new Error('DONATION_DAILY_LIMIT_REACHED');
      }

      const currentDonorIds = parseDonorIds(message.donorIds);
      const donatedByMeToThis = currentDonorIds.filter((id) => id === donorUserId).length;
      if (donatedByMeToThis >= CLAN_MAX_DONATIONS_PER_REQUEST) {
        throw new Error('REQUEST_DONOR_LIMIT_REACHED');
      }

      // کسر اتمیک ۱ کپی از کارت اهداکننده
      const decResult = await tx.userCharacter.updateMany({
        where: {
          userId: donorUserId,
          characterId: charDef.id,
          cardsCount: { gte: 1 },
        },
        data: { cardsCount: { decrement: 1 } },
      });
      if (decResult.count !== 1) {
        throw new Error('INSUFFICIENT_CARDS_TO_DONATE');
      }

      const donorCharAfter = await tx.userCharacter.findUnique({
        where: { userId_characterId: { userId: donorUserId, characterId: charDef.id } },
        select: { cardsCount: true },
      });

      // افزودن ۱ کپی به درخواست‌کننده
      const startLevel = CHARACTERS_CATALOG.rarities[charDef.rarity].startLevel;
      await tx.userCharacter.upsert({
        where: { userId_characterId: { userId: message.userId, characterId: charDef.id } },
        update: { cardsCount: { increment: 1 } },
        create: {
          userId: message.userId,
          characterId: charDef.id,
          level: startLevel,
          cardsCount: 1,
        },
      });

      // ثبت اتمیک اهدا در پیام درخواست (جلوگیری از بیش از حد پر شدن در همزمانی)
      const nextDonorIds = [...currentDonorIds, donorUserId];
      const msgGuard = await tx.clanMessage.updateMany({
        where: {
          id: message.id,
          donatedAmount: message.donatedAmount,
        },
        data: {
          donatedAmount: message.donatedAmount + 1,
          donorIds: nextDonorIds,
        },
      });
      if (msgGuard.count !== 1) {
        throw new Error('REQUEST_ALREADY_FULFILLED');
      }

      // به‌روزرسانی سقف روزانه اهداکننده
      const updatedDonorUser = await tx.user.update({
        where: { id: donorUserId },
        data: {
          clanDonationsToday: currentTodayDonations + 1,
          clanDonationResetDate: todayKey,
        },
        select: {
          externalId: true,
          clanDonationsToday: true,
          clanDonationResetDate: true,
          lastCardRequestAt: true,
        },
      });

      // افزایش آمار اهدای هفتگی عضو
      const updatedDonorMember = await tx.clanMember.update({
        where: { id: donorMembership.id },
        data: { donationsThisWeek: { increment: 1 } },
        select: { donationsThisWeek: true },
      });

      return {
        clanId: donorMembership.clanId,
        rarity: charDef.rarity as RarityId,
        cardId: charDef.id,
        donorExternalId: updatedDonorUser.externalId,
        updatedDonorUser,
        donorDonationsThisWeek: updatedDonorMember.donationsThisWeek,
        newCardCount: donorCharAfter?.cardsCount ?? 0,
        updatedMessageRaw: {
          ...message,
          donatedAmount: message.donatedAmount + 1,
          donorIds: nextDonorIds,
        },
      };
    });

    const rewardDef = CLAN_DONATION_REWARD_BY_RARITY[txResult.rarity] ?? { gold: 15, passXp: 5 };
    const creditRes = await this.wallet.credit({
      externalUserId: txResult.donorExternalId,
      currency: 'gold',
      amount: rewardDef.gold,
      idempotencyKey: `clan_donate_${messageId}_${donorUserId}_${txResult.updatedMessageRaw.donatedAmount}_${randomUUID().slice(0, 6)}`,
      reason: `clan_donation_${txResult.rarity}`,
      metadata: {
        clanId: txResult.clanId,
        messageId,
        cardId: txResult.cardId,
      },
    });

    if (this.battlePassService && rewardDef.passXp > 0) {
      await this.battlePassService.addXp(donorUserId, rewardDef.passXp);
    }

    return {
      clanId: txResult.clanId,
      message: this.mapMessageToDTO(txResult.updatedMessageRaw),
      reward: {
        gold: rewardDef.gold,
        passXp: rewardDef.passXp,
        cardId: txResult.cardId,
        rarity: txResult.rarity,
      },
      donationState: computeClanDonationState(txResult.updatedDonorUser, now),
      donorDonationsThisWeek: txResult.donorDonationsThisWeek,
      newGold: creditRes.balanceAfter,
      newCardCount: txResult.newCardCount,
    };
  }

  public async pinMessage(
    actorUserId: string,
    rawContent: string | null,
  ): Promise<{
    clanId: string;
    pinnedMessage: string | null;
    pinnedByUsername: string | null;
  }> {
    const membership = await this.prisma.clanMember.findUnique({
      where: { userId: actorUserId },
      include: {
        user: { select: { username: true } },
      },
    });
    if (!membership) throw new Error('NOT_IN_CLAN');
    if (membership.role !== 'LEADER' && membership.role !== 'CO_LEADER') {
      throw new Error('CLAN_PERMISSION_DENIED');
    }

    const rawTrimmed = (rawContent ?? '').trim();
    if (rawTrimmed.length > CLAN_PINNED_MESSAGE_MAX_LEN) {
      throw new Error('CLAN_PINNED_MESSAGE_TOO_LONG');
    }

    const sanitized = sanitizeDisplayText(rawTrimmed, CLAN_PINNED_MESSAGE_MAX_LEN);
    if (sanitized && defaultProfanityFilter.isProfane(sanitized)) {
      throw new Error('CLAN_PINNED_MESSAGE_PROFANITY');
    }
    const nextPinned = sanitized.length > 0 ? sanitized : null;
    const nextPinnedBy = nextPinned ? membership.user.username : null;

    await this.prisma.clan.update({
      where: { id: membership.clanId },
      data: {
        pinnedMessage: nextPinned,
        pinnedByUsername: nextPinnedBy,
      },
    });

    return {
      clanId: membership.clanId,
      pinnedMessage: nextPinned,
      pinnedByUsername: nextPinnedBy,
    };
  }

  public async getClanMessagesForAdmin(
    clanId: string,
    limit = CLAN_CHAT_STORAGE_LIMIT,
  ): Promise<ClanMessageDTO[]> {
    const safeLimit = Math.max(1, Math.min(CLAN_CHAT_STORAGE_LIMIT, Math.floor(limit)));
    const rows = await this.prisma.clanMessage.findMany({
      where: { clanId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: safeLimit,
      include: {
        user: {
          select: CLAN_MESSAGE_USER_SELECT,
        },
      },
    });
    return rows.reverse().map((row) => this.mapMessageToDTO(row));
  }

  public async deleteMessageByAdmin(
    messageId: string,
    expectedClanId?: string,
  ): Promise<{ deleted: boolean; clanId: string | null; messageId: string }> {
    const existing = await this.prisma.clanMessage.findUnique({
      where: { id: messageId },
      select: { id: true, clanId: true },
    });
    if (!existing) {
      return { deleted: false, clanId: expectedClanId ?? null, messageId };
    }
    if (expectedClanId && existing.clanId !== expectedClanId) {
      return { deleted: false, clanId: existing.clanId, messageId };
    }
    await this.prisma.clanMessage.delete({
      where: { id: messageId },
    });
    return { deleted: true, clanId: existing.clanId, messageId };
  }

  public async postFriendlyChallenge(userId: string): Promise<{
    clanId: string;
    message: ClanMessageDTO;
  }> {
    const membership = await this.prisma.clanMember.findUnique({
      where: { userId },
      include: {
        user: { select: { username: true, equippedFrameId: true } },
      },
    });
    if (!membership) throw new Error('NOT_IN_CLAN');

    const existingOpen = await this.prisma.clanMessage.findFirst({
      where: {
        clanId: membership.clanId,
        userId,
        type: 'FRIENDLY_CHALLENGE',
        challengeStatus: 'OPEN',
      },
      select: { id: true },
    });
    if (existingOpen) {
      throw new Error('CLAN_CHALLENGE_ALREADY_OPEN');
    }

    const created = await this.prisma.clanMessage.create({
      data: {
        clanId: membership.clanId,
        userId,
        type: 'FRIENDLY_CHALLENGE',
        content: `چالش دوستانه لول ۵ از ${membership.user.username}`,
        donorIds: [],
        challengeStatus: 'OPEN',
      },
      include: {
        user: {
          select: CLAN_MESSAGE_USER_SELECT,
        },
      },
    });

    await this.pruneMessages(membership.clanId);
    return {
      clanId: membership.clanId,
      message: this.mapMessageToDTO(created),
    };
  }

  public async claimFriendlyChallenge(
    accepterUserId: string,
    messageId: string,
  ): Promise<{
    clanId: string;
    challengerUserId: string;
    message: ClanMessageDTO;
  }> {
    const membership = await this.prisma.clanMember.findUnique({
      where: { userId: accepterUserId },
      include: {
        user: { select: { username: true } },
      },
    });
    if (!membership) throw new Error('NOT_IN_CLAN');

    const msg = await this.prisma.clanMessage.findUnique({
      where: { id: messageId },
      include: {
        user: {
          select: CLAN_MESSAGE_USER_SELECT,
        },
      },
    });
    if (!msg || msg.type !== 'FRIENDLY_CHALLENGE') {
      throw new Error('CLAN_CHALLENGE_NOT_FOUND');
    }
    if (msg.clanId !== membership.clanId) {
      throw new Error('CLAN_PERMISSION_DENIED');
    }
    if (!msg.userId || msg.userId === accepterUserId) {
      throw new Error('FRIEND_CANNOT_CHALLENGE_SELF');
    }
    if (msg.challengeStatus !== 'OPEN') {
      throw new Error('CLAN_CHALLENGE_NOT_OPEN');
    }

    const updated = await this.prisma.clanMessage.updateMany({
      where: {
        id: messageId,
        challengeStatus: 'OPEN',
      },
      data: {
        challengeStatus: 'IN_PROGRESS',
        challengeOpponentName: membership.user.username,
      },
    });
    if (updated.count !== 1) {
      throw new Error('CLAN_CHALLENGE_NOT_OPEN');
    }

    return {
      clanId: membership.clanId,
      challengerUserId: msg.userId,
      message: this.mapMessageToDTO({
        ...msg,
        challengeStatus: 'IN_PROGRESS',
        challengeOpponentName: membership.user.username,
      }),
    };
  }

  public async revertFriendlyChallengeToOpen(messageId: string): Promise<ClanMessageDTO | null> {
    await this.prisma.clanMessage.updateMany({
      where: { id: messageId, challengeStatus: 'IN_PROGRESS' },
      data: {
        challengeStatus: 'OPEN',
        challengeOpponentName: null,
        challengeMatchId: null,
      },
    });
    const msg = await this.prisma.clanMessage.findUnique({
      where: { id: messageId },
      include: {
        user: {
          select: CLAN_MESSAGE_USER_SELECT,
        },
      },
    });
    return msg ? this.mapMessageToDTO(msg) : null;
  }

  public async attachMatchToChallenge(
    messageId: string,
    matchId: string,
  ): Promise<ClanMessageDTO | null> {
    const updated = await this.prisma.clanMessage.update({
      where: { id: messageId },
      data: { challengeMatchId: matchId },
      include: {
        user: {
          select: CLAN_MESSAGE_USER_SELECT,
        },
      },
    });
    return this.mapMessageToDTO(updated);
  }

  public async completeFriendlyChallengeByMatchId(
    matchId: string,
    winnerName: string,
  ): Promise<{ clanId: string; message: ClanMessageDTO } | null> {
    const msg = await this.prisma.clanMessage.findFirst({
      where: {
        type: 'FRIENDLY_CHALLENGE',
        challengeMatchId: matchId,
      },
    });
    if (!msg) return null;

    const updated = await this.prisma.clanMessage.update({
      where: { id: msg.id },
      data: {
        challengeStatus: 'COMPLETED',
        challengeWinnerName: winnerName,
      },
      include: {
        user: {
          select: CLAN_MESSAGE_USER_SELECT,
        },
      },
    });

    return {
      clanId: updated.clanId,
      message: this.mapMessageToDTO(updated),
    };
  }

  public async cancelFriendlyChallenge(
    userId: string,
    messageId: string,
  ): Promise<{ clanId: string; message: ClanMessageDTO }> {
    const membership = await this.prisma.clanMember.findUnique({
      where: { userId },
      select: { clanId: true },
    });
    if (!membership) throw new Error('NOT_IN_CLAN');

    const msg = await this.prisma.clanMessage.findUnique({
      where: { id: messageId },
      include: {
        user: {
          select: CLAN_MESSAGE_USER_SELECT,
        },
      },
    });
    if (!msg || msg.type !== 'FRIENDLY_CHALLENGE') {
      throw new Error('CLAN_CHALLENGE_NOT_FOUND');
    }
    if (msg.clanId !== membership.clanId || msg.userId !== userId) {
      throw new Error('CLAN_PERMISSION_DENIED');
    }
    if (msg.challengeStatus !== 'OPEN') {
      throw new Error('CLAN_CHALLENGE_NOT_OPEN');
    }

    const updated = await this.prisma.clanMessage.updateMany({
      where: { id: messageId, challengeStatus: 'OPEN' },
      data: { challengeStatus: 'CANCELLED' },
    });
    if (updated.count !== 1) {
      throw new Error('CLAN_CHALLENGE_NOT_OPEN');
    }

    return {
      clanId: membership.clanId,
      message: this.mapMessageToDTO({
        ...msg,
        challengeStatus: 'CANCELLED',
      }),
    };
  }
}
