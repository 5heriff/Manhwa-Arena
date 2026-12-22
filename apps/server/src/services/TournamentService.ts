import {
  CHARACTERS,
  CHARACTERS_CATALOG,
  DEFAULT_EQUIPPED_FRAME_ID,
  TOURNAMENT_MAX_LOSSES,
  TOURNAMENT_MAX_WINS,
  TOURNAMENT_MILESTONES,
  TOURNAMENT_MILESTONE_BY_WINS,
  TOURNAMENT_REENTRY_CRYSTAL_COST,
  TOURNAMENT_STANDARD_LEVEL,
  getLeagueForTrophies,
  type RarityId,
  type TournamentDTO,
  type TournamentEntryDTO,
  type TournamentEntryStatus,
  type TournamentLeaderboardDTO,
  type TournamentLeaderboardEntryDTO,
  type TournamentMatchResultDTO,
  type TournamentMilestoneRewardDTO,
  type TournamentStateResponseDTO,
  type TournamentStatus,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import type { IWalletProvider } from '../adapters/wallet/IWalletProvider.js';
import type { BattlePassService } from './BattlePassService.js';

export function getIsoWeekBounds(date: Date = new Date()): {
  code: string;
  weekNumber: number;
  year: number;
  startsAt: Date;
  endsAt: Date;
} {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7; // Monday = 1 .. Sunday = 7
  const startsAt = new Date(utc);
  startsAt.setUTCDate(utc.getUTCDate() - (dayNum - 1));
  startsAt.setUTCHours(0, 0, 0, 0);

  const endsAt = new Date(startsAt);
  endsAt.setUTCDate(startsAt.getUTCDate() + 7);
  endsAt.setUTCMilliseconds(-1);

  const thursday = new Date(startsAt);
  thursday.setUTCDate(startsAt.getUTCDate() + 3);
  const year = thursday.getUTCFullYear();
  const firstJan = new Date(Date.UTC(year, 0, 1));
  const weekNumber = Math.ceil(((thursday.getTime() - firstJan.getTime()) / 86_400_000 + 1) / 7);
  const code = `WEEK-${year}-W${String(weekNumber).padStart(2, '0')}`;

  return { code, weekNumber, year, startsAt, endsAt };
}

function parseClaimedMilestones(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const nums = raw.filter((v): v is number => typeof v === 'number' && Number.isInteger(v));
  return [...new Set(nums)].sort((a, b) => a - b);
}

function toTournamentDTO(row: {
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
}): TournamentDTO {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
    status: row.status as TournamentStatus,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    maxWins: row.maxWins,
    maxLosses: row.maxLosses,
    reentryCrystalCost: row.reentryCrystalCost,
    standardLevel: TOURNAMENT_STANDARD_LEVEL,
  };
}

function toEntryDTO(row: {
  id: string;
  tournamentId: string;
  userId: string;
  currentWins: number;
  currentLosses: number;
  bestWins: number;
  status: string;
  attempts: number;
  claimedMilestones: unknown;
  updatedAt: Date;
}): TournamentEntryDTO {
  return {
    id: row.id,
    tournamentId: row.tournamentId,
    userId: row.userId,
    currentWins: row.currentWins,
    currentLosses: row.currentLosses,
    bestWins: row.bestWins,
    status: row.status as TournamentEntryStatus,
    attempts: row.attempts,
    claimedMilestones: parseClaimedMilestones(row.claimedMilestones),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function pickRandomCharacterByRarity(rarity: RarityId, rng: () => number = Math.random) {
  const pool = CHARACTERS.filter((c) => c.rarity === rarity);
  const candidates = pool.length > 0 ? pool : CHARACTERS;
  const idx = Math.floor(rng() * candidates.length);
  return candidates[idx] ?? candidates[0]!;
}

const MAX_PROCESSED_MATCH_IDS = 5000;

export class TournamentService {
  private readonly prisma: PrismaClient;
  private readonly wallet: IWalletProvider;
  private readonly battlePassService?: BattlePassService;
  private readonly processedMatchIds = new Set<string>();

  constructor(
    prisma: PrismaClient,
    wallet: IWalletProvider,
    battlePassService?: BattlePassService,
  ) {
    this.prisma = prisma;
    this.wallet = wallet;
    this.battlePassService = battlePassService;
  }

  /** دریافت تورنمنت فعال فعلی (اولویت با تورنمنت سفارشی فعال) یا ساخت خودکار هفتگی */
  public async getOrCreateActiveTournament(now: Date = new Date()) {
    const active = await this.prisma.tournament.findFirst({
      where: {
        status: 'ACTIVE',
        endsAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (active) {
      return active;
    }

    const bounds = getIsoWeekBounds(now);

    const existing = await this.prisma.tournament.findUnique({
      where: { code: bounds.code },
    });
    if (existing) {
      // اگر تورنمنت هفتگی قبلاً ENDED شده است، دوباره ACTIVE نشود
      return existing;
    }

    // بستن تورنمنت‌های منقضی‌شده قبلی
    await this.prisma.tournament.updateMany({
      where: {
        status: 'ACTIVE',
        endsAt: { lt: now },
      },
      data: { status: 'ENDED' },
    });

    try {
      return await this.prisma.tournament.create({
        data: {
          code: bounds.code,
          title: `تورنمنت هفتگی آرنا (هفته ${bounds.weekNumber})`,
          description:
            'نبرد عادلانه با لول برابر ۵ — ۶ برد برای قهرمانی، حداکثر ۳ باخت! اولین ورود رایگان است.',
          status: 'ACTIVE',
          startsAt: bounds.startsAt,
          endsAt: bounds.endsAt,
          maxWins: TOURNAMENT_MAX_WINS,
          maxLosses: TOURNAMENT_MAX_LOSSES,
          reentryCrystalCost: TOURNAMENT_REENTRY_CRYSTAL_COST,
        },
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'P2002') {
        const raced = await this.prisma.tournament.findUnique({
          where: { code: bounds.code },
        });
        if (raced) return raced;
      }
      throw err;
    }
  }

  public async getOrCreateEntry(tournamentId: string, userId: string) {
    const existing = await this.prisma.tournamentEntry.findUnique({
      where: {
        tournamentId_userId: { tournamentId, userId },
      },
    });
    if (existing) return existing;

    try {
      return await this.prisma.tournamentEntry.create({
        data: {
          tournamentId,
          userId,
          currentWins: 0,
          currentLosses: 0,
          bestWins: 0,
          status: 'IDLE',
          attempts: 0,
          claimedMilestones: [],
        },
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'P2002') {
        const raced = await this.prisma.tournamentEntry.findUnique({
          where: {
            tournamentId_userId: { tournamentId, userId },
          },
        });
        if (raced) return raced;
      }
      throw err;
    }
  }

  public async getCurrentState(
    userId: string,
    now: Date = new Date(),
  ): Promise<TournamentStateResponseDTO> {
    const tournament = await this.getOrCreateActiveTournament(now);
    const entry = await this.getOrCreateEntry(tournament.id, userId);

    return {
      tournament: toTournamentDTO(tournament),
      entry: toEntryDTO(entry),
      milestones: TOURNAMENT_MILESTONES,
    };
  }

  public async getActiveEntryForUser(
    userId: string,
    now: Date = new Date(),
  ): Promise<{ tournament: TournamentDTO; entry: TournamentEntryDTO } | null> {
    const tournament = await this.getOrCreateActiveTournament(now);
    const entry = await this.prisma.tournamentEntry.findUnique({
      where: {
        tournamentId_userId: { tournamentId: tournament.id, userId },
      },
    });
    if (!entry || entry.status !== 'ACTIVE') return null;
    return {
      tournament: toTournamentDTO(tournament),
      entry: toEntryDTO(entry),
    };
  }

  /**
   * ثبت‌نام اولیه (رایگان) یا ورود مجدد پس از ۳ باخت (۲۰ کریستال).
   * bestWins و claimedMilestones در ورود مجدد حفظ می‌شوند.
   */
  public async enterTournament(
    userId: string,
    idempotencyKey?: string,
    now: Date = new Date(),
  ): Promise<{
    tournament: TournamentDTO;
    entry: TournamentEntryDTO;
    crystalsSpent: number;
    wasFree: boolean;
  }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, externalId: true, crystals: true },
    });
    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    const tournament = await this.getOrCreateActiveTournament(now);
    if (tournament.status !== 'ACTIVE') {
      throw new Error('TOURNAMENT_NOT_ACTIVE');
    }

    const entry = await this.getOrCreateEntry(tournament.id, userId);

    if (entry.status === 'ACTIVE') {
      throw new Error('TOURNAMENT_ALREADY_ACTIVE');
    }
    if (entry.status === 'COMPLETED') {
      throw new Error('TOURNAMENT_ALREADY_COMPLETED');
    }

    const isFirstEntry = entry.attempts === 0;
    let crystalsSpent = 0;

    if (!isFirstEntry) {
      if (entry.status !== 'ELIMINATED') {
        throw new Error('TOURNAMENT_CANNOT_REENTER');
      }
      crystalsSpent = tournament.reentryCrystalCost;
      if (user.crystals < crystalsSpent) {
        throw new Error('INSUFFICIENT_CRYSTALS');
      }
    }

    // قفل خوش‌بینانه اتمیک قبل از کسر کریستال
    const lockResult = await this.prisma.tournamentEntry.updateMany({
      where: {
        id: entry.id,
        status: entry.status,
        attempts: entry.attempts,
      },
      data: {
        currentWins: 0,
        currentLosses: 0,
        status: 'ACTIVE',
        attempts: entry.attempts + 1,
        // bestWins و claimedMilestones عمداً حفظ می‌شوند
      },
    });
    if (lockResult.count !== 1) {
      throw new Error('TOURNAMENT_ALREADY_ACTIVE');
    }

    if (!isFirstEntry && crystalsSpent > 0) {
      const key =
        idempotencyKey ??
        `tournament_reentry_${tournament.id}_${userId}_a${entry.attempts + 1}`;
      try {
        await this.wallet.debit({
          externalUserId: user.externalId,
          currency: 'crystals',
          amount: crystalsSpent,
          idempotencyKey: key,
          reason: `tournament_reentry_${tournament.code}`,
          metadata: {
            tournamentId: tournament.id,
            attempt: entry.attempts + 1,
          },
        });
      } catch (err) {
        // بازگردانی وضعیت ورودی در صورت خطای کسر از کیف پول
        await this.prisma.tournamentEntry.update({
          where: { id: entry.id },
          data: {
            currentWins: entry.currentWins,
            currentLosses: entry.currentLosses,
            status: entry.status,
            attempts: entry.attempts,
          },
        });
        throw err;
      }
    }

    const updated = await this.prisma.tournamentEntry.findUniqueOrThrow({
      where: { id: entry.id },
    });

    return {
      tournament: toTournamentDTO(tournament),
      entry: toEntryDTO(updated),
      crystalsSpent,
      wasFree: isFirstEntry,
    };
  }

  private rememberProcessedMatchKey(key: string): void {
    this.processedMatchIds.add(key);
    if (this.processedMatchIds.size > MAX_PROCESSED_MATCH_IDS) {
      const oldest = this.processedMatchIds.values().next().value;
      if (oldest !== undefined) {
        this.processedMatchIds.delete(oldest);
      }
    }
  }

  /**
   * ثبت نتیجه نبرد تورنمنت و اعطای اتمیک جایزه پله جدید (حداکثر یک‌بار برای هر پله).
   */
  public async recordTournamentMatchResult(params: {
    userId: string;
    won: boolean;
    matchId: string;
    now?: Date;
  }): Promise<TournamentMatchResultDTO | null> {
    const matchKey = `${params.userId}:${params.matchId}`;
    if (this.processedMatchIds.has(matchKey)) {
      return null;
    }
    this.rememberProcessedMatchKey(matchKey);

    try {
      const now = params.now ?? new Date();
      const user = await this.prisma.user.findUnique({
        where: { id: params.userId },
        select: {
          id: true,
          externalId: true,
          tournamentBestWins: true,
          tournamentChampionships: true,
        },
      });
      if (!user) return null;

      const tournament = await this.getOrCreateActiveTournament(now);

      // قفل خوش‌بینانه اتمیک روی TournamentEntry داخل تراکنش
      const txResult = await this.prisma.$transaction(async (tx) => {
        const existingEntry = await tx.tournamentEntry.findUnique({
          where: {
            tournamentId_userId: { tournamentId: tournament.id, userId: params.userId },
          },
        });
        if (!existingEntry || existingEntry.status !== 'ACTIVE') {
          return {
            applied: false as const,
            entry: existingEntry,
          };
        }

        const nextWins = params.won ? existingEntry.currentWins + 1 : existingEntry.currentWins;
        const nextLosses = params.won
          ? existingEntry.currentLosses
          : existingEntry.currentLosses + 1;
        const nextBestWins = Math.max(existingEntry.bestWins, nextWins);

        let nextStatus: TournamentEntryStatus = 'ACTIVE';
        if (nextWins >= tournament.maxWins) {
          nextStatus = 'COMPLETED';
        } else if (nextLosses >= tournament.maxLosses) {
          nextStatus = 'ELIMINATED';
        }

        const claimed = parseClaimedMilestones(existingEntry.claimedMilestones);
        const milestoneDef = params.won
          ? TOURNAMENT_MILESTONE_BY_WINS.get(nextWins)
          : undefined;
        const shouldAwardMilestone = Boolean(
          milestoneDef && !claimed.includes(milestoneDef.wins),
        );
        const nextClaimed =
          shouldAwardMilestone && milestoneDef
            ? [...claimed, milestoneDef.wins].sort((a, b) => a - b)
            : claimed;

        const updateRes = await tx.tournamentEntry.updateMany({
          where: {
            id: existingEntry.id,
            updatedAt: existingEntry.updatedAt,
          },
          data: {
            currentWins: nextWins,
            currentLosses: nextLosses,
            bestWins: nextBestWins,
            status: nextStatus,
            claimedMilestones: nextClaimed,
          },
        });

        if (updateRes.count !== 1) {
          return {
            applied: false as const,
            entry: null,
          };
        }

        return {
          applied: true as const,
          nextWins,
          nextLosses,
          nextBestWins,
          nextStatus,
          shouldAwardMilestone,
          milestoneDef,
        };
      });

      if (!txResult.applied) {
        if (!txResult.entry) {
          return null;
        }
        return {
          tournamentId: tournament.id,
          won: params.won,
          currentWins: txResult.entry.currentWins,
          currentLosses: txResult.entry.currentLosses,
          bestWins: txResult.entry.bestWins,
          status: txResult.entry.status as TournamentEntryStatus,
          milestoneReward: null,
        };
      }

      const {
        nextWins,
        nextLosses,
        nextBestWins,
        nextStatus,
        shouldAwardMilestone,
        milestoneDef,
      } = txResult;

      // به‌روزرسانی آمار تاریخی تورنمنت روی پروفایل کاربر
      const nextUserBestWins = Math.max(user.tournamentBestWins ?? 0, nextBestWins);
      const justWonChampionship = nextStatus === 'COMPLETED';
      if (nextUserBestWins !== (user.tournamentBestWins ?? 0) || justWonChampionship) {
        await this.prisma.user.update({
          where: { id: user.id },
          data: {
            tournamentBestWins: nextUserBestWins,
            ...(justWonChampionship
              ? { tournamentChampionships: { increment: 1 } }
              : {}),
          },
        });
      }

      let milestoneReward: TournamentMilestoneRewardDTO | null = null;

      if (shouldAwardMilestone && milestoneDef) {
        let goldEarned = 0;
        let crystalsEarned = 0;
        let passXpEarned = 0;
        let cardDrop: TournamentMilestoneRewardDTO['cardDrop'] = null;

        if (milestoneDef.gold > 0) {
          await this.wallet.credit({
            externalUserId: user.externalId,
            currency: 'gold',
            amount: milestoneDef.gold,
            idempotencyKey: `tourn_m${milestoneDef.wins}_gold_${tournament.id}_${user.id}`,
            reason: `tournament_milestone_${milestoneDef.wins}_gold`,
            metadata: {
              tournamentId: tournament.id,
              matchId: params.matchId,
              wins: milestoneDef.wins,
            },
          });
          goldEarned = milestoneDef.gold;
        }

        if (milestoneDef.crystals && milestoneDef.crystals > 0) {
          await this.wallet.credit({
            externalUserId: user.externalId,
            currency: 'crystals',
            amount: milestoneDef.crystals,
            idempotencyKey: `tourn_m${milestoneDef.wins}_crystals_${tournament.id}_${user.id}`,
            reason: `tournament_milestone_${milestoneDef.wins}_crystals`,
            metadata: {
              tournamentId: tournament.id,
              matchId: params.matchId,
              wins: milestoneDef.wins,
            },
          });
          crystalsEarned = milestoneDef.crystals;
        }

        if (milestoneDef.cards) {
          const picked = pickRandomCharacterByRarity(milestoneDef.cards.rarity);
          const existingChar = await this.prisma.userCharacter.findUnique({
            where: {
              userId_characterId: {
                userId: user.id,
                characterId: picked.id,
              },
            },
          });
          if (!existingChar) {
            const startLevel = CHARACTERS_CATALOG.rarities[picked.rarity].startLevel;
            await this.prisma.userCharacter.create({
              data: {
                userId: user.id,
                characterId: picked.id,
                level: startLevel,
                cardsCount: Math.max(0, milestoneDef.cards.count - 1),
              },
            });
            cardDrop = {
              characterId: picked.id,
              rarity: picked.rarity,
              cardsAdded: milestoneDef.cards.count,
              isNewUnlock: true,
            };
          } else {
            await this.prisma.userCharacter.update({
              where: { id: existingChar.id },
              data: { cardsCount: { increment: milestoneDef.cards.count } },
            });
            cardDrop = {
              characterId: picked.id,
              rarity: picked.rarity,
              cardsAdded: milestoneDef.cards.count,
              isNewUnlock: false,
            };
          }
        }

        if (milestoneDef.passXp && milestoneDef.passXp > 0 && this.battlePassService) {
          await this.battlePassService.addXp(user.id, milestoneDef.passXp);
          passXpEarned = milestoneDef.passXp;
        }

        milestoneReward = {
          wins: milestoneDef.wins,
          goldEarned,
          crystalsEarned,
          passXpEarned,
          cardDrop,
        };
      }

      return {
        tournamentId: tournament.id,
        won: params.won,
        currentWins: nextWins,
        currentLosses: nextLosses,
        bestWins: nextBestWins,
        status: nextStatus,
        milestoneReward,
      };
    } catch (err) {
      this.processedMatchIds.delete(matchKey);
      throw err;
    }
  }

  /** جدول ۲۰ بازیکن برتر تورنمنت فعال بر اساس bestWins (و زمان زودتر در صورت تساوی) */
  public async getLeaderboard(
    userId: string,
    limit = 20,
    now: Date = new Date(),
  ): Promise<TournamentLeaderboardDTO> {
    const tournament = await this.getOrCreateActiveTournament(now);

    const userSelect = {
      id: true,
      username: true,
      trophies: true,
      equippedFrameId: true,
      avatarHeroId: true,
      collectorAvatarId: true,
      deck: {
        orderBy: { slotIndex: 'asc' as const },
        take: 1,
        select: { characterId: true },
      },
      clanMembership: {
        select: {
          clan: {
            select: { tag: true },
          },
        },
      },
    };

    const rows = await this.prisma.tournamentEntry.findMany({
      where: {
        tournamentId: tournament.id,
        attempts: { gt: 0 },
      },
      include: {
        user: { select: userSelect },
      },
      orderBy: [{ bestWins: 'desc' }, { updatedAt: 'asc' }],
      take: limit,
    });

    const entries: TournamentLeaderboardEntryDTO[] = rows.map((row, idx) => ({
      rank: idx + 1,
      userId: row.userId,
      username: row.user.username,
      trophies: row.user.trophies,
      league: getLeagueForTrophies(row.user.trophies),
      avatarFrameId: row.user.equippedFrameId ?? DEFAULT_EQUIPPED_FRAME_ID,
      avatarHeroId: row.user.avatarHeroId ?? null,
      collectorAvatarId: row.user.collectorAvatarId ?? null,
      fallbackHeroId: row.user.deck?.[0]?.characterId ?? null,
      clanTag: row.user.clanMembership?.clan?.tag ?? null,
      bestWins: row.bestWins,
      currentWins: row.currentWins,
      status: row.status as TournamentEntryStatus,
      attempts: row.attempts,
    }));

    let myEntry = entries.find((e) => e.userId === userId) ?? null;
    if (!myEntry) {
      const myRow = await this.prisma.tournamentEntry.findUnique({
        where: {
          tournamentId_userId: { tournamentId: tournament.id, userId },
        },
        include: {
          user: { select: userSelect },
        },
      });
      if (myRow && myRow.attempts > 0) {
        const aheadCount = await this.prisma.tournamentEntry.count({
          where: {
            tournamentId: tournament.id,
            attempts: { gt: 0 },
            OR: [
              { bestWins: { gt: myRow.bestWins } },
              {
                bestWins: myRow.bestWins,
                updatedAt: { lt: myRow.updatedAt },
              },
            ],
          },
        });
        myEntry = {
          rank: aheadCount + 1,
          userId: myRow.userId,
          username: myRow.user.username,
          trophies: myRow.user.trophies,
          league: getLeagueForTrophies(myRow.user.trophies),
          avatarFrameId: myRow.user.equippedFrameId ?? DEFAULT_EQUIPPED_FRAME_ID,
          avatarHeroId: myRow.user.avatarHeroId ?? null,
          collectorAvatarId: myRow.user.collectorAvatarId ?? null,
          fallbackHeroId: myRow.user.deck?.[0]?.characterId ?? null,
          clanTag: myRow.user.clanMembership?.clan?.tag ?? null,
          bestWins: myRow.bestWins,
          currentWins: myRow.currentWins,
          status: myRow.status as TournamentEntryStatus,
          attempts: myRow.attempts,
        };
      }
    }

    return {
      tournamentId: tournament.id,
      code: tournament.code,
      entries,
      myEntry,
    };
  }
}
