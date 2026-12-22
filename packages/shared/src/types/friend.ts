import type { LeagueDef } from '../constants/leagues.js';

export type FriendshipStatus = 'PENDING' | 'ACCEPTED';
export type FriendRelation = 'none' | 'friend' | 'incoming_pending' | 'outgoing_pending';
export type UserPresenceStatus = 'online' | 'in_match' | 'offline';

export const FRIENDLY_DUEL_TOURNAMENT_LEVEL = 5;
export const FRIENDLY_CHALLENGE_TIMEOUT_MS = 30_000;
export const FRIEND_SEARCH_MAX_RESULTS = 10;

export interface FriendDTO {
  userId: string;
  username: string;
  playerTag?: string;
  trophies: number;
  league: LeagueDef;
  avatarFrameId: string;
  collectorAvatarId?: string | null;
  avatarHeroId?: string | null;
  fallbackHeroId?: string | null;
  clanTag: string | null;
  isOnline: boolean;
  presenceStatus: UserPresenceStatus;
}

export interface FriendRequestDTO {
  id: string;
  userId: string;
  username: string;
  trophies: number;
  league: LeagueDef;
  avatarFrameId: string;
  collectorAvatarId?: string | null;
  avatarHeroId?: string | null;
  fallbackHeroId?: string | null;
  clanTag: string | null;
  status: FriendshipStatus;
  direction: 'incoming' | 'outgoing';
  createdAt: string;
}

export interface FriendSearchResultDTO extends FriendDTO {
  relation: FriendRelation;
  friendshipId?: string;
}

export interface FriendsListResponseDTO {
  friends: FriendDTO[];
  incoming: FriendRequestDTO[];
  outgoing: FriendRequestDTO[];
  incomingCount: number;
}

export interface FriendChallengeSendPayload {
  targetUserId: string;
}

export interface FriendChallengeActionPayload {
  challengeId: string;
}

export interface FriendChallengeReceivedPayload {
  challengeId: string;
  challenger: FriendDTO;
  expiresAt: number;
  timeoutMs: number;
  remainingMs?: number;
}

export interface FriendChallengeSentPayload {
  challengeId: string;
  target: FriendDTO;
  expiresAt: number;
  timeoutMs: number;
  remainingMs?: number;
}

export interface FriendChallengeResolvedPayload {
  challengeId: string;
  status: 'accepted' | 'declined' | 'cancelled' | 'expired';
  byUserId?: string;
  messageFa?: string;
}

export interface FriendErrorPayload {
  code: string;
  messageFa?: string;
}
