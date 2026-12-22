import type { LeagueDef } from '../constants/leagues.js';
import type { RarityId } from './combat.js';
import type { ClanRole } from './clan.js';
import type { UserPresenceStatus } from './friend.js';

export const PLAYER_TAG_LENGTH = 5;
export const PLAYER_TAG_ESCALATED_LENGTH = 6;
export const PLAYER_TAG_ESCALATION_ATTEMPTS = 8;
export const PLAYER_TAG_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const PLAYER_TAG_LOOKUP_REGEX = /^[0-9A-Z]{4,8}$/;
export const PROFILE_BIO_MAX_LEN = 80;

export type ProfileFriendshipStatus =
  | 'none'
  | 'friends'
  | 'outgoing_pending'
  | 'incoming_pending';

export type ClanInviteStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';

export interface ProfileDeckHeroDTO {
  heroId: string;
  level: number;
  rarity: RarityId;
}

export interface PublicPlayerProfileDTO {
  userId: string;
  username: string;
  playerTag: string;
  bio: string | null;
  trophies: number;
  peakTrophies: number;
  league: LeagueDef;
  avatarFrameId: string;
  avatarHeroId: string | null;
  collectorAvatarId?: string | null;
  showcaseHeroId: string | null;
  showcaseAuraId?: string;
  profileSkinId?: string;
  equippedBadges?: string[];
  bannerId: string;
  titleId: string;
  chatStyleId: string;
  finisherVfxId: string;
  arenaThemeId: string;
  presenceStatus: UserPresenceStatus;
  createdAt: string;
  // آمار حرفه‌ای
  wins: number;
  losses: number;
  winRate: number;
  bestWinStreak: number;
  highestPveStage: number;
  tournamentBestWins: number;
  tournamentChampionships: number;
  totalClanDonations: number;
  // اطلاعات کلن
  clanId: string | null;
  clanName: string | null;
  clanTag: string | null;
  clanBadgeId: string | null;
  clanRole: ClanRole | null;
  // تیم فعال (تا ۵ قهرمان)
  deckHeroes: ProfileDeckHeroDTO[];
  // وضعیت رابطه با بازدیدکننده
  isSelf: boolean;
  friendshipStatus: ProfileFriendshipStatus;
  friendshipRequestId?: string;
  canInviteToClan: boolean;
  hasPendingClanInvite?: boolean;
}

export interface UpdateProfilePayload {
  bio?: string | null;
  avatarHeroId?: string | null;
  collectorAvatarId?: string | null;
  showcaseHeroId?: string | null;
  showcaseAuraId?: string;
  profileSkinId?: string;
  equippedBadges?: string[];
  avatarFrameId?: string;
  bannerId?: string;
  titleId?: string;
  chatStyleId?: string;
  finisherVfxId?: string;
  arenaThemeId?: string;
}

export interface ClanInviteDTO {
  id: string;
  clanId: string;
  clanName: string;
  clanTag: string;
  clanBadgeId: string;
  clanMemberCount: number;
  clanMaxMembers: number;
  clanTotalTrophies: number;
  clanMinTrophies: number;
  inviterId: string;
  inviterUsername: string;
  inviterRole: ClanRole;
  status: ClanInviteStatus;
  createdAt: string;
}
