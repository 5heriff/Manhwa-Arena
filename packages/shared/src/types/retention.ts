import type { RarityId } from './combat.js';
import type { ChestRewardDTO, ChestType } from './economy.js';
import type { LeagueDef, LeagueId } from '../constants/leagues.js';

export type QuestType =
  | 'WIN_MATCHES'
  | 'CAST_ULTIMATES'
  | 'DEAL_DAMAGE'
  | 'UPGRADE_CARD'
  | 'PLAY_PVE';

export interface DailyQuestDTO {
  id: string;
  questType: QuestType;
  titleFa: string;
  descriptionFa: string;
  icon: string;
  targetValue: number;
  progress: number;
  rewardGold: number;
  rewardPassXp: number;
  claimed: boolean;
  completed: boolean;
  canClaim: boolean;
  expiresAt: string;
}

export interface DailyQuestsResponseDTO {
  quests: DailyQuestDTO[];
  expiresAt: string;
  claimableCount: number;
}

export type SeasonPassRewardType = 'gold' | 'crystals' | 'random_card' | 'chest' | 'emote' | 'frame';

export interface SeasonPassRewardDef {
  type: SeasonPassRewardType;
  amount?: number;
  rarity?: RarityId;
  chestType?: ChestType;
  cosmeticId?: string;
  labelFa: string;
  icon: string;
}

export interface SeasonPassTierDef {
  tier: number;
  free: SeasonPassRewardDef;
  premium: SeasonPassRewardDef;
}

export interface SeasonPassCatalog {
  seasonId: string;
  seasonNameFa: string;
  xpPerTier: number;
  maxTier: number;
  premiumCostCrystals: number;
  pvpWinXp: number;
  pvpLossXp: number;
  tiers: SeasonPassTierDef[];
}

export type SeasonPassTrack = 'free' | 'premium';
export type SeasonPassRewardStatus = 'locked' | 'claimable' | 'claimed';

export interface SeasonPassTierDTO {
  tier: number;
  requiredXp: number;
  unlocked: boolean;
  free: SeasonPassRewardDef;
  freeStatus: SeasonPassRewardStatus;
  premium: SeasonPassRewardDef;
  premiumStatus: SeasonPassRewardStatus;
}

export interface SeasonPassProgressDTO {
  seasonId: string;
  seasonNameFa: string;
  xp: number;
  xpPerTier: number;
  maxTier: number;
  maxXp: number;
  currentTier: number;
  xpIntoCurrentTier: number;
  isPremium: boolean;
  premiumCostCrystals: number;
  claimedFreeTiers: number[];
  claimedPremiumTiers: number[];
  tiers: SeasonPassTierDTO[];
  claimableCount: number;
}

export interface SeasonPassClaimResultDTO {
  tier: number;
  track: SeasonPassTrack;
  reward: SeasonPassRewardDef;
  goldEarned: number;
  crystalsEarned: number;
  chestReward: ChestRewardDTO | null;
  cardDrop: {
    characterId: string;
    rarity: RarityId;
    cardsAdded: number;
    isNewUnlock: boolean;
  } | null;
  progress: SeasonPassProgressDTO;
}

export interface LeagueTrackItemDTO {
  league: LeagueDef;
  unlocked: boolean;
  claimed: boolean;
  canClaim: boolean;
}

export interface LeagueStatusDTO {
  trophies: number;
  currentLeague: LeagueDef;
  nextLeague: LeagueDef | null;
  progressPercent: number;
  claimedLeagueIds: LeagueId[];
  leagues: LeagueTrackItemDTO[];
  claimableCount: number;
}

export interface LeaderboardEntryDTO {
  rank: number;
  userId: string;
  username: string;
  trophies: number;
  league: LeagueDef;
  equippedFrameId?: string;
  avatarHeroId?: string | null;
  collectorAvatarId?: string | null;
  fallbackHeroId?: string | null;
  clanId?: string | null;
  clanName?: string | null;
  clanTag?: string | null;
  clanBadgeId?: string | null;
  isCurrentUser: boolean;
}

export interface LeaderboardDTO {
  entries: LeaderboardEntryDTO[];
  currentUser: LeaderboardEntryDTO;
  totalPlayers: number;
}

export interface RetentionBadgesDTO {
  questsClaimable: number;
  battlePassClaimable: number;
  leaguesClaimable: number;
}
