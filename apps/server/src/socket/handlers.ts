import { randomUUID } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import {
  FRIENDLY_CHALLENGE_TIMEOUT_MS,
  PVE_STAGE_BY_NUMBER,
  SEASON_PASS_CATALOG,
  type ClientToServerEvents,
  type EmoteId,
  type FriendDTO,
  type InterServerEvents,
  type ServerToClientEvents,
  type SocketData,
  type TeamMemberSelection,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import type { IAuthProvider } from '../adapters/auth/IAuthProvider.js';
import { isUserAdmin, type AdminService } from '../services/AdminService.js';
import type { BattlePassService } from '../services/BattlePassService.js';
import type { ClanService } from '../services/ClanService.js';
import { DmError, buildDmPairKey, type DirectMessageService } from '../services/DirectMessageService.js';
import type { EconomyService } from '../services/EconomyService.js';
import type { FriendService } from '../services/FriendService.js';
import { ChatError, GlobalChatService } from '../services/GlobalChatService.js';
import { LeaverPenaltyService } from '../services/LeaverPenaltyService.js';
import type { QuestService } from '../services/QuestService.js';
import {
  RealtimeSyncService,
  getUserRoomName,
} from '../services/RealtimeSyncService.js';
import type { TournamentService } from '../services/TournamentService.js';
import {
  MatchManager,
  resolveSharedArenaTheme,
  sanitizeBattleStateForClient,
  type MatchRecord,
} from '../services/MatchManager.js';
import { MatchmakingService, TournamentMatchmakingService } from '../services/Matchmaking.js';
import type { RedisService } from '../services/redis.js';
import { SocketRateLimiter } from './SocketRateLimiter.js';

export type ArenaServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

export type ArenaSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

const ERROR_MESSAGES_FA: Record<string, string> = {
  MATCH_NOT_FOUND: 'اتاق مبارزه یافت نشد.',
  MATCH_ALREADY_ENDED: 'این مبارزه به پایان رسیده است.',
  NOT_YOUR_TURN: 'الان نوبت شما نیست.',
  INVALID_CASTER: 'کاراکتر انتخاب‌شده معتبر نیست.',
  CASTER_IS_CROWD_CONTROLLED: 'این کاراکتر گیج یا منجمد شده است.',
  SKILL_ON_COOLDOWN: 'این مهارت هنوز آماده نشده است.',
  NOT_ENOUGH_ENERGY: 'انرژی تیم کافی نیست.',
  NOT_ENOUGH_AURA: 'نوار بیداری (Aura) پر نشده است.',
  INVALID_TARGET: 'هدف انتخاب‌شده معتبر نیست.',
  MUST_TARGET_TAUNTER: 'باید دشمن دارای وضعیت تمسخر (Taunt) را هدف بگیرید.',
  UNAUTHORIZED: 'لطفاً ابتدا وارد حساب خود شوید.',
  PVE_STAGE_NOT_FOUND: 'مرحله انتخاب‌شده در برج چالش یافت نشد.',
  PVE_STAGE_LOCKED: 'ابتدا باید مراحل قبلی برج چالش را تکمیل کنید.',
  NOT_IN_CLAN: 'شما عضو هیچ کلنی نیستید.',
  CLAN_MESSAGE_INVALID: 'متن پیام باید بین ۱ تا ۲۴۰ کاراکتر باشد.',
  CLAN_MESSAGE_PROFANITY: 'پیام شما شامل کلمات نامناسب است.',
  CLAN_DESCRIPTION_PROFANITY: 'توضیحات کلن شامل کلمات نامناسب است.',
  CLAN_PINNED_MESSAGE_PROFANITY: 'پیام سنجاق‌شده شامل کلمات نامناسب است.',
  DM_EMPTY: 'متن پیام نمی‌تواند خالی باشد.',
  DM_TOO_LONG: 'طول پیام خصوصی بیش از حد مجاز است.',
  CHARACTER_NOT_FOUND: 'قهرمان انتخاب‌شده یافت نشد.',
  CARD_RARITY_NOT_REQUESTABLE: 'فقط کارت‌های معمولی و نادر قابل درخواست هستند.',
  CARD_REQUEST_COOLDOWN_ACTIVE: 'هر ۷ ساعت فقط یک‌بار می‌توانید درخواست کارت بدهید.',
  DONATION_REQUEST_NOT_FOUND: 'درخواست کارت یافت نشد.',
  DONATION_REQUEST_WRONG_CLAN: 'این درخواست متعلق به کلن شما نیست.',
  CANNOT_DONATE_TO_SELF: 'نمی‌توانید به درخواست خودتان کارت اهدا کنید.',
  DONATION_DAILY_LIMIT_REACHED: 'سقف روزانه اهدای کارت (۱۲ عدد) تکمیل شده است.',
  REQUEST_ALREADY_FULFILLED: 'این درخواست کارت تکمیل شده است.',
  REQUEST_DONOR_LIMIT_REACHED: 'حداکثر ۲ کارت می‌توانید به یک درخواست اهدا کنید.',
  INSUFFICIENT_CARDS_TO_DONATE: 'برای اهدا باید حداقل ۱ کپی از این کارت داشته باشید.',
  FRIEND_NOT_FRIENDS: 'برای مبارزه دوستانه ابتدا باید با این بازیکن دوست باشید.',
  FRIEND_OFFLINE: 'دوست شما در حال حاضر آفلاین است.',
  FRIEND_BUSY_IN_MATCH: 'شما یا دوستتان در حال حاضر داخل یک مبارزه فعال هستید.',
  FRIEND_CANNOT_CHALLENGE_SELF: 'امکان ارسال چالش به خودتان وجود ندارد.',
  FRIEND_CHALLENGE_NOT_FOUND: 'این چالش منقضی شده یا یافت نشد.',
  FRIEND_CHALLENGE_ALREADY_PENDING: 'یک چالش فعال بین شما و این دوست وجود دارد.',
  FRIEND_PERMISSION_DENIED: 'شما دسترسی لازم برای این عملیات را ندارید.',
  TOURNAMENT_NOT_ENTERED: 'برای ورود به صف ابتدا باید در تورنمنت ثبت‌نام کنید.',
  TOURNAMENT_BUSY_IN_MATCH: 'شما هم‌اکنون داخل یک مبارزه فعال هستید.',
  CLAN_PERMISSION_DENIED: 'فقط رهبر یا معاون کلن مجاز به انجام این کار است.',
  CLAN_PINNED_MESSAGE_TOO_LONG: 'متن پیام سنجاق‌شده حداکثر ۲۰۰ کاراکتر است.',
  CLAN_CHALLENGE_ALREADY_OPEN: 'شما هم‌اکنون یک چالش دوستانه باز در کلن دارید.',
  CLAN_CHALLENGE_NOT_FOUND: 'چالش دوستانه یافت نشد.',
  CLAN_CHALLENGE_NOT_OPEN: 'این چالش دیگر باز نیست.',
  CLAN_MESSAGE_DUPLICATE: 'ارسال ۲ پیام تکراری پشت‌سرهم مجاز نیست.',
  CHAT_MUTED: 'حساب شما در چت سکوت شده است.',
  CLAN_DONATION_MIN_MATCHES_REQUIRED:
    'برای درخواست یا اهدای کارت در کلن باید حداقل ۳ نبرد انجام داده باشید.',
  ALREADY_IN_MATCH: 'شما هم‌اکنون داخل یک نبرد فعال هستید.',
  RATE_LIMITED: 'تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً چند ثانیه صبر کنید.',
};

function formatLeaverLockoutFa(remainingSec: number): string {
  const safeSec = Math.max(1, Math.ceil(remainingSec));
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  if (mins > 0 && secs > 0) {
    return `به دلیل خروج مکرر از نبرد، صف رده‌بندی تا ${mins} دقیقه و ${secs} ثانیه برای شما قفل است.`;
  }
  if (mins > 0) {
    return `به دلیل خروج مکرر از نبرد، صف رده‌بندی تا ${mins} دقیقه برای شما قفل است.`;
  }
  return `به دلیل خروج مکرر از نبرد، صف رده‌بندی تا ${secs} ثانیه برای شما قفل است.`;
}

const VALID_EMOTE_IDS = new Set<EmoteId>([
  'gg',
  'arise',
  'smile',
  'shock',
  'taunt',
  'respect',
  'one_shot',
  'no_mercy',
  'ez_win',
  'monarch_bow',
]);

export interface SocketHandlerDeps {
  prisma: PrismaClient;
  authProvider: IAuthProvider;
  economyService: EconomyService;
  questService?: QuestService;
  battlePassService?: BattlePassService;
  clanService?: ClanService;
  globalChatService?: GlobalChatService;
  dmService?: DirectMessageService;
  friendService?: FriendService;
  tournamentService?: TournamentService;
  adminService?: AdminService;
  leaverPenaltyService?: LeaverPenaltyService;
  realtimeSync?: RealtimeSyncService;
  redis?: RedisService;
}

export const ADMIN_CHAT_MONITOR_ROOM = 'admin:chat_monitor';

export interface AdminSocketBridge {
  broadcastAnnouncement: (message: string | null, updatedAt: string) => void;
  kickUser: (dbUserId: string, reason: 'BANNED' | 'MAINTENANCE' | 'ADMIN', messageFa: string) => void;
  emitGlobalMessageDeleted: (roomId: string, messageId: string) => void;
  emitGlobalMessageToRoom?: (
    roomId: string,
    message: Parameters<ServerToClientEvents['global_chat:message_new']>[0],
  ) => void;
  emitGlobalRoomUpdated: (room: Parameters<ServerToClientEvents['global_chat:room_updated']>[0]['room']) => void;
  emitClanMessageDeleted: (clanId: string, messageId: string) => void;
  emitAdminChatMonitorEvent: (
    event: Parameters<ServerToClientEvents['admin:chat_monitor_event']>[0],
  ) => void;
  emitDmMessageDeleted?: (pairKey: string, messageId: string, senderId: string, receiverId: string) => void;
  emitUserWarning?: (dbUserId: string, payload: Parameters<ServerToClientEvents['system:warning']>[0]) => void;
  emitMaintenanceCountdown?: (scheduledAt: string | null, messageFa: string) => void;
  emitGiftAvailable?: (gift: Parameters<ServerToClientEvents['system:gift_available']>[0]) => void;
  emitClanPinnedUpdated?: (clanId: string, pinnedMessage: string | null, pinnedByUsername: string | null) => void;
  getSocketCount?: () => number;
  getRateLimitViolations?: (limit?: number) => ReturnType<SocketRateLimiter['getRecentViolations']>;
  getLeaverOffenders?: () => ReturnType<LeaverPenaltyService['getActiveOffendersSnapshot']>;
  getLeaverStatus?: (userId: string) => ReturnType<LeaverPenaltyService['getLockoutStatus']>;
  clearLeaverLockout?: (userId: string) => void;
  forceEndMatch?: (matchId: string, reasonFa?: string) => boolean;
}

export interface FriendSocketBridge {
  getOnlineUserIds: () => ReadonlySet<string>;
}

interface PendingChallenge {
  challengeId: string;
  challengerDbUserId: string;
  challengerSocketId: string;
  targetDbUserId: string;
  targetSocketId: string;
  challenger: FriendDTO;
  expiresAt: number;
  timer: NodeJS.Timeout;
}

export interface ClanSocketBridge {
  syncUserClanRoom: (dbUserId: string, newClanId: string | null) => void;
  emitClanMessage: (clanId: string, message: Parameters<ServerToClientEvents['clan:message_new']>[0]) => void;
  emitClanMemberUpdated: (
    clanId: string,
    payload: Parameters<ServerToClientEvents['clan:member_updated']>[0],
  ) => void;
}

export function getClanRoomName(clanId: string): string {
  return `clan:${clanId}`;
}

export function registerSocketHandlers(
  io: ArenaServer,
  deps: SocketHandlerDeps,
): {
  matchManager: MatchManager;
  matchmaking: MatchmakingService;
  tournamentMatchmaking: TournamentMatchmakingService;
  rateLimiter: SocketRateLimiter;
  leaverPenaltyService: LeaverPenaltyService;
  clanBridge: ClanSocketBridge;
  friendBridge: FriendSocketBridge;
  adminBridge: AdminSocketBridge;
} {
  const rateLimiter = new SocketRateLimiter();
  const leaverPenaltyService = deps.leaverPenaltyService ?? new LeaverPenaltyService();
  const pendingChallenges = new Map<string, PendingChallenge>();
  const globalChatService = deps.globalChatService ?? new GlobalChatService(deps.prisma);
  const hasAdminMonitors = (): boolean => {
    const room = io.sockets?.adapter?.rooms?.get(ADMIN_CHAT_MONITOR_ROOM);
    return Boolean(room && room.size > 0);
  };
  const emitMonitor = (
    event: Parameters<ServerToClientEvents['admin:chat_monitor_event']>[0],
  ): void => {
    if (!hasAdminMonitors()) return;
    io.to(ADMIN_CHAT_MONITOR_ROOM).emit('admin:chat_monitor_event', event);
  };
  globalChatService.setOnAutoModLogged((log) => {
    emitMonitor({ kind: 'automod_log', log });
  });
  deps.clanService?.setOnAutoModBlocked?.((entry) => {
    const log = globalChatService.recordAutoModLog({
      ...entry,
      channel: 'CLAN',
    });
    void log;
  });
  const realtimeSync =
    deps.realtimeSync ?? new RealtimeSyncService({ io, friendService: deps.friendService });
  realtimeSync.setIO(io);
  if (deps.friendService) {
    realtimeSync.setFriendService(deps.friendService);
  }

  const getOnlineUserIds = (): Set<string> => realtimeSync.getOnlineUserIds();

  const findConnectedSocketsByDbUserId = (dbUserId: string): ArenaSocket[] => {
    const result: ArenaSocket[] = [];
    for (const s of io.sockets.sockets.values()) {
      if (s.data.dbUserId === dbUserId && s.connected) {
        result.push(s);
      }
    }
    return result;
  };

  const findSocketByDbUserId = (dbUserId: string): ArenaSocket | undefined =>
    findConnectedSocketsByDbUserId(dbUserId)[0];

  const clearPendingChallenge = (
    challengeId: string,
    status: 'accepted' | 'declined' | 'cancelled' | 'expired',
    byUserId?: string,
    messageFa?: string,
  ): PendingChallenge | undefined => {
    const challenge = pendingChallenges.get(challengeId);
    if (!challenge) return undefined;
    clearTimeout(challenge.timer);
    pendingChallenges.delete(challengeId);

    const payload = { challengeId, status, byUserId, messageFa };
    realtimeSync.emitToUser(challenge.challengerDbUserId, 'friend:challenge_resolved', payload);
    realtimeSync.emitToUser(challenge.targetDbUserId, 'friend:challenge_resolved', payload);
    return challenge;
  };

  const participantCosmeticsCache = new Map<
    string,
    {
      avatarHeroId?: string | null;
      frameId?: string;
      collectorAvatarId?: string | null;
      bannerId?: string;
      titleId?: string;
      finisherVfxId?: string;
      arenaThemeId?: string;
    }
  >();

  const getCachedCosmetics = (userId?: string) =>
    userId ? participantCosmeticsCache.get(userId) : undefined;

  const emitMatchStateToSocket = (
    socket: ArenaSocket,
    match: MatchRecord,
    yourSide: 'p1' | 'p2',
    options?: { reconnected?: boolean },
  ) => {
    if (socket.data.matchId && socket.data.matchId !== match.matchId) {
      socket.leave(socket.data.matchId);
    }

    socket.data.matchId = match.matchId;
    socket.data.side = yourSide;
    socket.join(match.matchId);

    const enemySide = yourSide === 'p1' ? 'p2' : 'p1';
    if (!options?.reconnected) {
      socket.emit('match:queue_status', {
        status: 'matched',
        messageFa: 'حریف پیدا شد! ورود به آرنا...',
      });
    }

    const pCosm = getCachedCosmetics(match.participants[yourSide].dbUserId ?? match.participants[yourSide].userId);
    const eCosm = getCachedCosmetics(match.participants[enemySide].dbUserId ?? match.participants[enemySide].userId);

    socket.emit('match:state', {
      matchId: match.matchId,
      yourSide,
      state: sanitizeBattleStateForClient(match.state),
      turnDeadline: match.turnDeadline,
      matchMode: match.mode,
      pveStage: match.pveStage,
      reconnected: options?.reconnected,
      arenaThemeId: match.arenaThemeId,
      playerName: match.participants[yourSide].username,
      playerTrophies: match.participants[yourSide].trophies,
      playerAvatarHeroId:
        match.participants[yourSide].avatarHeroId ?? pCosm?.avatarHeroId ?? null,
      playerFrameId: match.participants[yourSide].frameId ?? pCosm?.frameId,
      playerCollectorAvatarId:
        match.participants[yourSide].collectorAvatarId ?? pCosm?.collectorAvatarId ?? null,
      playerBannerId: match.participants[yourSide].bannerId ?? pCosm?.bannerId,
      playerTitleId: match.participants[yourSide].titleId ?? pCosm?.titleId,
      playerFinisherVfxId: match.participants[yourSide].finisherVfxId ?? pCosm?.finisherVfxId,
      playerArenaThemeId: match.participants[yourSide].arenaThemeId ?? pCosm?.arenaThemeId,
      opponentName: match.participants[enemySide].username,
      opponentTrophies: match.participants[enemySide].trophies,
      opponentAvatarHeroId:
        match.participants[enemySide].avatarHeroId ?? eCosm?.avatarHeroId ?? null,
      opponentFrameId: match.participants[enemySide].frameId ?? eCosm?.frameId,
      opponentCollectorAvatarId:
        match.participants[enemySide].collectorAvatarId ?? eCosm?.collectorAvatarId ?? null,
      opponentBannerId: match.participants[enemySide].bannerId ?? eCosm?.bannerId,
      opponentTitleId: match.participants[enemySide].titleId ?? eCosm?.titleId,
      opponentFinisherVfxId: match.participants[enemySide].finisherVfxId ?? eCosm?.finisherVfxId,
      opponentArenaThemeId: match.participants[enemySide].arenaThemeId ?? eCosm?.arenaThemeId,
    });
  };

  const enrichMatchParticipantFromDb = async (meta: MatchRecord['participants']['p1']) => {
    if (!meta.dbUserId) return;
    try {
      const row = await deps.prisma.user.findUnique({
        where: { id: meta.dbUserId },
        select: {
          avatarHeroId: true,
          equippedFrameId: true,
          collectorAvatarId: true,
          bannerId: true,
          titleId: true,
          finisherVfxId: true,
          arenaThemeId: true,
        },
      });
      if (!row) return;
      meta.avatarHeroId = row.avatarHeroId ?? null;
      meta.frameId = row.equippedFrameId;
      meta.collectorAvatarId = row.collectorAvatarId ?? null;
      meta.bannerId = row.bannerId;
      meta.titleId = row.titleId;
      meta.finisherVfxId = row.finisherVfxId;
      meta.arenaThemeId = row.arenaThemeId;
      participantCosmeticsCache.set(meta.dbUserId, {
        avatarHeroId: row.avatarHeroId ?? null,
        frameId: row.equippedFrameId,
        collectorAvatarId: row.collectorAvatarId ?? null,
        bannerId: row.bannerId,
        titleId: row.titleId,
        finisherVfxId: row.finisherVfxId,
        arenaThemeId: row.arenaThemeId,
      });
    } catch {
      // Fallback to cached cosmetics if DB read fails transiently
    }
  };

  const emitMatchStart = (socketId: string, match: MatchRecord, yourSide: 'p1' | 'p2') => {
    const socket = io.sockets.sockets.get(socketId);
    if (!socket) return;
    emitMatchStateToSocket(socket, match, yourSide);
    const dbUserId = match.participants[yourSide].dbUserId;
    if (dbUserId) {
      void realtimeSync.setUserInMatch(dbUserId, true);
    }
  };

  const matchManager = new MatchManager({
    onEvents: (matchId, events, state, turnDeadline) => {
      if (!matchManager.getMatch(matchId)) return;
      io.to(matchId).emit('match:events', {
        matchId,
        events,
        state: sanitizeBattleStateForClient(state),
        turnDeadline,
      });
    },
    onMatchCleaned: (match) => {
      rateLimiter.cleanupMatch(match.matchId);
      for (const side of ['p1', 'p2'] as const) {
        const dbUserId = match.participants[side].dbUserId;
        if (dbUserId) {
          void realtimeSync.setUserInMatch(dbUserId, false);
        }
      }
    },
    onMatchEnded: async (match) => {
      rateLimiter.cleanupMatch(match.matchId);
      if (!match.state.winner) return;

      const isFriendlyMode = match.mode === 'friendly';
      const isTournamentMode = match.mode === 'tournament';
      const isRankedMode = match.mode === 'pvp' || match.mode === 'bot';

      // ثبت فوری و سنکرون استرایک لفت پیش از هر await تا بازیکن نتواند ظرف چند میلی‌ثانیه دوباره صف بزند
      let recordedLeaverStrike: ReturnType<LeaverPenaltyService['recordAbandonment']> | undefined;
      if (isRankedMode && match.abandonedSide) {
        const shouldStrike =
          match.endReason === 'disconnect_timeout' ||
          match.endReason === 'afk_timeout' ||
          (match.endReason === 'forfeit' && match.state.turn < 5);
        if (shouldStrike) {
          const abandonedDbUserId = match.participants[match.abandonedSide].dbUserId;
          if (abandonedDbUserId) {
            recordedLeaverStrike = leaverPenaltyService.recordAbandonment(abandonedDbUserId);
          }
        }
      }

      try {
        const rewards = await deps.economyService.recordMatchResult({
          matchId: match.matchId,
          mode: match.mode,
          winnerSide: match.state.winner,
          turns: match.state.turn,
          endedByForfeit: match.endedByForfeit,
          endReason: match.endReason,
          abandonedSide: match.abandonedSide,
          winnerDamageDealt: match.stats[match.state.winner].damageDealt,
          pveStage: match.pveStage,
          p1UserId: match.participants.p1.dbUserId,
          p2UserId: match.participants.p2.dbUserId,
          p1Name: match.participants.p1.username,
          p2Name: match.participants.p2.username,
        });

        if (recordedLeaverStrike && match.abandonedSide) {
          const sideReward =
            match.abandonedSide === 'p1' ? rewards.p1Reward : rewards.p2Reward;
          if (sideReward) {
            sideReward.leaverStrikeCount = recordedLeaverStrike.strikeCount;
            sideReward.leaverLockoutSec = recordedLeaverStrike.lockoutSec;
          }
        }

        if (match.mode === 'tournament' && deps.tournamentService) {
          for (const side of ['p1', 'p2'] as const) {
            const dbUserId = match.participants[side].dbUserId;
            if (!dbUserId) continue;
            const won = match.state.winner === side;
            const tResult = await deps.tournamentService.recordTournamentMatchResult({
              userId: dbUserId,
              won,
              matchId: match.matchId,
            });
            const sideReward = side === 'p1' ? rewards.p1Reward : rewards.p2Reward;
            if (sideReward && tResult) {
              sideReward.tournamentResult = tResult;
            }
          }
        }

        if (rewards.p1Reward && match.playerSockets.p1) {
          io.to(match.playerSockets.p1).emit('match:reward', rewards.p1Reward);
        }
        if (rewards.p2Reward && match.playerSockets.p2) {
          io.to(match.playerSockets.p2).emit('match:reward', rewards.p2Reward);
        }

        if (!isFriendlyMode && !isTournamentMode) {
          let xpMult = 1;
          if (deps.battlePassService && deps.adminService) {
            try {
              const cfg = await deps.adminService.getSystemConfig();
              if (
                typeof cfg.battlePassXpMultiplier === 'number' &&
                Number.isFinite(cfg.battlePassXpMultiplier)
              ) {
                xpMult = Math.max(1, Math.min(5, cfg.battlePassXpMultiplier));
              }
            } catch {
              xpMult = 1;
            }
          }

          for (const side of ['p1', 'p2'] as const) {
            const dbUserId = match.participants[side].dbUserId;
            if (!dbUserId) continue;
            const isAbandonedSide = match.abandonedSide === side;
            if (isAbandonedSide) {
              // بدون پیشرفت کوئست و بدون اکس‌پی بتل‌پس برای بازیکنی که لفت داده/دیسکانکت/AFK شده
              continue;
            }
            const won = match.state.winner === side;
            const sideReward = side === 'p1' ? rewards.p1Reward : rewards.p2Reward;

            if (deps.questService && !sideReward?.earlyForfeitPenalty) {
              await deps.questService.recordMatchStats(dbUserId, {
                won,
                mode: match.mode,
                ultimatesCast: match.stats[side].ultimatesCast,
                damageDealt: match.stats[side].damageDealt,
              });
            }

            if (deps.battlePassService) {
              if (isRankedMode) {
                const baseXp = won ? SEASON_PASS_CATALOG.pvpWinXp : SEASON_PASS_CATALOG.pvpLossXp;
                await deps.battlePassService.addXp(dbUserId, Math.round(baseXp * xpMult));
              } else if (match.mode === 'pve' && won) {
                if (sideReward?.pveFirstClear === false) {
                  await deps.battlePassService.addXp(dbUserId, Math.round(10 * xpMult));
                }
              }
            }
          }
        }

        if (isFriendlyMode && deps.clanService) {
          const winnerName = match.participants[match.state.winner].username;
          const completedChallenge = await deps.clanService.completeFriendlyChallengeByMatchId(
            match.matchId,
            winnerName,
          );
          if (completedChallenge) {
            io.to(getClanRoomName(completedChallenge.clanId)).emit('clan:challenge_updated', {
              clanId: completedChallenge.clanId,
              message: completedChallenge.message,
            });
          }
        }

        for (const side of ['p1', 'p2'] as const) {
          const dbUserId = match.participants[side].dbUserId;
          if (!dbUserId) continue;
          void realtimeSync.setUserInMatch(dbUserId, false);
          realtimeSync.notifyProfileSync(dbUserId, 'match_ended');
          if (!isFriendlyMode && !isTournamentMode) {
            realtimeSync.notifyQuestsSync(dbUserId, 'match_ended');
          }
        }
      } catch (err) {
        console.error('[MatchReward Error]', err);
      }
    },
  });

  const matchmaking = new MatchmakingService(
    {
      onPvpMatched: (p1, p2) => {
        const p1Valid =
          Boolean(io.sockets.sockets.get(p1.socketId)?.connected) &&
          !matchManager.getActiveMatchByUserId(p1.userId);
        const p2Valid =
          Boolean(io.sockets.sockets.get(p2.socketId)?.connected) &&
          !matchManager.getActiveMatchByUserId(p2.userId);
        if (!p1Valid || !p2Valid) {
          if (p1Valid) {
            matchmaking.enqueue({
              socketId: p1.socketId,
              dbUserId: p1.dbUserId,
              userId: p1.userId,
              username: p1.username,
              trophies: p1.trophies,
              team: p1.team,
              totalMatchesPlayed: p1.totalMatchesPlayed,
              recentLossStreak: p1.recentLossStreak,
              recentWinStreak: p1.recentWinStreak,
              clientIp: p1.clientIp,
            });
          }
          if (p2Valid) {
            matchmaking.enqueue({
              socketId: p2.socketId,
              dbUserId: p2.dbUserId,
              userId: p2.userId,
              username: p2.username,
              trophies: p2.trophies,
              team: p2.team,
              totalMatchesPlayed: p2.totalMatchesPlayed,
              recentLossStreak: p2.recentLossStreak,
              recentWinStreak: p2.recentWinStreak,
              clientIp: p2.clientIp,
            });
          }
          return;
        }
        const { match } = matchManager.createPvpMatch(
          {
            socketId: p1.socketId,
            meta: {
              dbUserId: p1.dbUserId,
              userId: p1.userId,
              username: p1.username,
              trophies: p1.trophies,
              ...getCachedCosmetics(p1.dbUserId ?? p1.userId),
            },
            team: p1.team,
          },
          {
            socketId: p2.socketId,
            meta: {
              dbUserId: p2.dbUserId,
              userId: p2.userId,
              username: p2.username,
              trophies: p2.trophies,
              ...getCachedCosmetics(p2.dbUserId ?? p2.userId),
            },
            team: p2.team,
          },
        );
        void Promise.all([
          enrichMatchParticipantFromDb(match.participants.p1),
          enrichMatchParticipantFromDb(match.participants.p2),
        ]).finally(() => {
          match.arenaThemeId = resolveSharedArenaTheme(
            match.participants.p1.arenaThemeId,
            match.participants.p2.arenaThemeId,
          );
          emitMatchStart(p1.socketId, match, 'p1');
          emitMatchStart(p2.socketId, match, 'p2');
        });
      },
      onBotMatched: (player, bot) => {
        if (
          !io.sockets.sockets.get(player.socketId)?.connected ||
          matchManager.getActiveMatchByUserId(player.userId)
        ) {
          return;
        }
        const { match } = matchManager.createBotMatch(
          player.socketId,
          player.userId,
          player.team,
          bot.team,
          {
            mode: 'bot',
            playerMeta: {
              dbUserId: player.dbUserId,
              userId: player.userId,
              username: player.username,
              trophies: player.trophies,
              ...getCachedCosmetics(player.dbUserId ?? player.userId),
            },
            botName: bot.username,
            botTrophies: bot.trophies,
            botDifficulty: bot.difficulty,
            botAvatarHeroId: bot.avatarHeroId,
            botFrameId: bot.frameId,
            botBannerId: bot.bannerId,
          },
        );
        emitMatchStart(player.socketId, match, 'p1');
      },
    },
    { redis: deps.redis },
  );

  const tournamentMatchmaking = new TournamentMatchmakingService({
    onPvpMatched: (p1, p2) => {
      const p1Valid =
        Boolean(io.sockets.sockets.get(p1.socketId)?.connected) &&
        !matchManager.getActiveMatchByUserId(p1.userId);
      const p2Valid =
        Boolean(io.sockets.sockets.get(p2.socketId)?.connected) &&
        !matchManager.getActiveMatchByUserId(p2.userId);
      if (!p1Valid || !p2Valid) {
        if (p1Valid) {
          tournamentMatchmaking.enqueue({
            socketId: p1.socketId,
            dbUserId: p1.dbUserId,
            userId: p1.userId,
            username: p1.username,
            trophies: p1.trophies,
            team: p1.team,
            currentWins: p1.currentWins,
            clientIp: p1.clientIp,
          });
        }
        if (p2Valid) {
          tournamentMatchmaking.enqueue({
            socketId: p2.socketId,
            dbUserId: p2.dbUserId,
            userId: p2.userId,
            username: p2.username,
            trophies: p2.trophies,
            team: p2.team,
            currentWins: p2.currentWins,
            clientIp: p2.clientIp,
          });
        }
        return;
      }
      io.to(p1.socketId).emit('tournament:queue_status', {
        status: 'matched',
        messageFa: 'حریف تورنمنت پیدا شد! ورود به آرنا...',
      });
      io.to(p2.socketId).emit('tournament:queue_status', {
        status: 'matched',
        messageFa: 'حریف تورنمنت پیدا شد! ورود به آرنا...',
      });
      const { match } = matchManager.createTournamentMatch(
        {
          socketId: p1.socketId,
          meta: {
            dbUserId: p1.dbUserId,
            userId: p1.userId,
            username: p1.username,
            trophies: p1.trophies,
            ...getCachedCosmetics(p1.dbUserId ?? p1.userId),
          },
          team: p1.team,
        },
        {
          socketId: p2.socketId,
          meta: {
            dbUserId: p2.dbUserId,
            userId: p2.userId,
            username: p2.username,
            trophies: p2.trophies,
            ...getCachedCosmetics(p2.dbUserId ?? p2.userId),
          },
          team: p2.team,
        },
      );
      void Promise.all([
        enrichMatchParticipantFromDb(match.participants.p1),
        enrichMatchParticipantFromDb(match.participants.p2),
      ]).finally(() => {
        match.arenaThemeId = resolveSharedArenaTheme(
          match.participants.p1.arenaThemeId,
          match.participants.p2.arenaThemeId,
        );
        emitMatchStart(p1.socketId, match, 'p1');
        emitMatchStart(p2.socketId, match, 'p2');
      });
    },
    onBotMatched: (player, bot) => {
      if (
        !io.sockets.sockets.get(player.socketId)?.connected ||
        matchManager.getActiveMatchByUserId(player.userId)
      ) {
        return;
      }
      io.to(player.socketId).emit('tournament:queue_status', {
        status: 'matched',
        messageFa: 'حریف تورنمنت پیدا شد! ورود به آرنا...',
      });
      const { match } = matchManager.createBotMatch(
        player.socketId,
        player.userId,
        player.team,
        bot.team,
        {
          mode: 'tournament',
          playerMeta: {
            dbUserId: player.dbUserId,
            userId: player.userId,
            username: player.username,
            trophies: player.trophies,
            ...getCachedCosmetics(player.dbUserId ?? player.userId),
          },
          botName: bot.username,
          botTrophies: bot.trophies,
          botDifficulty: bot.difficulty,
          botAvatarHeroId: bot.avatarHeroId,
          botFrameId: bot.frameId,
          botBannerId: bot.bannerId,
        },
      );
      emitMatchStart(player.socketId, match, 'p1');
    },
  });

  const leaveOtherGlobalRooms = (socket: ArenaSocket, keepRoomId?: string): void => {
    for (const roomName of socket.rooms) {
      if (roomName.startsWith('global:') && roomName !== keepRoomId) {
        void socket.leave(roomName);
      }
    }
  };

  const ensureSocketInGlobalRoom = (socket: ArenaSocket, roomId: string): void => {
    leaveOtherGlobalRooms(socket, roomId);
    socket.data.globalChatRoomId = roomId;
    void socket.join(roomId);
  };

  const ensureSocketInClanRoom = (socket: ArenaSocket, clanId: string): string => {
    const room = getClanRoomName(clanId);
    if (socket.data.clanId && socket.data.clanId !== clanId) {
      void socket.leave(getClanRoomName(socket.data.clanId));
    }
    socket.data.clanId = clanId;
    void socket.join(room);
    return room;
  };

  const ensureAllUserSocketsInClanRoom = (dbUserId: string, clanId: string): void => {
    const room = getClanRoomName(clanId);
    for (const s of io.sockets.sockets.values()) {
      if (s.data.dbUserId !== dbUserId) continue;
      if (s.data.clanId && s.data.clanId !== clanId) {
        void s.leave(getClanRoomName(s.data.clanId));
      }
      s.data.clanId = clanId;
      void s.join(room);
    }
  };

  const attachAuthenticatedUser = (socket: ArenaSocket, dbUserId: string): void => {
    // 1. اتاق اختصاصی کاربر
    const room = getUserRoomName(dbUserId);
    void socket.join(room);
    void realtimeSync.registerSocket(dbUserId, socket.id);

    // 2. اتاق کلن کاربر (در صورت عضویت)
    if (socket.data.clanId) {
      ensureSocketInClanRoom(socket, socket.data.clanId);
    } else if (deps.clanService) {
      void deps.clanService
        .getUserClanId(dbUserId)
        .then((clanId) => {
          if (clanId && socket.connected) {
            ensureSocketInClanRoom(socket, clanId);
          }
        })
        .catch(() => {
          // ignore transient lookup errors on connect
        });
    }

    // 3. اتاق چت جهانی (اتصال آنی بدون انتظار برای رویداد کلاینت)
    try {
      const joined = globalChatService.joinRoom(dbUserId);
      ensureSocketInGlobalRoom(socket, joined.roomId);
    } catch {
      // ignore if global chat join fails transiently
    }

    // 4. ارسال مجدد دعوت‌های دوستانه فعال (pending) در صورت اتصال یا ریکانکت
    const now = Date.now();
    for (const challenge of pendingChallenges.values()) {
      if (challenge.expiresAt <= now) continue;
      if (challenge.targetDbUserId === dbUserId) {
        challenge.targetSocketId = socket.id;
        socket.emit('friend:challenge_received', {
          challengeId: challenge.challengeId,
          challenger: challenge.challenger,
          expiresAt: challenge.expiresAt,
          timeoutMs: FRIENDLY_CHALLENGE_TIMEOUT_MS,
          remainingMs: Math.max(1000, challenge.expiresAt - now),
        });
      } else if (challenge.challengerDbUserId === dbUserId) {
        challenge.challengerSocketId = socket.id;
      }
    }

    // 5. اطلاع‌رسانی وضعیت قفل صف ضد-لفت هنگام اتصال یا ریکانکت
    const lockout = leaverPenaltyService.getLockoutStatus(dbUserId);
    if (lockout.locked && lockout.lockoutUntil) {
      socket.emit('match:error', {
        code: 'LEAVER_COOLDOWN_ACTIVE',
        lockoutUntil: lockout.lockoutUntil,
        retryAfterSec: lockout.remainingSec,
        messageFa: formatLeaverLockoutFa(lockout.remainingSec),
      });
    }
  };

  // احراز هویت اتصال Socket.IO با توکن (در صورت ارسال)
  io.use(async (socket, next) => {
    try {
      const token =
        typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token
          : '';
      if (token) {
        const identity = await deps.authProvider.verifyToken(token);
        if (identity) {
          const user = await deps.prisma.user.findUnique({
            where: { externalId: identity.externalUserId },
            select: {
              id: true,
              externalId: true,
              username: true,
              trophies: true,
              isAdmin: true,
              isBanned: true,
              banReason: true,
            },
          });
          if (user) {
            if (user.isBanned) {
              const reasonText = user.banReason?.trim() || 'حساب کاربری شما مسدود شده است.';
              next(new Error(`USER_BANNED:${reasonText}`));
              return;
            }
            socket.data.dbUserId = user.id;
            socket.data.externalId = user.externalId;
            socket.data.username = user.username;
            socket.data.trophies = user.trophies;
            socket.data.userId = user.externalId;
            if (deps.clanService) {
              const clanId = await deps.clanService.getUserClanId(user.id);
              if (clanId) {
                socket.data.clanId = clanId;
              }
            }
          }
        }
      }
      if (!socket.data.userId) {
        socket.data.userId = `guest_${randomUUID().slice(0, 6)}`;
      }
      next();
    } catch (err) {
      console.error('[Socket Auth Error]', err);
      const hasToken =
        typeof socket.handshake.auth?.token === 'string' &&
        socket.handshake.auth.token.length > 0;
      if (hasToken) {
        next(new Error('AUTH_RETRY'));
        return;
      }
      next();
    }
  });

  const getRecentRankedStreaks = async (
    dbUserId: string,
  ): Promise<{ recentLossStreak: number; recentWinStreak: number }> => {
    try {
      const logs = await deps.prisma.matchLog.findMany({
        where: {
          mode: { in: ['pvp', 'bot'] },
          OR: [{ player1Id: dbUserId }, { player2Id: dbUserId }],
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { player1Id: true, winnerSide: true },
      });
      let recentLossStreak = 0;
      let recentWinStreak = 0;
      for (const log of logs) {
        const isP1 = log.player1Id === dbUserId;
        const won = (isP1 && log.winnerSide === 'p1') || (!isP1 && log.winnerSide === 'p2');
        if (won) {
          if (recentLossStreak > 0) break;
          recentWinStreak += 1;
        } else {
          if (recentWinStreak > 0) break;
          recentLossStreak += 1;
        }
      }
      return { recentLossStreak, recentWinStreak };
    } catch {
      return { recentLossStreak: 0, recentWinStreak: 0 };
    }
  };

  const loadAuthorizedTeam = async (
    socket: ArenaSocket,
    fallbackTeam?: TeamMemberSelection[],
  ): Promise<{
    dbUserId?: string;
    username: string;
    trophies: number;
    totalMatchesPlayed: number;
    recentLossStreak: number;
    recentWinStreak: number;
    pveMaxStageUnlocked: number;
    team: TeamMemberSelection[];
    frameId?: string;
    avatarHeroId?: string | null;
    collectorAvatarId?: string | null;
    bannerId?: string;
    titleId?: string;
    finisherVfxId?: string;
    arenaThemeId?: string;
  }> => {
    if (!socket.data.dbUserId) {
      return {
        username: socket.data.username ?? 'مهمان',
        trophies: 0,
        totalMatchesPlayed: 0,
        recentLossStreak: 0,
        recentWinStreak: 0,
        pveMaxStageUnlocked: 1,
        team: fallbackTeam ?? [],
      };
    }

    const [profile, streaks] = await Promise.all([
      deps.economyService.getUserProfile(socket.data.dbUserId),
      getRecentRankedStreaks(socket.data.dbUserId),
    ]);
    const charById = new Map(profile.characters.map((c) => [c.characterId, c]));
    const serverDeck: TeamMemberSelection[] = profile.deck.map((id) => ({
      characterId: id,
      level: charById.get(id)?.level ?? 1,
    }));

    socket.data.username = profile.username;
    socket.data.trophies = profile.trophies;

    const cosm = {
      avatarHeroId: profile.avatarHeroId ?? null,
      frameId: profile.equippedFrameId,
      collectorAvatarId: profile.collectorAvatarId ?? null,
      bannerId: profile.bannerId,
      titleId: profile.titleId,
      finisherVfxId: profile.finisherVfxId,
      arenaThemeId: profile.arenaThemeId,
    };
    participantCosmeticsCache.set(profile.id, cosm);
    participantCosmeticsCache.set(socket.data.userId, cosm);

    return {
      dbUserId: profile.id,
      username: profile.username,
      trophies: profile.trophies,
      totalMatchesPlayed: profile.totalMatchesPlayed,
      recentLossStreak: streaks.recentLossStreak,
      recentWinStreak: streaks.recentWinStreak,
      pveMaxStageUnlocked: profile.pveMaxStageUnlocked,
      team: serverDeck.length === 3 ? serverDeck : (fallbackTeam ?? []),
      ...cosm,
    };
  };

  const checkMaintenanceBlock = async (
    socket: ArenaSocket,
  ): Promise<{ blocked: boolean; messageFa?: string }> => {
    if (!deps.adminService) return { blocked: false };
    const config = await deps.adminService.getSystemConfig();
    const isCountdownActive =
      Boolean(config.maintenanceScheduledAt) &&
      Date.parse(config.maintenanceScheduledAt!) > Date.now();
    if (!config.maintenanceMode && !isCountdownActive) return { blocked: false };
    if (socket.data.dbUserId) {
      const user = await deps.prisma.user.findUnique({
        where: { id: socket.data.dbUserId },
        select: { isAdmin: true, username: true },
      });
      if (user && isUserAdmin(user)) {
        return { blocked: false };
      }
    }
    return {
      blocked: true,
      messageFa: isCountdownActive
        ? 'سرور به‌زودی برای تعمیرات متوقف می‌شود؛ امکان ورود به نبرد جدید تا پایان تعمیرات غیرفعال است.'
        : config.maintenanceMessage,
    };
  };

  const resolveSocketClientIp = (socket: ArenaSocket): string | undefined => {
    const xff = socket.handshake.headers?.['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim().length > 0) {
      return xff.split(',')[0]?.trim();
    }
    return socket.handshake.address || undefined;
  };

  io.on('connection', (socket: ArenaSocket) => {
    // سقف سراسری رویدادهای هر سوکت (۳۰ رویداد در ۵ ثانیه)
    socket.use((packet, next) => {
      const globalCheck = rateLimiter.checkGlobal(socket.id);
      if (!globalCheck.allowed) {
        rateLimiter.recordViolation({
          socketId: socket.id,
          userId: socket.data.dbUserId ?? null,
          username: socket.data.username ?? null,
          eventName: String(packet[0] ?? 'unknown'),
          errorCode: globalCheck.errorCode ?? 'RATE_LIMITED',
        });
        const messageFa =
          globalCheck.messageFa ??
          ERROR_MESSAGES_FA.RATE_LIMITED ??
          'تعداد درخواست‌های شما بیش از حد مجاز است.';
        const lastArg = packet[packet.length - 1];
        if (typeof lastArg === 'function') {
          (lastArg as (res: { ok: false; error: string }) => void)({
            ok: false,
            error: globalCheck.errorCode ?? 'RATE_LIMITED',
          });
        }
        socket.emit('match:error', {
          code: globalCheck.errorCode ?? 'RATE_LIMITED',
          messageFa,
        });
        if (globalCheck.shouldDisconnect) {
          socket.disconnect(true);
        }
        return;
      }
      next();
    });

    // عضویت در اتاق اختصاصی کاربر و ثبت حضور چند-تبی
    if (socket.data.dbUserId) {
      attachAuthenticatedUser(socket, socket.data.dbUserId);
    }

    // بازیابی خودکار اتصال (Auto-Reconnect) در صورت وجود مسابقه فعال برای userId
    const reconnected = matchManager.reconnectPlayer(socket.data.userId, socket.id);
    if (reconnected) {
      emitMatchStateToSocket(socket, reconnected.match, reconnected.side, {
        reconnected: true,
      });
      if (socket.data.dbUserId) {
        void realtimeSync.setUserInMatch(socket.data.dbUserId, true);
      }
    }

    // عضویت خودکار در اتاق Socket کلن کاربر (اگر هنوز اضافه نشده باشد)
    if (socket.data.clanId) {
      ensureSocketInClanRoom(socket, socket.data.clanId);
    }
    /** ورود به صف مچ‌میکینگ PvP (۷۰٪ کاپ + ۳۰٪ مجموع لول تیم، فالبک ۱۰ ثانیه‌ای به ربات فارسی) */
    socket.on('match:find', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId) {
          socket.emit('match:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }

        const activeMatch = matchManager.getActiveMatchByUserId(socket.data.userId);
        if (activeMatch) {
          socket.emit('match:error', {
            code: 'ALREADY_IN_MATCH',
            messageFa: ERROR_MESSAGES_FA.ALREADY_IN_MATCH,
          });
          emitMatchStateToSocket(socket, activeMatch.match, activeMatch.side, {
            reconnected: true,
          });
          ack?.({ ok: false, error: 'ALREADY_IN_MATCH' });
          return;
        }

        const lockout = leaverPenaltyService.getLockoutStatus(socket.data.dbUserId);
        if (lockout.locked && lockout.lockoutUntil) {
          socket.emit('match:error', {
            code: 'LEAVER_COOLDOWN_ACTIVE',
            lockoutUntil: lockout.lockoutUntil,
            retryAfterSec: lockout.remainingSec,
            messageFa: formatLeaverLockoutFa(lockout.remainingSec),
          });
          ack?.({ ok: false, error: 'LEAVER_COOLDOWN_ACTIVE' });
          return;
        }

        const findRate = rateLimiter.checkEvent('match:find', socket.data.dbUserId);
        if (!findRate.allowed) {
          rateLimiter.recordViolation({
            socketId: socket.id,
            userId: socket.data.dbUserId,
            username: socket.data.username ?? null,
            eventName: 'match:find',
            errorCode: findRate.errorCode ?? 'RATE_LIMITED',
          });
          socket.emit('match:error', {
            code: 'RATE_LIMITED',
            messageFa: findRate.messageFa ?? ERROR_MESSAGES_FA.RATE_LIMITED,
          });
          ack?.({ ok: false, error: 'RATE_LIMITED' });
          return;
        }

        const maintenance = await checkMaintenanceBlock(socket);
        if (maintenance.blocked) {
          socket.emit('match:error', {
            code: 'MAINTENANCE_MODE',
            messageFa: maintenance.messageFa ?? 'سرور در حال به‌روزرسانی است.',
          });
          ack?.({ ok: false, error: 'MAINTENANCE_MODE' });
          return;
        }

        tournamentMatchmaking.cancel(socket.id);
        const userInfo = await loadAuthorizedTeam(socket, payload?.team);
        socket.emit('match:queue_status', {
          status: 'searching',
          waitSeconds: 0,
          messageFa: 'در حال جستجوی حریف هم‌سطح...',
        });

        const result = matchmaking.enqueue({
          socketId: socket.id,
          dbUserId: userInfo.dbUserId!,
          userId: socket.data.userId,
          username: userInfo.username,
          trophies: userInfo.trophies,
          team: userInfo.team,
          totalMatchesPlayed: userInfo.totalMatchesPlayed,
          recentLossStreak: userInfo.recentLossStreak,
          recentWinStreak: userInfo.recentWinStreak,
          clientIp: resolveSocketClientIp(socket),
        });

        ack?.({ ok: true, data: { queued: !result.immediateBot } });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'UNKNOWN_ERROR';
        socket.emit('match:error', {
          code: 'MATCH_FIND_FAILED',
          messageFa: 'خطا در جستجوی حریف.',
        });
        ack?.({ ok: false, error: message });
      }
    });

    /** لغو صف مچ‌میکینگ */
    socket.on('match:cancel_find', (ack) => {
      matchmaking.cancel(socket.id);
      socket.emit('match:queue_status', {
        status: 'cancelled',
        messageFa: 'جستجو لغو شد.',
      });
      ack?.({ ok: true });
    });

    /** شروع مبارزه تمرینی با ربات */
    socket.on('match:start_bot', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId) {
          socket.emit('match:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }

        const maintenance = await checkMaintenanceBlock(socket);
        if (maintenance.blocked) {
          socket.emit('match:error', {
            code: 'MAINTENANCE_MODE',
            messageFa: maintenance.messageFa ?? 'سرور در حال به‌روزرسانی است.',
          });
          ack?.({ ok: false, error: 'MAINTENANCE_MODE' });
          return;
        }

        const activeMatch = matchManager.getActiveMatchByUserId(socket.data.userId);
        if (activeMatch) {
          socket.emit('match:error', {
            code: 'ALREADY_IN_MATCH',
            messageFa: ERROR_MESSAGES_FA.ALREADY_IN_MATCH,
          });
          emitMatchStateToSocket(socket, activeMatch.match, activeMatch.side, {
            reconnected: true,
          });
          ack?.({ ok: false, error: 'ALREADY_IN_MATCH' });
          return;
        }

        matchmaking.cancel(socket.id);
        matchmaking.cancelByUserId(socket.data.dbUserId);
        tournamentMatchmaking.cancel(socket.id);
        tournamentMatchmaking.cancelByUserId(socket.data.dbUserId);
        const userInfo = await loadAuthorizedTeam(socket, payload?.team);

        const { match } = matchManager.createBotMatch(
          socket.id,
          socket.data.userId,
          userInfo.team,
          payload?.botTeam,
          {
            mode: 'practice',
            playerMeta: {
              dbUserId: userInfo.dbUserId,
              userId: socket.data.userId,
              username: userInfo.username,
              trophies: userInfo.trophies,
              avatarHeroId: userInfo.avatarHeroId ?? null,
              frameId: userInfo.frameId,
              collectorAvatarId: userInfo.collectorAvatarId ?? null,
              bannerId: userInfo.bannerId,
              titleId: userInfo.titleId,
              finisherVfxId: userInfo.finisherVfxId,
              arenaThemeId: userInfo.arenaThemeId,
            },
            botName: 'ربات تمرینی آرنا',
            botTrophies: userInfo.trophies,
          },
        );

        emitMatchStart(socket.id, match, 'p1');
        ack?.({ ok: true, data: { matchId: match.matchId } });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'UNKNOWN_ERROR';
        socket.emit('match:error', {
          code: 'START_BOT_FAILED',
          messageFa: 'خطا در شروع مسابقه تمرینی.',
        });
        ack?.({ ok: false, error: message });
      }
    });

    /** اجرای اکشن مبارزه */
    socket.on('match:action', (payload, ack) => {
      const side = socket.data.side;
      const matchId = payload?.matchId ?? socket.data.matchId;

      if (!matchId || !side || socket.data.matchId !== matchId) {
        socket.emit('match:error', {
          code: 'NOT_IN_MATCH',
          messageFa: 'شما در این مسابقه حضور ندارید.',
        });
        ack?.({ ok: false, error: 'NOT_IN_MATCH' });
        return;
      }

      const actionRate = rateLimiter.checkEvent('match:action', socket.data.dbUserId ?? socket.id);
      if (!actionRate.allowed) {
        rateLimiter.recordViolation({
          socketId: socket.id,
          userId: socket.data.dbUserId ?? null,
          username: socket.data.username ?? null,
          eventName: 'match:action',
          errorCode: actionRate.errorCode ?? 'RATE_LIMITED',
        });
        socket.emit('match:error', {
          code: 'RATE_LIMITED',
          messageFa: actionRate.messageFa ?? ERROR_MESSAGES_FA.RATE_LIMITED,
        });
        ack?.({ ok: false, error: 'RATE_LIMITED' });
        return;
      }

      const result = matchManager.handlePlayerAction(matchId, side, payload.action);
      if (!result.ok) {
        const code = result.error ?? 'ACTION_REJECTED';
        socket.emit('match:error', {
          code,
          messageFa: ERROR_MESSAGES_FA[code] ?? 'اکشن نامعتبر است.',
        });
        ack?.({ ok: false, error: code });
        return;
      }

      ack?.({ ok: true });
    });

    /** پایان نوبت دستی توسط بازیکن */
    socket.on('match:end_turn', (payload, ack) => {
      const side = socket.data.side;
      const matchId = payload?.matchId ?? socket.data.matchId;

      if (!matchId || !side || socket.data.matchId !== matchId) {
        ack?.({ ok: false, error: 'NOT_IN_MATCH' });
        return;
      }

      const result = matchManager.handleEndTurn(matchId, side);
      if (!result.ok) {
        const code = result.error ?? 'END_TURN_REJECTED';
        socket.emit('match:error', {
          code,
          messageFa: ERROR_MESSAGES_FA[code] ?? 'امکان پایان نوبت وجود ندارد.',
        });
        ack?.({ ok: false, error: code });
        return;
      }

      ack?.({ ok: true });
    });

    /** شروع مرحله برج چالش (PvE) */
    socket.on('match:start_pve', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId) {
          socket.emit('match:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }

        const activeMatch = matchManager.getActiveMatchByUserId(socket.data.userId);
        if (activeMatch) {
          socket.emit('match:error', {
            code: 'ALREADY_IN_MATCH',
            messageFa: ERROR_MESSAGES_FA.ALREADY_IN_MATCH,
          });
          emitMatchStateToSocket(socket, activeMatch.match, activeMatch.side, {
            reconnected: true,
          });
          ack?.({ ok: false, error: 'ALREADY_IN_MATCH' });
          return;
        }

        const findRate = rateLimiter.checkEvent('match:find', socket.data.dbUserId);
        if (!findRate.allowed) {
          rateLimiter.recordViolation({
            socketId: socket.id,
            userId: socket.data.dbUserId,
            username: socket.data.username ?? null,
            eventName: 'match:start_pve',
            errorCode: findRate.errorCode ?? 'RATE_LIMITED',
          });
          socket.emit('match:error', {
            code: 'RATE_LIMITED',
            messageFa: findRate.messageFa ?? ERROR_MESSAGES_FA.RATE_LIMITED,
          });
          ack?.({ ok: false, error: 'RATE_LIMITED' });
          return;
        }

        const maintenance = await checkMaintenanceBlock(socket);
        if (maintenance.blocked) {
          socket.emit('match:error', {
            code: 'MAINTENANCE_MODE',
            messageFa: maintenance.messageFa ?? 'سرور در حال به‌روزرسانی است.',
          });
          ack?.({ ok: false, error: 'MAINTENANCE_MODE' });
          return;
        }

        const stageNumber = Number(payload?.stage);
        const stageDef = PVE_STAGE_BY_NUMBER.get(stageNumber);
        if (!stageDef) {
          socket.emit('match:error', {
            code: 'PVE_STAGE_NOT_FOUND',
            messageFa: ERROR_MESSAGES_FA.PVE_STAGE_NOT_FOUND,
          });
          ack?.({ ok: false, error: 'PVE_STAGE_NOT_FOUND' });
          return;
        }

        const userInfo = await loadAuthorizedTeam(socket, payload?.team);
        if (stageDef.stage > userInfo.pveMaxStageUnlocked) {
          socket.emit('match:error', {
            code: 'PVE_STAGE_LOCKED',
            messageFa: ERROR_MESSAGES_FA.PVE_STAGE_LOCKED,
          });
          ack?.({ ok: false, error: 'PVE_STAGE_LOCKED' });
          return;
        }

        matchmaking.cancel(socket.id);
        matchmaking.cancelByUserId(socket.data.dbUserId);
        tournamentMatchmaking.cancel(socket.id);
        tournamentMatchmaking.cancelByUserId(socket.data.dbUserId);
        const { match } = matchManager.createPveMatch(
          socket.id,
          socket.data.userId,
          userInfo.team,
          stageDef,
          {
            dbUserId: userInfo.dbUserId,
            userId: socket.data.userId,
            username: userInfo.username,
            trophies: userInfo.trophies,
            avatarHeroId: userInfo.avatarHeroId ?? null,
            frameId: userInfo.frameId,
            collectorAvatarId: userInfo.collectorAvatarId ?? null,
            bannerId: userInfo.bannerId,
            titleId: userInfo.titleId,
            finisherVfxId: userInfo.finisherVfxId,
            arenaThemeId: userInfo.arenaThemeId,
          },
        );

        emitMatchStart(socket.id, match, 'p1');
        ack?.({ ok: true, data: { matchId: match.matchId, stage: stageDef.stage } });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'UNKNOWN_ERROR';
        socket.emit('match:error', {
          code: 'START_PVE_FAILED',
          messageFa: 'خطا در شروع مرحله برج چالش.',
        });
        ack?.({ ok: false, error: message });
      }
    });

    /** ارسال ایموت و کری‌خوانی با کول‌داون ۳ ثانیه‌ای و سقف ۱۵ استیکر در هر نبرد */
    socket.on('match:emote', (payload) => {
      const side = socket.data.side;
      if (!payload?.matchId || !side || socket.data.matchId !== payload.matchId) return;
      if (!VALID_EMOTE_IDS.has(payload.emoteId)) return;

      const check = rateLimiter.checkBattleSticker(
        payload.matchId,
        socket.data.dbUserId ?? side,
      );
      if (!check.allowed) return;

      io.to(payload.matchId).emit('match:emote', {
        matchId: payload.matchId,
        side,
        emoteId: payload.emoteId,
        timestamp: Date.now(),
      });
    });

    /** خروج از مسابقه (بستن فوری اتاق تمرینی و پاک‌سازی کامل تایمرها) */
    socket.on('match:leave', (payload, ack) => {
      matchmaking.cancel(socket.id);
      tournamentMatchmaking.cancel(socket.id);
      if (socket.data.dbUserId) {
        matchmaking.cancelByUserId(socket.data.dbUserId);
        tournamentMatchmaking.cancelByUserId(socket.data.dbUserId);
      }
      const targetMatchId = payload?.matchId ?? socket.data.matchId;

      if (!targetMatchId || !socket.data.side || socket.data.matchId !== targetMatchId) {
        ack?.({ ok: false, error: 'NOT_IN_MATCH' });
        return;
      }

      matchManager.handlePlayerLeave(socket.id, targetMatchId, {
        side: socket.data.side,
        userId: socket.data.userId,
      });

      socket.leave(targetMatchId);
      socket.data.matchId = undefined;
      socket.data.side = undefined;

      if (socket.data.dbUserId) {
        void realtimeSync.setUserInMatch(socket.data.dbUserId, false);
      }

      ack?.({ ok: true });
    });

    /** ارسال پیام متنی در چت زنده کلن */
    socket.on('clan:send_message', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId || !deps.clanService) {
          socket.emit('clan:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }

        const clanMsgRate = rateLimiter.checkEvent('clan:send_message', socket.data.dbUserId);
        if (!clanMsgRate.allowed) {
          rateLimiter.recordViolation({
            socketId: socket.id,
            userId: socket.data.dbUserId,
            username: socket.data.username ?? null,
            eventName: 'clan:send_message',
            errorCode: clanMsgRate.errorCode ?? 'RATE_LIMITED',
          });
          socket.emit('clan:error', {
            code: 'RATE_LIMITED',
            messageFa: clanMsgRate.messageFa ?? ERROR_MESSAGES_FA.RATE_LIMITED,
          });
          ack?.({ ok: false, error: 'RATE_LIMITED' });
          return;
        }

        const msg = await deps.clanService.sendMessage(
          socket.data.dbUserId,
          payload?.content ?? '',
        );
        const room = ensureSocketInClanRoom(socket, msg.clanId);
        ensureAllUserSocketsInClanRoom(socket.data.dbUserId, msg.clanId);
        io.to(room).emit('clan:message_new', msg);
        emitMonitor({
          kind: 'clan_message',
          clanId: msg.clanId,
          message: msg,
        });
        ack?.({ ok: true, data: { message: msg } });
      } catch (err) {
        const code = err instanceof Error ? err.message : 'CLAN_MESSAGE_FAILED';
        socket.emit('clan:error', {
          code,
          messageFa: ERROR_MESSAGES_FA[code] ?? 'خطا در ارسال پیام کلن.',
        });
        ack?.({ ok: false, error: code });
      }
    });

    /** ثبت درخواست کارت (فقط Common و Rare، کول‌داون ۷ ساعت) */
    socket.on('clan:request_card', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId || !deps.clanService) {
          socket.emit('clan:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }

        const result = await deps.clanService.requestCard(
          socket.data.dbUserId,
          payload?.cardId ?? '',
        );
        const room = ensureSocketInClanRoom(socket, result.message.clanId);
        ensureAllUserSocketsInClanRoom(socket.data.dbUserId, result.message.clanId);
        io.to(room).emit('clan:message_new', result.message);
        ack?.({ ok: true, data: result });
      } catch (err) {
        const code = err instanceof Error ? err.message : 'CARD_REQUEST_FAILED';
        socket.emit('clan:error', {
          code,
          messageFa: ERROR_MESSAGES_FA[code] ?? 'خطا در ثبت درخواست کارت.',
        });
        ack?.({ ok: false, error: code });
      }
    });

    /** اهدای ۱ کارت به درخواست هم‌کلنی + پاداش فوری + به‌روزرسانی زنده */
    socket.on('clan:donate_card', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId || !deps.clanService) {
          socket.emit('clan:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }

        const result = await deps.clanService.donateCard(
          socket.data.dbUserId,
          payload?.messageId ?? '',
        );
        const room = ensureSocketInClanRoom(socket, result.clanId);
        ensureAllUserSocketsInClanRoom(socket.data.dbUserId, result.clanId);
        io.to(room).emit('clan:donation_updated', {
          clanId: result.clanId,
          message: result.message,
          donorUserId: socket.data.dbUserId,
          donorDonationsThisWeek: result.donorDonationsThisWeek,
        });
        realtimeSync.notifyProfileSync(socket.data.dbUserId, 'clan_donation_sent');
        if (result.message.userId) {
          realtimeSync.notifyProfileSync(result.message.userId, 'clan_donation_received');
          realtimeSync.notifyClanSync(result.message.userId, 'donation_received');
        }
        ack?.({
          ok: true,
          data: {
            message: result.message,
            reward: result.reward,
            donationState: result.donationState,
            newGold: result.newGold,
            newCardCount: result.newCardCount,
          },
        });
      } catch (err) {
        const code = err instanceof Error ? err.message : 'CARD_DONATE_FAILED';
        socket.emit('clan:error', {
          code,
          messageFa: ERROR_MESSAGES_FA[code] ?? 'خطا در اهدای کارت.',
        });
        ack?.({ ok: false, error: code });
      }
    });

    /** سنجاق کردن یا حذف پیام سنجاق‌شده کلن (LEADER / CO_LEADER) */
    socket.on('clan:pin_message', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId || !deps.clanService) {
          socket.emit('clan:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }
        const result = await deps.clanService.pinMessage(
          socket.data.dbUserId,
          payload?.content ?? null,
        );
        io.to(getClanRoomName(result.clanId)).emit('clan:pinned_updated', {
          clanId: result.clanId,
          pinnedMessage: result.pinnedMessage,
          pinnedByUsername: result.pinnedByUsername,
        });
        ack?.({
          ok: true,
          data: {
            pinnedMessage: result.pinnedMessage,
            pinnedByUsername: result.pinnedByUsername,
          },
        });
      } catch (err) {
        const code = err instanceof Error ? err.message : 'CLAN_PIN_FAILED';
        socket.emit('clan:error', {
          code,
          messageFa: ERROR_MESSAGES_FA[code] ?? 'خطا در ویرایش پیام سنجاق‌شده.',
        });
        ack?.({ ok: false, error: code });
      }
    });

    /** ارسال کارت چالش دوستانه لول ۵ در چت کلن */
    socket.on('clan:challenge_post', async (ack) => {
      try {
        if (!socket.data.dbUserId || !deps.clanService) {
          socket.emit('clan:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }
        const result = await deps.clanService.postFriendlyChallenge(socket.data.dbUserId);
        const room = ensureSocketInClanRoom(socket, result.clanId);
        ensureAllUserSocketsInClanRoom(socket.data.dbUserId, result.clanId);
        io.to(room).emit('clan:message_new', result.message);
        ack?.({ ok: true, data: { message: result.message } });
      } catch (err) {
        const code = err instanceof Error ? err.message : 'CLAN_CHALLENGE_POST_FAILED';
        socket.emit('clan:error', {
          code,
          messageFa: ERROR_MESSAGES_FA[code] ?? 'خطا در ارسال چالش کلنی.',
        });
        ack?.({ ok: false, error: code });
      }
    });

    /** پذیرش کارت چالش کلنی و شروع فوری نبرد دوستانه لول ۵ */
    socket.on('clan:challenge_accept', async (payload, ack) => {
      const messageId = payload?.messageId ?? '';
      let claimed = false;
      try {
        if (!socket.data.dbUserId || !deps.clanService) {
          socket.emit('clan:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }

        const maintenance = await checkMaintenanceBlock(socket);
        if (maintenance.blocked) {
          socket.emit('clan:error', {
            code: 'MAINTENANCE_MODE',
            messageFa: maintenance.messageFa ?? 'سرور در حال به‌روزرسانی است.',
          });
          ack?.({ ok: false, error: 'MAINTENANCE_MODE' });
          return;
        }

        if (matchManager.getActiveMatchByUserId(socket.data.userId)) {
          const code = 'FRIEND_BUSY_IN_MATCH';
          socket.emit('clan:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }

        // ابتدا چک سریع پیام برای بررسی آنلاین بودن سازنده قبل از claim اتمیک
        const preview = await deps.prisma.clanMessage.findUnique({
          where: { id: messageId },
          select: { userId: true, type: true, challengeStatus: true },
        });
        if (!preview || preview.type !== 'FRIENDLY_CHALLENGE' || !preview.userId) {
          const code = 'CLAN_CHALLENGE_NOT_FOUND';
          socket.emit('clan:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }
        if (preview.challengeStatus !== 'OPEN') {
          const code = 'CLAN_CHALLENGE_NOT_OPEN';
          socket.emit('clan:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }

        const challengerSocket = findSocketByDbUserId(preview.userId);
        if (!challengerSocket) {
          const code = 'FRIEND_OFFLINE';
          socket.emit('clan:error', { code, messageFa: 'سازنده چالش در حال حاضر آفلاین است.' });
          ack?.({ ok: false, error: code });
          return;
        }
        if (matchManager.getActiveMatchByUserId(challengerSocket.data.userId)) {
          const code = 'FRIEND_BUSY_IN_MATCH';
          socket.emit('clan:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }

        const claimResult = await deps.clanService.claimFriendlyChallenge(
          socket.data.dbUserId,
          messageId,
        );
        claimed = true;

        const room = ensureSocketInClanRoom(socket, claimResult.clanId);
        ensureAllUserSocketsInClanRoom(socket.data.dbUserId, claimResult.clanId);
        ensureAllUserSocketsInClanRoom(preview.userId, claimResult.clanId);
        io.to(room).emit('clan:challenge_updated', {
          clanId: claimResult.clanId,
          message: claimResult.message,
        });

        matchmaking.cancel(challengerSocket.id);
        matchmaking.cancel(socket.id);
        matchmaking.cancelByUserId(preview.userId);
        matchmaking.cancelByUserId(socket.data.dbUserId);
        tournamentMatchmaking.cancel(challengerSocket.id);
        tournamentMatchmaking.cancel(socket.id);
        tournamentMatchmaking.cancelByUserId(preview.userId);
        tournamentMatchmaking.cancelByUserId(socket.data.dbUserId);

        const [p1Info, p2Info] = await Promise.all([
          loadAuthorizedTeam(challengerSocket),
          loadAuthorizedTeam(socket),
        ]);

        const { match } = matchManager.createFriendlyMatch(
          {
            socketId: challengerSocket.id,
            meta: {
              dbUserId: p1Info.dbUserId,
              userId: challengerSocket.data.userId,
              username: p1Info.username,
              trophies: p1Info.trophies,
              avatarHeroId: p1Info.avatarHeroId ?? null,
              frameId: p1Info.frameId,
              collectorAvatarId: p1Info.collectorAvatarId ?? null,
              bannerId: p1Info.bannerId,
              titleId: p1Info.titleId,
              finisherVfxId: p1Info.finisherVfxId,
              arenaThemeId: p1Info.arenaThemeId,
            },
            team: p1Info.team,
          },
          {
            socketId: socket.id,
            meta: {
              dbUserId: p2Info.dbUserId,
              userId: socket.data.userId,
              username: p2Info.username,
              trophies: p2Info.trophies,
              avatarHeroId: p2Info.avatarHeroId ?? null,
              frameId: p2Info.frameId,
              collectorAvatarId: p2Info.collectorAvatarId ?? null,
              bannerId: p2Info.bannerId,
              titleId: p2Info.titleId,
              finisherVfxId: p2Info.finisherVfxId,
              arenaThemeId: p2Info.arenaThemeId,
            },
            team: p2Info.team,
          },
        );

        const attached = await deps.clanService.attachMatchToChallenge(messageId, match.matchId);
        if (attached) {
          io.to(room).emit('clan:challenge_updated', {
            clanId: claimResult.clanId,
            message: attached,
          });
        }

        // عضو کردن تمام سوکت‌های فعال هر دو بازیکن در اتاق مسابقه و ارسال وضعیت شروع برای هم‌زمانی ورود به آرنا
        const p1Sockets = p1Info.dbUserId ? findConnectedSocketsByDbUserId(p1Info.dbUserId) : [];
        const p2Sockets = p2Info.dbUserId ? findConnectedSocketsByDbUserId(p2Info.dbUserId) : [];
        const p1Targets = p1Sockets.length > 0 ? p1Sockets : [challengerSocket];
        const p2Targets = p2Sockets.length > 0 ? p2Sockets : [socket];

        for (const s of p1Targets) {
          emitMatchStateToSocket(s, match, 'p1');
        }
        for (const s of p2Targets) {
          emitMatchStateToSocket(s, match, 'p2');
        }
        if (p1Info.dbUserId) {
          void realtimeSync.setUserInMatch(p1Info.dbUserId, true);
        }
        if (p2Info.dbUserId) {
          void realtimeSync.setUserInMatch(p2Info.dbUserId, true);
        }
        ack?.({ ok: true, data: { matchId: match.matchId } });
      } catch (err) {
        if (claimed && deps.clanService) {
          const reverted = await deps.clanService.revertFriendlyChallengeToOpen(messageId).catch(() => null);
          if (reverted) {
            io.to(getClanRoomName(reverted.clanId)).emit('clan:challenge_updated', {
              clanId: reverted.clanId,
              message: reverted,
            });
          }
        }
        const code = err instanceof Error ? err.message : 'CLAN_CHALLENGE_ACCEPT_FAILED';
        socket.emit('clan:error', {
          code,
          messageFa: ERROR_MESSAGES_FA[code] ?? 'خطا در پذیرش چالش کلنی.',
        });
        ack?.({ ok: false, error: code });
      }
    });

    /** لغو چالش کلنی باز توسط سازنده */
    socket.on('clan:challenge_cancel', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId || !deps.clanService) {
          socket.emit('clan:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }
        const result = await deps.clanService.cancelFriendlyChallenge(
          socket.data.dbUserId,
          payload?.messageId ?? '',
        );
        const room = ensureSocketInClanRoom(socket, result.clanId);
        ensureAllUserSocketsInClanRoom(socket.data.dbUserId, result.clanId);
        io.to(room).emit('clan:challenge_updated', {
          clanId: result.clanId,
          message: result.message,
        });
        ack?.({ ok: true, data: { message: result.message } });
      } catch (err) {
        const code = err instanceof Error ? err.message : 'CLAN_CHALLENGE_CANCEL_FAILED';
        socket.emit('clan:error', {
          code,
          messageFa: ERROR_MESSAGES_FA[code] ?? 'خطا در لغو چالش کلنی.',
        });
        ack?.({ ok: false, error: code });
      }
    });

    // ─── چت جهانی (Global Chat Sharded Rooms) ───
    const handleGlobalChatError = (
      err: unknown,
      fallbackCode: string,
      fallbackFa: string,
    ) => {
      if (err instanceof ChatError) {
        socket.emit('global_chat:error', {
          code: err.code,
          messageFa: err.messageFa,
          mutedUntil: err.mutedUntil,
          remainingSec: err.remainingSec,
        });
        return { code: err.code, messageFa: err.messageFa };
      }
      const code = err instanceof Error ? err.message : fallbackCode;
      const messageFa = ERROR_MESSAGES_FA[code] ?? fallbackFa;
      console.error(`[GlobalChat] ${fallbackCode}:`, err);
      socket.emit('global_chat:error', { code, messageFa });
      return { code, messageFa };
    };

    socket.on('global_chat:join', (ack) => {
      try {
        if (!socket.data.dbUserId) {
          socket.emit('global_chat:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: ERROR_MESSAGES_FA.UNAUTHORIZED });
          return;
        }
        const joined = globalChatService.joinRoom(socket.data.dbUserId);
        ensureSocketInGlobalRoom(socket, joined.roomId);
        if (ack) {
          ack({ ok: true, data: joined });
        } else {
          socket.emit('global_chat:joined', joined);
        }
      } catch (err) {
        const { messageFa } = handleGlobalChatError(err, 'CHAT_JOIN_FAILED', 'خطا در ورود به چت جهانی.');
        ack?.({ ok: false, error: messageFa });
      }
    });

    socket.on('global_chat:switch_room', (payload, ack) => {
      try {
        if (!socket.data.dbUserId) {
          socket.emit('global_chat:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: ERROR_MESSAGES_FA.UNAUTHORIZED });
          return;
        }
        const joined = globalChatService.switchRoom(socket.data.dbUserId, payload?.roomId ?? '');
        const userSockets = findConnectedSocketsByDbUserId(socket.data.dbUserId);
        if (userSockets.length > 0) {
          for (const s of userSockets) {
            ensureSocketInGlobalRoom(s, joined.roomId);
          }
        } else {
          ensureSocketInGlobalRoom(socket, joined.roomId);
        }
        if (ack) {
          ack({ ok: true, data: joined });
        } else {
          socket.emit('global_chat:joined', joined);
        }
      } catch (err) {
        const { messageFa } = handleGlobalChatError(err, 'CHAT_SWITCH_FAILED', 'خطا در تغییر اتاق.');
        ack?.({ ok: false, error: messageFa });
      }
    });

    socket.on('global_chat:send', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId) {
          socket.emit('global_chat:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: ERROR_MESSAGES_FA.UNAUTHORIZED });
          return;
        }
        if (
          !socket.data.globalChatRoomId ||
          !globalChatService.getUserRoomId(socket.data.dbUserId)
        ) {
          const joined = globalChatService.joinRoom(socket.data.dbUserId);
          ensureSocketInGlobalRoom(socket, joined.roomId);
        }
        const message = await globalChatService.sendMessage(socket.data.dbUserId, payload ?? {});
        ensureSocketInGlobalRoom(socket, message.roomId);
        if (message.shadowMuted) {
          // سکوت مخفی: فیلد shadowMuted از نسخه کاربر حذف می‌شود و فقط به مانیتور ادمین با فلگ ارسال می‌گردد
          const { shadowMuted: _hidden, ...publicMessage } = message;
          socket.emit('global_chat:message_new', publicMessage);
          emitMonitor({ kind: 'global_message', message });
          ack?.({ ok: true, data: { message: publicMessage } });
        } else {
          io.to(message.roomId).emit('global_chat:message_new', message);
          emitMonitor({ kind: 'global_message', message });
          ack?.({ ok: true, data: { message } });
        }
      } catch (err) {
        const { messageFa } = handleGlobalChatError(err, 'CHAT_SEND_FAILED', 'خطا در ارسال پیام.');
        ack?.({ ok: false, error: messageFa });
      }
    });

    socket.on('global_chat:recruit_clan', async (ack) => {
      try {
        if (!socket.data.dbUserId) {
          socket.emit('global_chat:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: ERROR_MESSAGES_FA.UNAUTHORIZED });
          return;
        }
        const result = await globalChatService.sendRecruitClan(socket.data.dbUserId);
        ensureSocketInGlobalRoom(socket, result.message.roomId);
        if (result.message.shadowMuted) {
          const { shadowMuted: _hidden, ...publicMessage } = result.message;
          socket.emit('global_chat:message_new', publicMessage);
          emitMonitor({ kind: 'global_message', message: result.message });
          ack?.({ ok: true, data: { ...result, message: publicMessage } });
        } else {
          io.to(result.message.roomId).emit('global_chat:message_new', result.message);
          emitMonitor({ kind: 'global_message', message: result.message });
          ack?.({ ok: true, data: result });
        }
      } catch (err) {
        const { messageFa } = handleGlobalChatError(err, 'CLAN_RECRUIT_FAILED', 'خطا در ارسال کارت جذب کلن.');
        ack?.({ ok: false, error: messageFa });
      }
    });

    socket.on('global_chat:report', async (payload, ack) => {
      if (!socket.data.dbUserId) {
        ack?.({ ok: false, error: ERROR_MESSAGES_FA.UNAUTHORIZED });
        return;
      }
      const reportRate = rateLimiter.checkEvent('global_chat:report', socket.data.dbUserId);
      if (!reportRate.allowed) {
        rateLimiter.recordViolation({
          socketId: socket.id,
          userId: socket.data.dbUserId,
          username: socket.data.username ?? null,
          eventName: 'global_chat:report',
          errorCode: reportRate.errorCode ?? 'RATE_LIMITED',
        });
        socket.emit('global_chat:error', {
          code: 'RATE_LIMITED',
          messageFa:
            reportRate.messageFa ??
            ERROR_MESSAGES_FA.RATE_LIMITED ??
            'تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً چند ثانیه صبر کنید.',
        });
        ack?.({ ok: false, error: reportRate.messageFa ?? 'RATE_LIMITED' });
        return;
      }
      const messageId = String(payload?.messageId ?? '').trim();
      const realMessage = messageId
        ? globalChatService.findMessageById(socket.data.globalChatRoomId ?? null, messageId)
        : null;
      if (!realMessage || realMessage.sender.userId === socket.data.dbUserId) {
        ack?.({ ok: false, error: 'پیام مورد نظر برای گزارش معتبر نیست.' });
        return;
      }
      const verifiedReportedUserId = realMessage.sender.userId;
      const res = globalChatService.reportMessage(socket.data.dbUserId, {
        ...payload,
        messageId,
        reportedUserId: verifiedReportedUserId,
      });
      if (res.reported && deps.adminService) {
        try {
          const ctx = globalChatService.getContextMessagesAround(
            realMessage.roomId,
            messageId,
            5,
          );
          const created = await deps.adminService.createChatReport({
            channel: 'GLOBAL',
            roomId: ctx.roomId ?? realMessage.roomId,
            messageId,
            messageContent: ctx.reportedContent || realMessage.content,
            contextMessages: ctx.contextMessages,
            reporterUserId: socket.data.dbUserId,
            reportedUserId: verifiedReportedUserId,
            reason: payload.reason ?? 'گزارش از چت جهانی',
          });
          emitMonitor({ kind: 'report_new', report: created });
        } catch (err) {
          console.error('[handlers] Failed to persist global chat report:', err);
        }
      }
      ack?.({ ok: true, data: res });
    });

    /** ارسال پیام خصوصی به دوست (بدون ProfanityFilter، فقط sanitizeDisplayText) */
    socket.on('dm:send', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId || !deps.dmService) {
          const messageFa = ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.';
          socket.emit('dm:error', { code: 'UNAUTHORIZED', messageFa });
          ack?.({ ok: false, error: messageFa });
          return;
        }
        const dmRate = rateLimiter.checkEvent('dm:send', socket.data.dbUserId);
        if (!dmRate.allowed) {
          rateLimiter.recordViolation({
            socketId: socket.id,
            userId: socket.data.dbUserId,
            username: socket.data.username ?? null,
            eventName: 'dm:send',
            errorCode: dmRate.errorCode ?? 'RATE_LIMITED',
          });
          const messageFa = dmRate.messageFa ?? ERROR_MESSAGES_FA.RATE_LIMITED ?? 'لطفاً کمی صبر کنید.';
          socket.emit('dm:error', { code: 'RATE_LIMITED', messageFa });
          ack?.({ ok: false, error: messageFa });
          return;
        }
        const receiverId = String(payload?.receiverId ?? '').trim();
        const message = await deps.dmService.sendMessage(socket.data.dbUserId, receiverId, {
          content: payload?.content,
          stickerId: payload?.stickerId,
        });
        io.to(getUserRoomName(socket.data.dbUserId)).emit('dm:message_new', message);
        io.to(getUserRoomName(receiverId)).emit('dm:message_new', message);
        const monitorRoom = io.sockets.adapter.rooms.get(ADMIN_CHAT_MONITOR_ROOM);
        if (monitorRoom && monitorRoom.size > 0) {
          io.to(ADMIN_CHAT_MONITOR_ROOM).emit('admin:dm_message_new', {
            pairKey: message.pairKey,
            message,
            senderUsername: socket.data.username ?? 'بازیکن',
          });
        }
        ack?.({ ok: true, data: { message } });
      } catch (err) {
        if (err instanceof DmError) {
          socket.emit('dm:error', { code: err.code, messageFa: err.messageFa });
          ack?.({ ok: false, error: err.messageFa });
          return;
        }
        const code = err instanceof Error ? err.message : 'DM_SEND_FAILED';
        const messageFa = ERROR_MESSAGES_FA[code] ?? 'خطا در ارسال پیام خصوصی.';
        socket.emit('dm:error', { code, messageFa });
        ack?.({ ok: false, error: messageFa });
      }
    });

    socket.on('dm:mark_read', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId || !deps.dmService) {
          ack?.({ ok: false, error: ERROR_MESSAGES_FA.UNAUTHORIZED });
          return;
        }
        const friendUserId = String(payload?.friendUserId ?? '').trim();
        if (!friendUserId) {
          ack?.({ ok: false, error: 'INVALID_USER' });
          return;
        }
        const receipt = await deps.dmService.markAsRead(socket.data.dbUserId, friendUserId);
        if (receipt.updatedCount > 0) {
          io.to(getUserRoomName(friendUserId)).emit('dm:read_receipt', receipt);
        }
        ack?.({ ok: true, data: receipt });
      } catch (err) {
        console.error('[handlers] dm:mark_read failed:', err);
        ack?.({ ok: false, error: 'DM_READ_FAILED' });
      }
    });

    socket.on('dm:typing', async (payload) => {
      if (!socket.data.dbUserId) return;
      const friendUserId = String(payload?.friendUserId ?? '').trim();
      if (!friendUserId || friendUserId === socket.data.dbUserId) return;
      const typingRate = rateLimiter.checkEvent('dm:typing', socket.data.dbUserId);
      if (!typingRate.allowed) {
        rateLimiter.recordViolation({
          socketId: socket.id,
          userId: socket.data.dbUserId,
          username: socket.data.username ?? null,
          eventName: 'dm:typing',
          errorCode: typingRate.errorCode ?? 'RATE_LIMITED',
        });
        return;
      }
      if (deps.friendService) {
        const isFriend = await deps.friendService
          .areFriends(socket.data.dbUserId, friendUserId)
          .catch(() => false);
        if (!isFriend) return;
      }
      io.to(getUserRoomName(friendUserId)).emit('dm:typing', {
        fromUserId: socket.data.dbUserId,
        pairKey: buildDmPairKey(socket.data.dbUserId, friendUserId),
      });
    });

    socket.on('dm:report', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId || !deps.dmService || !deps.adminService) {
          ack?.({ ok: false, error: ERROR_MESSAGES_FA.UNAUTHORIZED });
          return;
        }
        const reportRate = rateLimiter.checkEvent('dm:report', socket.data.dbUserId);
        if (!reportRate.allowed) {
          rateLimiter.recordViolation({
            socketId: socket.id,
            userId: socket.data.dbUserId,
            username: socket.data.username ?? null,
            eventName: 'dm:report',
            errorCode: reportRate.errorCode ?? 'RATE_LIMITED',
          });
          ack?.({ ok: false, error: reportRate.messageFa ?? 'RATE_LIMITED' });
          return;
        }
        const messageId = String(payload?.messageId ?? '').trim();
        if (!messageId) {
          ack?.({ ok: false, error: 'گزارش نامعتبر است.' });
          return;
        }
        const realMessage = await deps.prisma.directMessage.findUnique({
          where: { id: messageId },
          select: { id: true, pairKey: true, senderId: true, receiverId: true, content: true },
        });
        if (
          !realMessage ||
          (realMessage.senderId !== socket.data.dbUserId &&
            realMessage.receiverId !== socket.data.dbUserId) ||
          realMessage.senderId === socket.data.dbUserId
        ) {
          ack?.({ ok: false, error: 'پیام مورد نظر برای گزارش معتبر نیست.' });
          return;
        }
        const verifiedReportedUserId = realMessage.senderId;
        const pairKey = realMessage.pairKey;
        const ctx = await deps.dmService.getContextMessagesAround(pairKey, messageId, 5);
        const created = await deps.adminService.createChatReport({
          channel: 'DM',
          roomId: pairKey,
          messageId,
          messageContent: ctx.reportedContent || realMessage.content,
          contextMessages: ctx.contextMessages,
          reporterUserId: socket.data.dbUserId,
          reportedUserId: verifiedReportedUserId,
          reason: payload?.reason ?? 'گزارش از چت خصوصی',
        });
        emitMonitor({ kind: 'report_new', report: created });
        ack?.({ ok: true, data: { reported: true } });
      } catch (err) {
        console.error('[handlers] dm:report failed:', err);
        ack?.({ ok: false, error: 'خطا در ثبت گزارش.' });
      }
    });

    socket.on('admin:chat_monitor_subscribe', async (payload, ack) => {
      if (!socket.data.dbUserId) {
        ack?.({ ok: false, error: 'UNAUTHORIZED' });
        return;
      }
      try {
        const user = await deps.prisma.user.findUnique({
          where: { id: socket.data.dbUserId },
          select: { isAdmin: true, username: true },
        });
        if (!user || !isUserAdmin(user)) {
          ack?.({ ok: false, error: 'FORBIDDEN' });
          return;
        }
        void socket.join(ADMIN_CHAT_MONITOR_ROOM);
        ack?.({ ok: true, data: { subscribed: true, clanId: payload?.clanId ?? null } });
      } catch {
        ack?.({ ok: false, error: 'ADMIN_CHECK_FAILED' });
      }
    });

    socket.on('admin:chat_monitor_unsubscribe', (ack) => {
      void socket.leave(ADMIN_CHAT_MONITOR_ROOM);
      ack?.({ ok: true, data: { subscribed: false } });
    });

    /** ارسال چالش مبارزه دوستانه (لول برابر ۵، بدون تغییر کاپ) */
    socket.on('friend:challenge_send', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId || !deps.friendService) {
          socket.emit('friend:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }

        const challengerDbUserId = socket.data.dbUserId;
        const targetDbUserId = payload?.targetUserId ?? '';

        if (!targetDbUserId || targetDbUserId === challengerDbUserId) {
          const code = 'FRIEND_CANNOT_CHALLENGE_SELF';
          socket.emit('friend:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }

        const challengeRate = rateLimiter.checkEvent('friend:challenge_send', challengerDbUserId, {
          targetKey: targetDbUserId,
        });
        if (!challengeRate.allowed) {
          rateLimiter.recordViolation({
            socketId: socket.id,
            userId: challengerDbUserId,
            username: socket.data.username ?? null,
            eventName: 'friend:challenge_send',
            errorCode: challengeRate.errorCode ?? 'RATE_LIMITED',
          });
          socket.emit('friend:error', {
            code: 'RATE_LIMITED',
            messageFa: challengeRate.messageFa ?? ERROR_MESSAGES_FA.RATE_LIMITED,
          });
          ack?.({ ok: false, error: 'RATE_LIMITED' });
          return;
        }

        const isFriend = await deps.friendService.areFriends(challengerDbUserId, targetDbUserId);
        if (!isFriend) {
          const code = 'FRIEND_NOT_FRIENDS';
          socket.emit('friend:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }

        const targetSockets = findConnectedSocketsByDbUserId(targetDbUserId);
        if (targetSockets.length === 0) {
          const code = 'FRIEND_OFFLINE';
          socket.emit('friend:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }
        const targetSocket = targetSockets[0]!;
        const challengerSockets = findConnectedSocketsByDbUserId(challengerDbUserId);

        const challengerBusy = Boolean(
          matchManager.getActiveMatchByUserId(socket.data.userId),
        );
        const targetBusy = Boolean(
          matchManager.getActiveMatchByUserId(targetSocket.data.userId),
        );
        if (challengerBusy || targetBusy) {
          const code = 'FRIEND_BUSY_IN_MATCH';
          socket.emit('friend:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }

        for (const existing of pendingChallenges.values()) {
          const samePair =
            (existing.challengerDbUserId === challengerDbUserId &&
              existing.targetDbUserId === targetDbUserId) ||
            (existing.challengerDbUserId === targetDbUserId &&
              existing.targetDbUserId === challengerDbUserId);
          if (samePair) {
            const code = 'FRIEND_CHALLENGE_ALREADY_PENDING';
            socket.emit('friend:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
            ack?.({ ok: false, error: code });
            return;
          }
        }

        const onlineIds = getOnlineUserIds();
        const presenceMap = realtimeSync.getPresenceMap();
        const [challengerDto, targetDto] = await Promise.all([
          deps.friendService.getFriendDTO(challengerDbUserId, onlineIds, presenceMap),
          deps.friendService.getFriendDTO(targetDbUserId, onlineIds, presenceMap),
        ]);
        if (!challengerDto || !targetDto) {
          const code = 'FRIEND_NOT_FRIENDS';
          socket.emit('friend:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }

        const challengeId = `fduel_${randomUUID().slice(0, 10)}`;
        const expiresAt = Date.now() + FRIENDLY_CHALLENGE_TIMEOUT_MS;
        const timer = setTimeout(() => {
          clearPendingChallenge(
            challengeId,
            'expired',
            undefined,
            'مهلت پاسخ به چالش دوستانه به پایان رسید.',
          );
        }, FRIENDLY_CHALLENGE_TIMEOUT_MS);

        pendingChallenges.set(challengeId, {
          challengeId,
          challengerDbUserId,
          challengerSocketId: socket.id,
          targetDbUserId,
          targetSocketId: targetSocket.id,
          challenger: challengerDto,
          expiresAt,
          timer,
        });

        const targetRoom = getUserRoomName(targetDbUserId);
        const challengerRoom = getUserRoomName(challengerDbUserId);
        for (const s of targetSockets) {
          void s.join(targetRoom);
        }
        for (const s of challengerSockets) {
          void s.join(challengerRoom);
        }

        const remainingMs = Math.max(1000, expiresAt - Date.now());
        realtimeSync.emitToUser(targetDbUserId, 'friend:challenge_received', {
          challengeId,
          challenger: challengerDto,
          expiresAt,
          timeoutMs: FRIENDLY_CHALLENGE_TIMEOUT_MS,
          remainingMs,
        });
        realtimeSync.emitToUser(challengerDbUserId, 'friend:challenge_sent', {
          challengeId,
          target: targetDto,
          expiresAt,
          timeoutMs: FRIENDLY_CHALLENGE_TIMEOUT_MS,
          remainingMs,
        });

        ack?.({ ok: true, data: { challengeId, expiresAt } });
      } catch (err) {
        const code = err instanceof Error ? err.message : 'FRIEND_CHALLENGE_FAILED';
        socket.emit('friend:error', {
          code,
          messageFa: ERROR_MESSAGES_FA[code] ?? 'خطا در ارسال چالش دوستانه.',
        });
        ack?.({ ok: false, error: code });
      }
    });

    /** پذیرش چالش دوستانه و شروع نبرد با لول برابر ۵ */
    socket.on('friend:challenge_accept', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId) {
          socket.emit('friend:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }

        const maintenance = await checkMaintenanceBlock(socket);
        if (maintenance.blocked) {
          socket.emit('friend:error', {
            code: 'MAINTENANCE_MODE',
            messageFa: maintenance.messageFa ?? 'سرور در حال به‌روزرسانی است.',
          });
          ack?.({ ok: false, error: 'MAINTENANCE_MODE' });
          return;
        }

        const challengeId = payload?.challengeId ?? '';
        const challenge = pendingChallenges.get(challengeId);
        if (!challenge || challenge.expiresAt <= Date.now()) {
          if (challenge) {
            clearPendingChallenge(
              challengeId,
              'expired',
              undefined,
              'مهلت پاسخ به چالش دوستانه به پایان رسید.',
            );
          }
          const code = 'FRIEND_CHALLENGE_NOT_FOUND';
          socket.emit('friend:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }

        if (challenge.targetDbUserId !== socket.data.dbUserId) {
          const code = 'FRIEND_PERMISSION_DENIED';
          socket.emit('friend:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }

        const challengerSocket = findSocketByDbUserId(challenge.challengerDbUserId);
        if (!challengerSocket) {
          clearPendingChallenge(
            challengeId,
            'cancelled',
            challenge.challengerDbUserId,
            'دوست شما آفلاین شد.',
          );
          const code = 'FRIEND_OFFLINE';
          socket.emit('friend:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }

        if (
          matchManager.getActiveMatchByUserId(socket.data.userId) ||
          matchManager.getActiveMatchByUserId(challengerSocket.data.userId)
        ) {
          clearPendingChallenge(
            challengeId,
            'cancelled',
            undefined,
            'یکی از بازیکنان وارد مبارزه دیگری شد.',
          );
          const code = 'FRIEND_BUSY_IN_MATCH';
          socket.emit('friend:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }

        clearPendingChallenge(challengeId, 'accepted', socket.data.dbUserId);
        matchmaking.cancel(challengerSocket.id);
        matchmaking.cancel(socket.id);
        matchmaking.cancelByUserId(challenge.challengerDbUserId);
        matchmaking.cancelByUserId(socket.data.dbUserId);
        tournamentMatchmaking.cancel(challengerSocket.id);
        tournamentMatchmaking.cancel(socket.id);
        tournamentMatchmaking.cancelByUserId(challenge.challengerDbUserId);
        tournamentMatchmaking.cancelByUserId(socket.data.dbUserId);

        const [p1Info, p2Info] = await Promise.all([
          loadAuthorizedTeam(challengerSocket),
          loadAuthorizedTeam(socket),
        ]);

        const { match } = matchManager.createFriendlyMatch(
          {
            socketId: challengerSocket.id,
            meta: {
              dbUserId: p1Info.dbUserId,
              userId: challengerSocket.data.userId,
              username: p1Info.username,
              trophies: p1Info.trophies,
              avatarHeroId: p1Info.avatarHeroId ?? null,
              frameId: p1Info.frameId,
              collectorAvatarId: p1Info.collectorAvatarId ?? null,
              bannerId: p1Info.bannerId,
              titleId: p1Info.titleId,
              finisherVfxId: p1Info.finisherVfxId,
              arenaThemeId: p1Info.arenaThemeId,
            },
            team: p1Info.team,
          },
          {
            socketId: socket.id,
            meta: {
              dbUserId: p2Info.dbUserId,
              userId: socket.data.userId,
              username: p2Info.username,
              trophies: p2Info.trophies,
              avatarHeroId: p2Info.avatarHeroId ?? null,
              frameId: p2Info.frameId,
              collectorAvatarId: p2Info.collectorAvatarId ?? null,
              bannerId: p2Info.bannerId,
              titleId: p2Info.titleId,
              finisherVfxId: p2Info.finisherVfxId,
              arenaThemeId: p2Info.arenaThemeId,
            },
            team: p2Info.team,
          },
        );

        // عضو کردن تمام سوکت‌های فعال هر دو بازیکن در اتاق مسابقه و ارسال وضعیت شروع برای هم‌زمانی ورود به آرنا
        const p1Sockets = p1Info.dbUserId ? findConnectedSocketsByDbUserId(p1Info.dbUserId) : [];
        const p2Sockets = p2Info.dbUserId ? findConnectedSocketsByDbUserId(p2Info.dbUserId) : [];
        const p1Targets = p1Sockets.length > 0 ? p1Sockets : [challengerSocket];
        const p2Targets = p2Sockets.length > 0 ? p2Sockets : [socket];

        for (const s of p1Targets) {
          emitMatchStateToSocket(s, match, 'p1');
        }
        for (const s of p2Targets) {
          emitMatchStateToSocket(s, match, 'p2');
        }
        if (p1Info.dbUserId) {
          void realtimeSync.setUserInMatch(p1Info.dbUserId, true);
        }
        if (p2Info.dbUserId) {
          void realtimeSync.setUserInMatch(p2Info.dbUserId, true);
        }
        ack?.({ ok: true, data: { matchId: match.matchId } });
      } catch (err) {
        const code = err instanceof Error ? err.message : 'FRIEND_ACCEPT_FAILED';
        socket.emit('friend:error', {
          code,
          messageFa: ERROR_MESSAGES_FA[code] ?? 'خطا در شروع نبرد دوستانه.',
        });
        ack?.({ ok: false, error: code });
      }
    });

    /** رد چالش دوستانه */
    socket.on('friend:challenge_decline', (payload, ack) => {
      const challengeId = payload?.challengeId ?? '';
      const challenge = pendingChallenges.get(challengeId);
      if (!challenge) {
        ack?.({ ok: false, error: 'FRIEND_CHALLENGE_NOT_FOUND' });
        return;
      }
      if (challenge.targetDbUserId !== socket.data.dbUserId) {
        ack?.({ ok: false, error: 'FRIEND_PERMISSION_DENIED' });
        return;
      }
      clearPendingChallenge(
        challengeId,
        'declined',
        socket.data.dbUserId,
        'دوست شما چالش دوستانه را رد کرد.',
      );
      ack?.({ ok: true });
    });

    /** لغو چالش دوستانه ارسال‌شده */
    socket.on('friend:challenge_cancel', (payload, ack) => {
      const challengeId = payload?.challengeId ?? '';
      const challenge = pendingChallenges.get(challengeId);
      if (!challenge) {
        ack?.({ ok: false, error: 'FRIEND_CHALLENGE_NOT_FOUND' });
        return;
      }
      if (challenge.challengerDbUserId !== socket.data.dbUserId) {
        ack?.({ ok: false, error: 'FRIEND_PERMISSION_DENIED' });
        return;
      }
      clearPendingChallenge(
        challengeId,
        'cancelled',
        socket.data.dbUserId,
        'چالش دوستانه لغو شد.',
      );
      ack?.({ ok: true });
    });

    /** ورود به صف اختصاصی تورنمنت هفتگی (لول برابر ۵) */
    socket.on('tournament:join_queue', async (ack) => {
      try {
        if (!socket.data.dbUserId || !deps.tournamentService) {
          socket.emit('tournament:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED ?? 'لطفاً ابتدا وارد حساب خود شوید.',
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }

        const tournFindRate = rateLimiter.checkEvent('tournament:find', socket.data.dbUserId);
        if (!tournFindRate.allowed) {
          rateLimiter.recordViolation({
            socketId: socket.id,
            userId: socket.data.dbUserId,
            username: socket.data.username ?? null,
            eventName: 'tournament:join_queue',
            errorCode: tournFindRate.errorCode ?? 'RATE_LIMITED',
          });
          socket.emit('tournament:error', {
            code: 'RATE_LIMITED',
            messageFa: tournFindRate.messageFa ?? ERROR_MESSAGES_FA.RATE_LIMITED,
          });
          ack?.({ ok: false, error: 'RATE_LIMITED' });
          return;
        }

        if (matchManager.getActiveMatchByUserId(socket.data.userId)) {
          const code = 'TOURNAMENT_BUSY_IN_MATCH';
          socket.emit('tournament:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }

        const maintenance = await checkMaintenanceBlock(socket);
        if (maintenance.blocked) {
          socket.emit('tournament:error', {
            code: 'MAINTENANCE_MODE',
            messageFa: maintenance.messageFa ?? 'سرور در حال به‌روزرسانی است.',
          });
          ack?.({ ok: false, error: 'MAINTENANCE_MODE' });
          return;
        }

        const active = await deps.tournamentService.getActiveEntryForUser(socket.data.dbUserId);
        if (!active) {
          const code = 'TOURNAMENT_NOT_ENTERED';
          socket.emit('tournament:error', { code, messageFa: ERROR_MESSAGES_FA[code] });
          ack?.({ ok: false, error: code });
          return;
        }

        matchmaking.cancel(socket.id);
        const userInfo = await loadAuthorizedTeam(socket);

        socket.emit('tournament:queue_status', {
          status: 'searching',
          waitSeconds: 0,
          messageFa: 'در حال جستجوی حریف تورنمنت (سطح برابر ۵)...',
        });

        tournamentMatchmaking.enqueue({
          socketId: socket.id,
          dbUserId: userInfo.dbUserId!,
          userId: socket.data.userId,
          username: userInfo.username,
          trophies: userInfo.trophies,
          team: userInfo.team,
          currentWins: active.entry.currentWins,
          clientIp: resolveSocketClientIp(socket),
        });

        ack?.({ ok: true, data: { queued: true } });
      } catch (err) {
        const code = err instanceof Error ? err.message : 'TOURNAMENT_QUEUE_FAILED';
        socket.emit('tournament:error', {
          code,
          messageFa: ERROR_MESSAGES_FA[code] ?? 'خطا در ورود به صف تورنمنت.',
        });
        ack?.({ ok: false, error: code });
      }
    });

    /** لغو صف تورنمنت */
    socket.on('tournament:leave_queue', (ack) => {
      tournamentMatchmaking.cancel(socket.id);
      socket.emit('tournament:queue_status', {
        status: 'cancelled',
        messageFa: 'جستجوی تورنمنت لغو شد.',
      });
      ack?.({ ok: true });
    });

    socket.on('disconnect', () => {
      const hasOtherSocket = socket.data.dbUserId
        ? [...io.sockets.sockets.values()].some(
            (s) => s.id !== socket.id && s.connected && s.data.dbUserId === socket.data.dbUserId,
          )
        : false;
      if (socket.data.dbUserId && !hasOtherSocket) {
        for (const ch of [...pendingChallenges.values()]) {
          if (
            ch.challengerDbUserId === socket.data.dbUserId ||
            ch.targetDbUserId === socket.data.dbUserId
          ) {
            clearPendingChallenge(
              ch.challengeId,
              'cancelled',
              socket.data.dbUserId,
              'یکی از بازیکنان آفلاین شد.',
            );
          }
        }
      }
      matchmaking.cancel(socket.id);
      tournamentMatchmaking.cancel(socket.id);
      matchManager.handleDisconnect(socket.id);
      rateLimiter.cleanupSocket(socket.id);
      if (socket.data.dbUserId) {
        if (!hasOtherSocket) {
          globalChatService.leaveRoom(socket.data.dbUserId);
        }
        void realtimeSync.unregisterSocket(socket.data.dbUserId, socket.id);
      }
    });
  });

  const clanBridge: ClanSocketBridge = {
    syncUserClanRoom: (dbUserId, newClanId) => {
      for (const s of io.sockets.sockets.values()) {
        if (s.data.dbUserId !== dbUserId) continue;
        if (s.data.clanId && s.data.clanId !== newClanId) {
          s.leave(getClanRoomName(s.data.clanId));
        }
        s.data.clanId = newClanId ?? undefined;
        if (newClanId) {
          s.join(getClanRoomName(newClanId));
        }
      }
    },
    emitClanMessage: (clanId, message) => {
      io.to(getClanRoomName(clanId)).emit('clan:message_new', message);
    },
    emitClanMemberUpdated: (clanId, payload) => {
      io.to(getClanRoomName(clanId)).emit('clan:member_updated', payload);
    },
  };

  const friendBridge: FriendSocketBridge = {
    getOnlineUserIds,
  };

  const adminBridge: AdminSocketBridge = {
    broadcastAnnouncement: (message, updatedAt) => {
      io.emit('system:announcement', { message, updatedAt });
    },
    kickUser: (dbUserId, reason, messageFa) => {
      for (const s of io.sockets.sockets.values()) {
        if (s.data.dbUserId !== dbUserId) continue;
        matchmaking.cancel(s.id);
        tournamentMatchmaking.cancel(s.id);
        s.emit('system:kicked', { reason, messageFa });
        s.disconnect(true);
      }
    },
    emitGlobalMessageDeleted: (roomId, messageId) => {
      io.to(roomId).emit('global_chat:message_deleted', { roomId, messageId });
      emitMonitor({ kind: 'global_deleted', roomId, messageId });
    },
    emitGlobalMessageToRoom: (roomId, message) => {
      io.to(roomId).emit('global_chat:message_new', message);
    },
    emitGlobalRoomUpdated: (room) => {
      io.to(room.roomId).emit('global_chat:room_updated', { room });
      emitMonitor({ kind: 'global_room_updated', room });
    },
    emitClanMessageDeleted: (clanId, messageId) => {
      io.to(getClanRoomName(clanId)).emit('clan:message_deleted', { clanId, messageId });
      emitMonitor({ kind: 'clan_deleted', clanId, messageId });
    },
    emitAdminChatMonitorEvent: (event) => {
      emitMonitor(event);
    },
    emitDmMessageDeleted: (pairKey, messageId, senderId, receiverId) => {
      io.to(getUserRoomName(senderId)).emit('dm:message_deleted', { pairKey, messageId });
      io.to(getUserRoomName(receiverId)).emit('dm:message_deleted', { pairKey, messageId });
    },
    emitUserWarning: (dbUserId, payload) => {
      io.to(getUserRoomName(dbUserId)).emit('system:warning', payload);
    },
    emitMaintenanceCountdown: (scheduledAt, messageFa) => {
      io.emit('system:maintenance_countdown', { scheduledAt, messageFa });
    },
    emitGiftAvailable: (gift) => {
      io.emit('system:gift_available', gift);
    },
    emitClanPinnedUpdated: (clanId, pinnedMessage, pinnedByUsername) => {
      io.to(getClanRoomName(clanId)).emit('clan:pinned_updated', {
        clanId,
        pinnedMessage,
        pinnedByUsername,
      });
    },
    getSocketCount: () => io.sockets.sockets.size,
    getRateLimitViolations: (limit = 50) => rateLimiter.getRecentViolations(limit),
    getLeaverOffenders: () => leaverPenaltyService.getActiveOffendersSnapshot(),
    getLeaverStatus: (userId) => leaverPenaltyService.getLockoutStatus(userId),
    clearLeaverLockout: (userId) => {
      leaverPenaltyService.clearUserPenalties(userId);
      io.to(getUserRoomName(userId)).emit('match:error', {
        code: 'LEAVER_LOCKOUT_CLEARED',
        messageFa: 'قفل صف نبرد شما توسط مدیریت برداشته شد.',
        lockoutUntil: 0,
        retryAfterSec: 0,
      });
    },
    forceEndMatch: (matchId, reasonFa) => {
      const ended = matchManager.forceEndMatchByAdmin(matchId);
      if (!ended) return false;
      const msg = reasonFa?.trim() || 'این نبرد توسط مدیریت سرور متوقف شد. جریمه‌ای برای شما ثبت نشده است.';
      for (const sideDbUserId of [ended.p1DbUserId, ended.p2DbUserId]) {
        if (!sideDbUserId) continue;
        void realtimeSync.setUserInMatch(sideDbUserId, false);
        io.to(getUserRoomName(sideDbUserId)).emit('match:error', {
          code: 'MATCH_FORCE_ENDED',
          messageFa: msg,
        });
      }
      for (const sid of [ended.p1SocketId, ended.p2SocketId]) {
        if (!sid) continue;
        const s = io.sockets.sockets.get(sid);
        if (s) {
          s.data.matchId = undefined;
          s.data.side = undefined;
          void s.leave(matchId);
        }
      }
      return true;
    },
  };

  return {
    matchManager,
    matchmaking,
    tournamentMatchmaking,
    rateLimiter,
    leaverPenaltyService,
    clanBridge,
    friendBridge,
    adminBridge,
  };
}
