import type { LeagueDef } from '../constants/leagues.js';
import type { RarityId } from './combat.js';

export type TournamentStatus = 'ACTIVE' | 'ENDED';
export type TournamentEntryStatus = 'IDLE' | 'ACTIVE' | 'ELIMINATED' | 'COMPLETED';

export const TOURNAMENT_STANDARD_LEVEL = 5;
export const TOURNAMENT_MAX_WINS = 6;
export const TOURNAMENT_MAX_LOSSES = 3;
export const TOURNAMENT_REENTRY_CRYSTAL_COST = 20;
export const TOURNAMENT_BOT_FALLBACK_MS = 15_000;
export const TOURNAMENT_MATCHMAKING_WIN_TOLERANCE = 2;

export interface TournamentMilestoneDef {
  wins: number;
  titleFa: string;
  gold: number;
  crystals?: number;
  cards?: {
    rarity: RarityId;
    count: number;
  };
  passXp?: number;
}

export const TOURNAMENT_MILESTONES: readonly TournamentMilestoneDef[] = [
  {
    wins: 1,
    titleFa: 'برد اول',
    gold: 75,
  },
  {
    wins: 2,
    titleFa: 'برد دوم',
    gold: 120,
    cards: { rarity: 'common', count: 4 },
  },
  {
    wins: 3,
    titleFa: 'برد سوم',
    gold: 200,
    cards: { rarity: 'rare', count: 2 },
  },
  {
    wins: 4,
    titleFa: 'برد چهارم',
    gold: 300,
    crystals: 10,
  },
  {
    wins: 5,
    titleFa: 'برد پنجم',
    gold: 450,
    cards: { rarity: 'epic', count: 1 },
  },
  {
    wins: 6,
    titleFa: 'قهرمانی تورنمنت',
    gold: 700,
    crystals: 25,
    cards: { rarity: 'epic', count: 1 },
    passXp: 100,
  },
] as const;

export const TOURNAMENT_MILESTONE_BY_WINS: ReadonlyMap<number, TournamentMilestoneDef> = new Map(
  TOURNAMENT_MILESTONES.map((m) => [m.wins, m]),
);

export interface TournamentDTO {
  id: string;
  code: string;
  title: string;
  description: string;
  status: TournamentStatus;
  startsAt: string;
  endsAt: string;
  maxWins: number;
  maxLosses: number;
  reentryCrystalCost: number;
  standardLevel: number;
}

export interface TournamentEntryDTO {
  id: string;
  tournamentId: string;
  userId: string;
  currentWins: number;
  currentLosses: number;
  bestWins: number;
  status: TournamentEntryStatus;
  attempts: number;
  claimedMilestones: number[];
  updatedAt: string;
}

export interface TournamentStateResponseDTO {
  tournament: TournamentDTO;
  entry: TournamentEntryDTO;
  milestones: readonly TournamentMilestoneDef[];
}

export interface TournamentLeaderboardEntryDTO {
  rank: number;
  userId: string;
  username: string;
  trophies: number;
  league: LeagueDef;
  avatarFrameId: string;
  avatarHeroId?: string | null;
  collectorAvatarId?: string | null;
  fallbackHeroId?: string | null;
  clanTag: string | null;
  bestWins: number;
  currentWins: number;
  status: TournamentEntryStatus;
  attempts: number;
}

export interface TournamentLeaderboardDTO {
  tournamentId: string;
  code: string;
  entries: TournamentLeaderboardEntryDTO[];
  myEntry: TournamentLeaderboardEntryDTO | null;
}

export interface TournamentMilestoneRewardDTO {
  wins: number;
  goldEarned: number;
  crystalsEarned: number;
  passXpEarned: number;
  cardDrop: {
    characterId: string;
    rarity: RarityId;
    cardsAdded: number;
    isNewUnlock: boolean;
  } | null;
}

export interface TournamentMatchResultDTO {
  tournamentId: string;
  won: boolean;
  currentWins: number;
  currentLosses: number;
  bestWins: number;
  status: TournamentEntryStatus;
  milestoneReward: TournamentMilestoneRewardDTO | null;
}

export interface TournamentQueueStatusPayload {
  status: 'searching' | 'cancelled' | 'matched';
  waitSeconds?: number;
  messageFa?: string;
}

export interface TournamentErrorPayload {
  code: string;
  messageFa?: string;
}
