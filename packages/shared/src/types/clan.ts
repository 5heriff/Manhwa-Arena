import type { RarityId } from './combat.js';
import type { LeagueDef } from '../constants/leagues.js';
import type { UserPresenceStatus } from './friend.js';

export type ClanRole = 'LEADER' | 'CO_LEADER' | 'MEMBER';
export type ClanMessageType = 'CHAT' | 'SYSTEM' | 'DONATION_REQUEST' | 'FRIENDLY_CHALLENGE';
export type ClanChallengeStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type ClanBadgeId =
  | 'badge_shadow'
  | 'badge_flame'
  | 'badge_crown'
  | 'badge_shield'
  | 'badge_lightning'
  | 'badge_swords'
  | 'badge_wing'
  | 'badge_yin_yang';

export interface ClanBadgeDef {
  id: ClanBadgeId;
  nameFa: string;
  icon: string;
  primaryColor: string;
  secondaryColor: string;
  borderColor: string;
}

export const CLAN_BADGES: readonly ClanBadgeDef[] = [
  {
    id: 'badge_shadow',
    nameFa: 'پادشاه سایه',
    icon: 'crown',
    primaryColor: '#5b21b6',
    secondaryColor: '#1e1b4b',
    borderColor: '#c4b5fd',
  },
  {
    id: 'badge_flame',
    nameFa: 'شعله نبرد',
    icon: 'flame',
    primaryColor: '#be123c',
    secondaryColor: '#450a0a',
    borderColor: '#fda4af',
  },
  {
    id: 'badge_crown',
    nameFa: 'تاج طلایی',
    icon: 'trophy',
    primaryColor: '#b45309',
    secondaryColor: '#451a03',
    borderColor: '#fde68a',
  },
  {
    id: 'badge_shield',
    nameFa: 'سپر آهنین',
    icon: 'shield',
    primaryColor: '#0f766e',
    secondaryColor: '#042f2e',
    borderColor: '#5eead4',
  },
  {
    id: 'badge_lightning',
    nameFa: 'صاعقه آسمان',
    icon: 'lightning',
    primaryColor: '#1d4ed8',
    secondaryColor: '#172554',
    borderColor: '#93c5fd',
  },
  {
    id: 'badge_swords',
    nameFa: 'تیغ‌های دوقلو',
    icon: 'swords',
    primaryColor: '#6d28d9',
    secondaryColor: '#2e1065',
    borderColor: '#e9d5ff',
  },
  {
    id: 'badge_wing',
    nameFa: 'بال ققنوس',
    icon: 'wing',
    primaryColor: '#c2410c',
    secondaryColor: '#431407',
    borderColor: '#fed7aa',
  },
  {
    id: 'badge_yin_yang',
    nameFa: 'مکتب مانهوا',
    icon: 'yin_yang',
    primaryColor: '#047857',
    secondaryColor: '#022c22',
    borderColor: '#6ee7b7',
  },
];

export const CLAN_BADGE_BY_ID: ReadonlyMap<string, ClanBadgeDef> = new Map(
  CLAN_BADGES.map((b) => [b.id, b]),
);

export const CLAN_CREATION_COST_GOLD = 500;
export const CLAN_DEFAULT_MAX_MEMBERS = 30;
export const CLAN_NAME_MIN_LEN = 3;
export const CLAN_NAME_MAX_LEN = 24;
export const CLAN_TAG_MIN_LEN = 3;
export const CLAN_TAG_MAX_LEN = 5;
export const CLAN_TAG_REGEX = /^[A-Z0-9]{3,5}$/;
export function isValidClanTag(tag: string): boolean {
  return (
    tag.length >= CLAN_TAG_MIN_LEN &&
    tag.length <= CLAN_TAG_MAX_LEN &&
    CLAN_TAG_REGEX.test(tag) &&
    /[A-Z]/.test(tag)
  );
}
export const CLAN_DESCRIPTION_MAX_LEN = 160;
export const CLAN_CHAT_HISTORY_LIMIT = 100;
export const CLAN_MESSAGE_MAX_LEN = 240;

export const CLAN_REQUEST_COOLDOWN_HOURS = 7;
export const CLAN_REQUEST_COOLDOWN_MS = CLAN_REQUEST_COOLDOWN_HOURS * 60 * 60 * 1000;
export const CLAN_DAILY_DONATION_LIMIT = 12;
export const CLAN_MAX_DONATIONS_PER_REQUEST = 2;

export const CLAN_REQUESTABLE_RARITIES: readonly RarityId[] = ['common', 'rare'];

export const CLAN_REQUEST_AMOUNT_BY_RARITY: Partial<Record<RarityId, number>> = {
  common: 6,
  rare: 2,
};

export const CLAN_DONATION_REWARD_BY_RARITY: Partial<
  Record<RarityId, { gold: number; passXp: number }>
> = {
  common: { gold: 15, passXp: 5 },
  rare: { gold: 40, passXp: 10 },
};

export const CLAN_ROLE_LABELS_FA: Record<ClanRole, string> = {
  LEADER: 'رهبر',
  CO_LEADER: 'معاون',
  MEMBER: 'عضو',
};

export interface ClanSummaryDTO {
  id: string;
  name: string;
  tag: string;
  description: string;
  badgeId: string;
  minTrophies: number;
  isOpen: boolean;
  totalTrophies: number;
  memberCount: number;
  maxMembers: number;
  createdAt: string;
}

export interface ClanMemberDTO {
  id: string;
  userId: string;
  username: string;
  trophies: number;
  league: LeagueDef;
  equippedFrameId: string;
  avatarFrameId?: string | null;
  avatarHeroId?: string | null;
  collectorAvatarId?: string | null;
  fallbackHeroId?: string | null;
  role: ClanRole;
  donationsThisWeek: number;
  weeklyDonated?: number;
  weeklyReceived?: number;
  presenceStatus?: UserPresenceStatus;
  tournamentChampionships?: number;
  joinedAt: string;
}

export type ClanJoinType = 'OPEN' | 'INVITE_ONLY';

export interface ClanTopDonorDTO {
  userId: string;
  username: string;
  weeklyDonations: number;
}

export interface ClanChampionDTO {
  userId: string;
  username: string;
  equippedFrameId: string;
  avatarFrameId?: string | null;
  avatarHeroId?: string | null;
  collectorAvatarId?: string | null;
  fallbackHeroId?: string | null;
  role: ClanRole;
  tournamentChampionships: number;
}

export interface ClanProfileMemberDTO {
  id: string;
  userId: string;
  username: string;
  role: ClanRole;
  trophies: number;
  league: LeagueDef;
  equippedFrameId: string;
  avatarFrameId?: string | null;
  avatarHeroId?: string | null;
  collectorAvatarId?: string | null;
  fallbackHeroId?: string | null;
  presenceStatus: UserPresenceStatus;
  weeklyDonated: number;
  weeklyReceived: number;
  donationsThisWeek: number;
  tournamentChampionships: number;
  joinedAt: string;
}

export interface ClanViewerMembershipDTO {
  isMember: boolean;
  myRole: ClanRole | null;
  canJoin: boolean;
}

export interface ClanProfileDTO {
  id: string;
  name: string;
  tag: string;
  badgeId: string;
  description: string;
  joinType: ClanJoinType;
  isOpen: boolean;
  minTrophies: number;
  totalTrophies: number;
  globalRank: number;
  memberCount: number;
  maxMembers: number;
  weeklyTotalDonations: number;
  topDonor: ClanTopDonorDTO | null;
  champions: ClanChampionDTO[];
  members: ClanProfileMemberDTO[];
  viewerMembership: ClanViewerMembershipDTO;
  nextCardRequestAt: string | null;
  createdAt: string;
}

export interface ClanMessageDTO {
  id: string;
  clanId: string;
  userId: string | null;
  username: string | null;
  userRole: ClanRole | null;
  senderRole?: ClanRole | null;
  userFrameId: string | null;
  avatarFrameId?: string | null;
  avatarHeroId?: string | null;
  fallbackHeroId?: string | null;
  userCollectorAvatarId?: string | null;
  collectorAvatarId?: string | null;
  type: ClanMessageType;
  content: string;
  cardId: string | null;
  cardRarity: RarityId | null;
  requestedAmount: number | null;
  donatedAmount: number;
  donorIds: string[];
  challengeStatus?: ClanChallengeStatus | null;
  challengeOpponentName?: string | null;
  challengeWinnerName?: string | null;
  challengeMatchId?: string | null;
  createdAt: string;
}

export interface ClanDonationStateDTO {
  donationsToday: number;
  dailyLimit: number;
  remainingToday: number;
  resetDate: string;
  lastCardRequestAt: string | null;
  nextCardRequestAt: string | null;
  requestCooldownRemainingSec: number;
  canRequestCard: boolean;
}

export interface ClanDetailDTO extends ClanSummaryDTO {
  myRole: ClanRole;
  globalRank?: number;
  weeklyTotalDonations?: number;
  topDonor?: ClanTopDonorDTO | null;
  champions?: ClanChampionDTO[];
  pinnedMessage: string | null;
  pinnedByUsername: string | null;
  lastRecruitAt: string | null;
  members: ClanMemberDTO[];
  messages: ClanMessageDTO[];
}

export interface ClanPinnedUpdatedPayload {
  clanId: string;
  pinnedMessage: string | null;
  pinnedByUsername: string | null;
}

export interface ClanChallengeUpdatedPayload {
  clanId: string;
  message: ClanMessageDTO;
}

export interface MyClanResponseDTO {
  clan: ClanDetailDTO | null;
  donationState: ClanDonationStateDTO;
  nextCardRequestAt: string | null;
}

export interface UpdateClanSettingsInput {
  description?: string;
  badgeId?: string;
  minTrophies?: number;
  isOpen?: boolean;
}

export interface ClanDonationRewardDTO {
  gold: number;
  passXp: number;
  cardId: string;
  rarity: RarityId;
}

export interface ClanDonationUpdatedPayload {
  clanId: string;
  message: ClanMessageDTO;
  donorUserId: string;
  donorDonationsThisWeek: number;
}
