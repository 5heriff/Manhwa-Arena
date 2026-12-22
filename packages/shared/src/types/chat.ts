import type { LeagueDef } from '../constants/leagues.js';
import type { ClanMessageDTO } from './clan.js';

export type GlobalChatMessageType = 'TEXT' | 'STICKER' | 'CLAN_RECRUIT' | 'STAFF';

export interface GlobalChatSenderDTO {
  userId: string;
  username: string;
  playerTag: string;
  trophies: number;
  league: LeagueDef;
  avatarFrameId: string;
  avatarHeroId?: string | null;
  collectorAvatarId?: string | null;
  fallbackHeroId?: string | null;
  titleId: string;
  chatStyleId: string;
  clanTag: string | null;
  clanBadgeId: string | null;
}

export interface GlobalChatRecruitClanDTO {
  clanId: string;
  name: string;
  tag: string;
  badgeId: string;
  memberCount: number;
  maxMembers: number;
  minTrophies: number;
  isOpen: boolean;
}

export interface GlobalChatMessageDTO {
  id: string;
  roomId: string;
  type: GlobalChatMessageType;
  sender: GlobalChatSenderDTO;
  content: string;
  stickerId?: string;
  recruitClan?: GlobalChatRecruitClanDTO;
  isStaff?: boolean;
  shadowMuted?: boolean;
  createdAt: string;
}

export interface GlobalChatRoomInfoDTO {
  roomId: string;
  labelFa: string;
  onlineCount: number;
  capacity: number;
  frozen?: boolean;
  slowModeSec?: number;
}

export interface GlobalChatJoinedPayload {
  roomId: string;
  rooms: GlobalChatRoomInfoDTO[];
  messages: GlobalChatMessageDTO[];
}

export interface GlobalChatSwitchRoomPayload {
  roomId: string;
}

export interface GlobalChatSendPayload {
  content?: string;
  stickerId?: string;
}

export interface GlobalChatReportPayload {
  messageId: string;
  reportedUserId: string;
  reason?: string;
}

export interface GlobalChatErrorPayload {
  code: string;
  messageFa: string;
  mutedUntil?: string;
  remainingSec?: number;
}

export const GLOBAL_CHAT_ROOM_CAPACITY = 60;
export const GLOBAL_CHAT_HISTORY_LIMIT = 60;
export const GLOBAL_CHAT_ADMIN_HISTORY_LIMIT = 200;
export const GLOBAL_CHAT_MESSAGE_MAX_LEN = 180;
export const GLOBAL_CHAT_RATE_LIMIT_MS = 3_000;
export const GLOBAL_CHAT_SPAM_STRIKE_LIMIT = 3;
export const GLOBAL_CHAT_SPAM_WINDOW_MS = 60_000;
export const GLOBAL_CHAT_AUTO_MUTE_MS = 5 * 60_000;
export const GLOBAL_CHAT_RECRUIT_COOLDOWN_MS = 15 * 60_000;
export const CLAN_PINNED_MESSAGE_MAX_LEN = 200;
export const CLAN_CHAT_STORAGE_LIMIT = 200;

export const DM_MESSAGE_MAX_LEN = 300;
export const DM_STORAGE_LIMIT = 200;
export const DM_HISTORY_LIMIT = 80;

export type DirectMessageType = 'TEXT' | 'STICKER';

export interface DirectMessageDTO {
  id: string;
  pairKey: string;
  senderId: string;
  receiverId: string;
  type: DirectMessageType;
  content: string;
  stickerId?: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface DmFriendSummaryDTO {
  userId: string;
  username: string;
  playerTag?: string;
  trophies: number;
  league: LeagueDef;
  avatarFrameId: string;
  avatarHeroId?: string | null;
  collectorAvatarId?: string | null;
  fallbackHeroId?: string | null;
  clanTag: string | null;
  presenceStatus: 'offline' | 'online' | 'in_match';
}

export interface DmConversationDTO {
  pairKey: string;
  friend: DmFriendSummaryDTO;
  lastMessage: DirectMessageDTO | null;
  unreadCount: number;
}

export interface DmSendPayload {
  receiverId: string;
  content?: string;
  stickerId?: string;
}

export interface DmMarkReadPayload {
  friendUserId: string;
}

export interface DmReadReceiptPayload {
  friendUserId: string;
  pairKey: string;
  readAt: string;
  updatedCount: number;
}

export interface DmTypingPayload {
  friendUserId: string;
}

export interface DmReportPayload {
  messageId: string;
  reportedUserId: string;
  reason?: string;
}

export interface GlobalChatMessageDeletedPayload {
  roomId: string;
  messageId: string;
}

export interface GlobalChatRoomUpdatedPayload {
  room: GlobalChatRoomInfoDTO;
}

export interface ClanMessageDeletedPayload {
  clanId: string;
  messageId: string;
}

export type ChatReportChannel = 'GLOBAL' | 'CLAN' | 'DM';
export type ChatReportStatus = 'PENDING' | 'RESOLVED' | 'DISMISSED';

export interface ChatReportContextMessageDTO {
  id: string;
  senderId: string | null;
  senderName: string;
  content: string;
  createdAt: string;
  isReported?: boolean;
}

export interface ChatReportDTO {
  id: string;
  channel: ChatReportChannel;
  roomId: string | null;
  messageId: string;
  messageContent: string;
  contextMessages: ChatReportContextMessageDTO[];
  reporterUserId: string;
  reporterUsername?: string;
  reportedUserId: string;
  reportedUsername?: string;
  reason: string;
  status: ChatReportStatus;
  resolvedByAdminId: string | null;
  resolutionAction: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export type AutoModChannel = 'GLOBAL' | 'CLAN';

export interface AutoModLogDTO {
  id: string;
  userId: string;
  username: string;
  channel: AutoModChannel;
  roomId: string;
  rawContent: string;
  reason: string;
  createdAt: string;
}

export interface AdminFilterWordsDTO {
  customBlockedWords: string[];
  customAllowedWords: string[];
}

export interface AdminGlobalChatStateDTO {
  roomId: string;
  rooms: GlobalChatRoomInfoDTO[];
  messages: GlobalChatMessageDTO[];
}

export interface AdminClanSummaryDTO {
  id: string;
  name: string;
  tag: string;
  badgeId: string;
  memberCount: number;
  maxMembers: number;
  totalTrophies: number;
}

export type AdminReportResolutionAction =
  | 'dismiss'
  | 'delete_message'
  | 'mute'
  | 'shadow_mute'
  | 'ban';

export interface AdminResolveReportPayload {
  action: AdminReportResolutionAction;
  durationMinutes?: number | null;
  reason?: string;
}

export interface DmMessageDeletedPayload {
  messageId: string;
  pairKey: string;
}

export interface AdminDmMessageNewPayload {
  pairKey: string;
  message: DirectMessageDTO;
  senderUsername?: string;
}

export type AdminChatMonitorEventPayload =
  | { kind: 'global_message'; message: GlobalChatMessageDTO }
  | { kind: 'global_deleted'; roomId: string; messageId: string }
  | { kind: 'global_room_updated'; room: GlobalChatRoomInfoDTO }
  | { kind: 'clan_message'; clanId: string; message: ClanMessageDTO }
  | { kind: 'clan_deleted'; clanId: string; messageId: string }
  | { kind: 'report_new'; report: ChatReportDTO }
  | { kind: 'automod_log'; log: AutoModLogDTO };
