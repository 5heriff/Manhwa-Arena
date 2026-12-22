import {
  LEAGUES,
  LEAGUE_BY_ID,
  getLeagueForTrophies,
  getNextLeague,
  type ChestRewardDTO,
  type LeaderboardDTO,
  type LeaderboardEntryDTO,
  type LeagueId,
  type LeagueStatusDTO,
  type LeagueTrackItemDTO,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { IWalletProvider } from '../adapters/wallet/IWalletProvider.js';
import type { EconomyService } from './EconomyService.js';

export function parseClaimedLeagueIds(raw: unknown): LeagueId[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set<LeagueId>();
  for (const item of raw) {
    if (typeof item === 'string' && LEAGUE_BY_ID.has(item as LeagueId)) {
      valid.add(item as LeagueId);
    }
  }
  return Array.from(valid);
}

export function computeLeagueProgressPercent(trophies: number): number {
  const current = getLeagueForTrophies(trophies);
  const next = getNextLeague(trophies);
  if (!next) return 100;
  const span = Math.max(1, next.minTrophies - current.minTrophies);
  const progressed = Math.max(0, trophies - current.minTrophies);
  return Math.min(100, Math.round((progressed / span) * 100));
}

export function buildLeagueStatus(trophies: number, claimedRaw: unknown): LeagueStatusDTO {
  const safeTrophies = Math.max(0, Math.floor(trophies));
  const claimedIds = parseClaimedLeagueIds(claimedRaw);
  const claimedSet = new Set<LeagueId>(claimedIds);
  const currentLeague = getLeagueForTrophies(safeTrophies);
  const nextLeague = getNextLeague(safeTrophies);

  const leagues: LeagueTrackItemDTO[] = LEAGUES.map((league) => {
    const unlocked = safeTrophies >= league.minTrophies;
    const claimed = claimedSet.has(league.id);
    const hasReward = league.reward !== null;
    return {
      league,
      unlocked,
      claimed,
      canClaim: unlocked && hasReward && !claimed,
    };
  });

  const claimableCount = leagues.filter((l) => l.canClaim).length;

  return {
    trophies: safeTrophies,
    currentLeague,
    nextLeague,
    progressPercent: computeLeagueProgressPercent(safeTrophies),
    claimedLeagueIds: claimedIds,
    leagues,
    claimableCount,
  };
}

export interface ClaimLeagueRewardResult {
  leagueId: LeagueId;
  goldEarned: number;
  crystalsEarned: number;
  chestReward: ChestRewardDTO | null;
  leagueStatus: LeagueStatusDTO;
  profile: UserProfileDTO;
}

export class LeagueService {
  private readonly prisma: PrismaClient;
  private readonly wallet: IWalletProvider;
  private readonly economyService: EconomyService;

  constructor(prisma: PrismaClient, wallet: IWalletProvider, economyService: EconomyService) {
    this.prisma = prisma;
    this.wallet = wallet;
    this.economyService = economyService;
  }

  public async getLeagueStatus(userId: string): Promise<LeagueStatusDTO> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { trophies: true, claimedLeagueIds: true },
    });
    if (!user) throw new Error('USER_NOT_FOUND');
    return buildLeagueStatus(user.trophies, user.claimedLeagueIds);
  }

  public async claimLeagueReward(
    userId: string,
    leagueIdRaw: string,
    idempotencyKey?: string,
  ): Promise<ClaimLeagueRewardResult> {
    const league = LEAGUE_BY_ID.get(leagueIdRaw as LeagueId);
    if (!league) throw new Error('LEAGUE_NOT_FOUND');
    if (!league.reward) throw new Error('LEAGUE_HAS_NO_REWARD');

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, externalId: true, trophies: true, claimedLeagueIds: true },
    });
    if (!user) throw new Error('USER_NOT_FOUND');

    if (user.trophies < league.minTrophies) {
      throw new Error('LEAGUE_NOT_REACHED');
    }

    const claimedIds = parseClaimedLeagueIds(user.claimedLeagueIds);
    if (claimedIds.includes(league.id)) {
      throw new Error('LEAGUE_REWARD_ALREADY_CLAIMED');
    }

    const nextClaimed = [...claimedIds, league.id];
    await this.prisma.user.update({
      where: { id: user.id },
      data: { claimedLeagueIds: nextClaimed },
    });

    const keyBase = idempotencyKey ?? `league_claim_${user.id}_${league.id}_${randomUUID().slice(0, 6)}`;
    let goldEarned = league.reward.gold ?? 0;
    let crystalsEarned = league.reward.crystals ?? 0;
    let chestReward: ChestRewardDTO | null = null;

    if (goldEarned > 0) {
      await this.wallet.credit({
        externalUserId: user.externalId,
        currency: 'gold',
        amount: goldEarned,
        idempotencyKey: `${keyBase}:gold`,
        reason: `league_reward_${league.id}`,
        metadata: { leagueId: league.id },
      });
    }

    if (crystalsEarned > 0) {
      await this.wallet.credit({
        externalUserId: user.externalId,
        currency: 'crystals',
        amount: crystalsEarned,
        idempotencyKey: `${keyBase}:crystals`,
        reason: `league_reward_${league.id}`,
        metadata: { leagueId: league.id },
      });
    }

    if (league.reward.chestType) {
      chestReward = await this.economyService.grantInstantChest(
        user.id,
        league.reward.chestType,
        `${keyBase}:chest`,
        `league_chest_${league.id}_${league.reward.chestType}`,
      );
    }

    const profile = await this.economyService.getUserProfile(user.id);
    const leagueStatus = buildLeagueStatus(profile.trophies, nextClaimed);

    return {
      leagueId: league.id,
      goldEarned,
      crystalsEarned,
      chestReward,
      leagueStatus,
      profile,
    };
  }

  public async getLeaderboard(userId: string, limit = 50): Promise<LeaderboardDTO> {
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
    const [topUsers, currentUser, totalPlayers] = await Promise.all([
      this.prisma.user.findMany({
        orderBy: [{ trophies: 'desc' }, { updatedAt: 'asc' }],
        take: safeLimit,
        select: {
          id: true,
          username: true,
          trophies: true,
          equippedFrameId: true,
          collectorAvatarId: true,
          clanMembership: {
            select: {
              clan: {
                select: {
                  id: true,
                  name: true,
                  tag: true,
                  badgeId: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          username: true,
          trophies: true,
          equippedFrameId: true,
          collectorAvatarId: true,
          clanMembership: {
            select: {
              clan: {
                select: {
                  id: true,
                  name: true,
                  tag: true,
                  badgeId: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.user.count(),
    ]);

    if (!currentUser) throw new Error('USER_NOT_FOUND');

    const entries: LeaderboardEntryDTO[] = topUsers.map((u, idx) => ({
      rank: idx + 1,
      userId: u.id,
      username: u.username,
      trophies: u.trophies,
      league: getLeagueForTrophies(u.trophies),
      equippedFrameId: u.equippedFrameId,
      collectorAvatarId: u.collectorAvatarId ?? null,
      clanId: u.clanMembership?.clan.id ?? null,
      clanName: u.clanMembership?.clan.name ?? null,
      clanTag: u.clanMembership?.clan.tag ?? null,
      clanBadgeId: u.clanMembership?.clan.badgeId ?? null,
      isCurrentUser: u.id === currentUser.id,
    }));

    const existingInTop = entries.find((e) => e.isCurrentUser);
    let currentUserEntry: LeaderboardEntryDTO;
    if (existingInTop) {
      currentUserEntry = existingInTop;
    } else {
      const higherCount = await this.prisma.user.count({
        where: { trophies: { gt: currentUser.trophies } },
      });
      currentUserEntry = {
        rank: higherCount + 1,
        userId: currentUser.id,
        username: currentUser.username,
        trophies: currentUser.trophies,
        league: getLeagueForTrophies(currentUser.trophies),
        equippedFrameId: currentUser.equippedFrameId,
        collectorAvatarId: currentUser.collectorAvatarId ?? null,
        clanId: currentUser.clanMembership?.clan.id ?? null,
        clanName: currentUser.clanMembership?.clan.name ?? null,
        clanTag: currentUser.clanMembership?.clan.tag ?? null,
        clanBadgeId: currentUser.clanMembership?.clan.badgeId ?? null,
        isCurrentUser: true,
      };
    }

    return {
      entries,
      currentUser: currentUserEntry,
      totalPlayers,
    };
  }
}
