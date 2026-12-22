import type { BattleState, CombatActionInput, CombatEvent, PlayerSide } from './combat.js';
import type { MatchMode, MatchRewardDTO } from './economy.js';
import type {
  ClanChallengeUpdatedPayload,
  ClanDonationRewardDTO,
  ClanDonationStateDTO,
  ClanDonationUpdatedPayload,
  ClanMessageDTO,
  ClanPinnedUpdatedPayload,
} from './clan.js';
import type {
  AdminChatMonitorEventPayload,
  AdminDmMessageNewPayload,
  ClanMessageDeletedPayload,
  DirectMessageDTO,
  DmMarkReadPayload,
  DmMessageDeletedPayload,
  DmReadReceiptPayload,
  DmReportPayload,
  DmSendPayload,
  DmTypingPayload,
  GlobalChatErrorPayload,
  GlobalChatJoinedPayload,
  GlobalChatMessageDTO,
  GlobalChatMessageDeletedPayload,
  GlobalChatReportPayload,
  GlobalChatRoomUpdatedPayload,
  GlobalChatSendPayload,
  GlobalChatSwitchRoomPayload,
} from './chat.js';
import type {
  FriendChallengeActionPayload,
  FriendChallengeReceivedPayload,
  FriendChallengeResolvedPayload,
  FriendChallengeSendPayload,
  FriendChallengeSentPayload,
  FriendErrorPayload,
  UserPresenceStatus,
} from './friend.js';
import type {
  SystemAnnouncementSocketPayload,
  SystemGiftAvailablePayload,
  SystemKickedSocketPayload,
  SystemMaintenanceCountdownPayload,
  SystemWarningSocketPayload,
} from './admin.js';
import type {
  TournamentErrorPayload,
  TournamentQueueStatusPayload,
} from './tournament.js';

export interface TeamMemberSelection {
  characterId: string;
  level: number;
}

export type EmoteId =
  | 'gg'
  | 'arise'
  | 'smile'
  | 'shock'
  | 'taunt'
  | 'respect'
  | 'one_shot'
  | 'no_mercy'
  | 'ez_win'
  | 'monarch_bow';

export interface SocketAck<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface MatchFindPayload {
  team?: TeamMemberSelection[];
}

export interface MatchStartBotPayload {
  team?: TeamMemberSelection[];
  botTeam?: TeamMemberSelection[];
}

export interface MatchStartPvePayload {
  stage: number;
  team?: TeamMemberSelection[];
}

export interface MatchActionPayload {
  matchId: string;
  action: Omit<CombatActionInput, 'side'>;
}

export interface MatchEndTurnPayload {
  matchId: string;
}

export interface MatchLeavePayload {
  matchId?: string;
}

export interface MatchEmotePayload {
  matchId: string;
  emoteId: EmoteId;
}

export interface MatchStatePayload {
  matchId: string;
  yourSide: PlayerSide;
  state: BattleState;
  turnDeadline: number;
  isBotMatch?: boolean;
  matchMode?: MatchMode;
  pveStage?: number;
  reconnected?: boolean;
  arenaThemeId: string;
  playerName?: string;
  playerTrophies?: number;
  playerAvatarHeroId?: string | null;
  playerFrameId?: string;
  playerCollectorAvatarId?: string | null;
  playerBannerId?: string;
  playerTitleId?: string;
  playerFinisherVfxId?: string;
  playerArenaThemeId?: string;
  opponentName?: string;
  opponentTrophies?: number;
  opponentAvatarHeroId?: string | null;
  opponentFrameId?: string;
  opponentCollectorAvatarId?: string | null;
  opponentBannerId?: string;
  opponentTitleId?: string;
  opponentFinisherVfxId?: string;
  opponentArenaThemeId?: string;
}

export interface MatchEventsPayload {
  matchId: string;
  events: CombatEvent[];
  state: BattleState;
  turnDeadline: number;
}

export interface MatchQueueStatusPayload {
  status: 'searching' | 'cancelled' | 'matched';
  waitSeconds?: number;
  messageFa?: string;
}

export interface MatchEmoteBroadcastPayload {
  matchId: string;
  side: PlayerSide;
  emoteId: EmoteId;
  timestamp: number;
}

export interface MatchErrorPayload {
  code: string;
  messageFa?: string;
  lockoutUntil?: number;
  retryAfterSec?: number;
}

export interface ClanSendMessagePayload {
  content: string;
}

export interface ClanRequestCardPayload {
  cardId: string;
}

export interface ClanDonateCardPayload {
  messageId: string;
}

export interface ClanPinMessagePayload {
  content: string | null;
}

export interface ClanChallengeActionPayload {
  messageId: string;
}

export interface ClanErrorPayload {
  code: string;
  messageFa?: string;
}

export interface ClanDonateCardAckData {
  message: ClanMessageDTO;
  reward: ClanDonationRewardDTO;
  donationState: ClanDonationStateDTO;
  newGold: number;
  newCardCount: number;
}

export interface ClanMemberUpdatedPayload {
  clanId: string;
  reason: 'join' | 'leave' | 'kick' | 'role' | 'create';
  userId?: string;
}

export interface ClientToServerEvents {
  'match:find': (
    payload: MatchFindPayload,
    ack?: (res: SocketAck<{ queued: boolean }>) => void,
  ) => void;
  'match:cancel_find': (ack?: (res: SocketAck) => void) => void;
  'match:start_bot': (
    payload: MatchStartBotPayload,
    ack?: (res: SocketAck<{ matchId: string }>) => void,
  ) => void;
  'match:start_pve': (
    payload: MatchStartPvePayload,
    ack?: (res: SocketAck<{ matchId: string; stage: number }>) => void,
  ) => void;
  'match:action': (
    payload: MatchActionPayload,
    ack?: (res: SocketAck) => void,
  ) => void;
  'match:end_turn': (
    payload: MatchEndTurnPayload,
    ack?: (res: SocketAck) => void,
  ) => void;
  'match:leave': (
    payload?: MatchLeavePayload,
    ack?: (res: SocketAck) => void,
  ) => void;
  'match:emote': (payload: MatchEmotePayload) => void;
  'clan:send_message': (
    payload: ClanSendMessagePayload,
    ack?: (res: SocketAck<{ message: ClanMessageDTO }>) => void,
  ) => void;
  'clan:request_card': (
    payload: ClanRequestCardPayload,
    ack?: (
      res: SocketAck<{
        message: ClanMessageDTO;
        donationState: ClanDonationStateDTO;
        nextCardRequestAt?: string | null;
      }>,
    ) => void,
  ) => void;
  'clan:donate_card': (
    payload: ClanDonateCardPayload,
    ack?: (res: SocketAck<ClanDonateCardAckData>) => void,
  ) => void;
  'clan:pin_message': (
    payload: ClanPinMessagePayload,
    ack?: (res: SocketAck<{ pinnedMessage: string | null; pinnedByUsername: string | null }>) => void,
  ) => void;
  'clan:challenge_post': (
    ack?: (res: SocketAck<{ message: ClanMessageDTO }>) => void,
  ) => void;
  'clan:challenge_accept': (
    payload: ClanChallengeActionPayload,
    ack?: (res: SocketAck<{ matchId: string }>) => void,
  ) => void;
  'clan:challenge_cancel': (
    payload: ClanChallengeActionPayload,
    ack?: (res: SocketAck<{ message: ClanMessageDTO }>) => void,
  ) => void;
  'global_chat:join': (
    ack?: (res: SocketAck<GlobalChatJoinedPayload>) => void,
  ) => void;
  'global_chat:switch_room': (
    payload: GlobalChatSwitchRoomPayload,
    ack?: (res: SocketAck<GlobalChatJoinedPayload>) => void,
  ) => void;
  'global_chat:send': (
    payload: GlobalChatSendPayload,
    ack?: (res: SocketAck<{ message: GlobalChatMessageDTO }>) => void,
  ) => void;
  'global_chat:recruit_clan': (
    ack?: (res: SocketAck<{ message: GlobalChatMessageDTO; lastRecruitAt: string }>) => void,
  ) => void;
  'global_chat:report': (
    payload: GlobalChatReportPayload,
    ack?: (res: SocketAck<{ reported: boolean }>) => void,
  ) => void;
  'dm:send': (
    payload: DmSendPayload,
    ack?: (res: SocketAck<{ message: DirectMessageDTO }>) => void,
  ) => void;
  'dm:mark_read': (
    payload: DmMarkReadPayload,
    ack?: (res: SocketAck<DmReadReceiptPayload>) => void,
  ) => void;
  'dm:typing': (payload: DmTypingPayload) => void;
  'dm:report': (
    payload: DmReportPayload,
    ack?: (res: SocketAck<{ reported: boolean }>) => void,
  ) => void;
  'admin:chat_monitor_subscribe': (
    payload?: { clanId?: string | null },
    ack?: (res: SocketAck<{ subscribed: boolean; clanId?: string | null }>) => void,
  ) => void;
  'admin:chat_monitor_unsubscribe': (
    ack?: (res: SocketAck<{ subscribed: boolean }>) => void,
  ) => void;
  'friend:challenge_send': (
    payload: FriendChallengeSendPayload,
    ack?: (res: SocketAck<{ challengeId: string; expiresAt: number }>) => void,
  ) => void;
  'friend:challenge_accept': (
    payload: FriendChallengeActionPayload,
    ack?: (res: SocketAck<{ matchId: string }>) => void,
  ) => void;
  'friend:challenge_decline': (
    payload: FriendChallengeActionPayload,
    ack?: (res: SocketAck) => void,
  ) => void;
  'friend:challenge_cancel': (
    payload: FriendChallengeActionPayload,
    ack?: (res: SocketAck) => void,
  ) => void;
  'tournament:join_queue': (ack?: (res: SocketAck<{ queued: boolean }>) => void) => void;
  'tournament:leave_queue': (ack?: (res: SocketAck) => void) => void;
}

export type FriendsSyncReason =
  | 'request_received'
  | 'request_accepted'
  | 'request_declined'
  | 'request_cancelled'
  | 'friend_removed';

export interface FriendsSyncPayload {
  reason: FriendsSyncReason;
  actorUsername?: string;
}

export interface FriendPresencePayload {
  userId: string;
  status: UserPresenceStatus;
}

export interface ProfileSyncPayload {
  reason: string;
}

export type ClanSyncReason =
  | 'joined'
  | 'left'
  | 'kicked'
  | 'role_changed'
  | 'donation_received'
  | 'invite_received';

export interface ClanSyncPayload {
  reason: ClanSyncReason;
}

export interface QuestsSyncPayload {
  reason: string;
}

export interface ServerToClientEvents {
  'match:queue_status': (payload: MatchQueueStatusPayload) => void;
  'match:state': (payload: MatchStatePayload) => void;
  'match:events': (payload: MatchEventsPayload) => void;
  'match:reward': (payload: MatchRewardDTO) => void;
  'match:emote': (payload: MatchEmoteBroadcastPayload) => void;
  'match:error': (payload: MatchErrorPayload) => void;
  'clan:message_new': (payload: ClanMessageDTO) => void;
  'clan:message_deleted': (payload: ClanMessageDeletedPayload) => void;
  'clan:donation_updated': (payload: ClanDonationUpdatedPayload) => void;
  'clan:pinned_updated': (payload: ClanPinnedUpdatedPayload) => void;
  'clan:challenge_updated': (payload: ClanChallengeUpdatedPayload) => void;
  'clan:member_updated': (payload: ClanMemberUpdatedPayload) => void;
  'clan:sync': (payload: ClanSyncPayload) => void;
  'clan:error': (payload: ClanErrorPayload) => void;
  'global_chat:joined': (payload: GlobalChatJoinedPayload) => void;
  'global_chat:message_new': (payload: GlobalChatMessageDTO) => void;
  'global_chat:message_deleted': (payload: GlobalChatMessageDeletedPayload) => void;
  'global_chat:room_updated': (payload: GlobalChatRoomUpdatedPayload) => void;
  'global_chat:error': (payload: GlobalChatErrorPayload) => void;
  'dm:message_new': (payload: DirectMessageDTO) => void;
  'dm:message_deleted': (payload: DmMessageDeletedPayload) => void;
  'dm:read_receipt': (payload: DmReadReceiptPayload) => void;
  'dm:typing': (payload: { fromUserId: string; pairKey: string }) => void;
  'dm:error': (payload: { code: string; messageFa: string }) => void;
  'admin:chat_monitor_event': (payload: AdminChatMonitorEventPayload) => void;
  'admin:dm_message_new': (payload: AdminDmMessageNewPayload) => void;
  'friend:challenge_received': (payload: FriendChallengeReceivedPayload) => void;
  'friend:challenge_sent': (payload: FriendChallengeSentPayload) => void;
  'friend:challenge_resolved': (payload: FriendChallengeResolvedPayload) => void;
  'friend:presence': (payload: FriendPresencePayload) => void;
  'friend:error': (payload: FriendErrorPayload) => void;
  'friends:sync': (payload: FriendsSyncPayload) => void;
  'profile:sync': (payload: ProfileSyncPayload) => void;
  'quests:sync': (payload: QuestsSyncPayload) => void;
  'tournament:queue_status': (payload: TournamentQueueStatusPayload) => void;
  'tournament:error': (payload: TournamentErrorPayload) => void;
  'system:announcement': (payload: SystemAnnouncementSocketPayload) => void;
  'system:kicked': (payload: SystemKickedSocketPayload) => void;
  'system:warning': (payload: SystemWarningSocketPayload) => void;
  'system:maintenance_countdown': (payload: SystemMaintenanceCountdownPayload) => void;
  'system:gift_available': (payload: SystemGiftAvailablePayload) => void;
}

export interface InterServerEvents {
  ping: () => void;
}

export interface SocketData {
  userId: string;
  dbUserId?: string;
  externalId?: string;
  username?: string;
  trophies?: number;
  matchId?: string;
  side?: PlayerSide;
  clanId?: string;
  globalChatRoomId?: string;
}
