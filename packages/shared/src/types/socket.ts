import type { BattleState, CombatActionInput, CombatEvent, PlayerSide } from './combat.js';
import type { MatchMode, MatchRewardDTO } from './economy.js';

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
  playerName?: string;
  playerTrophies?: number;
  playerFrameId?: string;
  opponentName?: string;
  opponentTrophies?: number;
  opponentFrameId?: string;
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
}

export interface ServerToClientEvents {
  'match:queue_status': (payload: MatchQueueStatusPayload) => void;
  'match:state': (payload: MatchStatePayload) => void;
  'match:events': (payload: MatchEventsPayload) => void;
  'match:reward': (payload: MatchRewardDTO) => void;
  'match:emote': (payload: MatchEmoteBroadcastPayload) => void;
  'match:error': (payload: MatchErrorPayload) => void;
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
}
