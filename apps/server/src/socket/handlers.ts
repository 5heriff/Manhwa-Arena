import { randomUUID } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import {
  EMOTE_COOLDOWN_MS,
  PVE_STAGE_BY_NUMBER,
  SEASON_PASS_CATALOG,
  type ClientToServerEvents,
  type EmoteId,
  type InterServerEvents,
  type ServerToClientEvents,
  type SocketData,
  type TeamMemberSelection,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import type { IAuthProvider } from '../adapters/auth/IAuthProvider.js';
import type { BattlePassService } from '../services/BattlePassService.js';
import type { EconomyService } from '../services/EconomyService.js';
import type { QuestService } from '../services/QuestService.js';
import { MatchManager, type MatchRecord } from '../services/MatchManager.js';
import { MatchmakingService } from '../services/Matchmaking.js';
import type { RedisService } from '../services/redis.js';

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
};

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
  redis?: RedisService;
}

export function registerSocketHandlers(
  io: ArenaServer,
  deps: SocketHandlerDeps,
): { matchManager: MatchManager; matchmaking: MatchmakingService } {
  const emoteCooldowns = new Map<string, number>();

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

    socket.emit('match:state', {
      matchId: match.matchId,
      yourSide,
      state: match.state,
      turnDeadline: match.turnDeadline,
      isBotMatch: match.isBotMatch,
      matchMode: match.mode,
      pveStage: match.pveStage,
      reconnected: options?.reconnected,
      playerName: match.participants[yourSide].username,
      playerTrophies: match.participants[yourSide].trophies,
      opponentName: match.participants[enemySide].username,
      opponentTrophies: match.participants[enemySide].trophies,
    });
  };

  const emitMatchStart = (socketId: string, match: MatchRecord, yourSide: 'p1' | 'p2') => {
    const socket = io.sockets.sockets.get(socketId);
    if (!socket) return;
    emitMatchStateToSocket(socket, match, yourSide);
  };

  const matchManager = new MatchManager({
    onEvents: (matchId, events, state, turnDeadline) => {
      if (!matchManager.getMatch(matchId)) return;
      io.to(matchId).emit('match:events', {
        matchId,
        events,
        state,
        turnDeadline,
      });
    },
    onMatchEnded: async (match) => {
      if (!match.state.winner) return;
      try {
        const rewards = await deps.economyService.recordMatchResult({
          matchId: match.matchId,
          mode: match.mode,
          winnerSide: match.state.winner,
          turns: match.state.turn,
          pveStage: match.pveStage,
          p1UserId: match.participants.p1.dbUserId,
          p2UserId: match.participants.p2.dbUserId,
          p1Name: match.participants.p1.username,
          p2Name: match.participants.p2.username,
        });

        if (rewards.p1Reward && match.playerSockets.p1) {
          io.to(match.playerSockets.p1).emit('match:reward', rewards.p1Reward);
        }
        if (rewards.p2Reward && match.playerSockets.p2) {
          io.to(match.playerSockets.p2).emit('match:reward', rewards.p2Reward);
        }

        const isRankedMode = match.mode === 'pvp' || match.mode === 'bot';
        for (const side of ['p1', 'p2'] as const) {
          const dbUserId = match.participants[side].dbUserId;
          if (!dbUserId) continue;
          const won = match.state.winner === side;

          if (deps.questService) {
            await deps.questService.recordMatchStats(dbUserId, {
              won,
              mode: match.mode,
              ultimatesCast: match.stats[side].ultimatesCast,
              damageDealt: match.stats[side].damageDealt,
            });
          }

          if (deps.battlePassService && isRankedMode) {
            const xpGain = won ? SEASON_PASS_CATALOG.pvpWinXp : SEASON_PASS_CATALOG.pvpLossXp;
            await deps.battlePassService.addXp(dbUserId, xpGain);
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
        const { match } = matchManager.createPvpMatch(
          {
            socketId: p1.socketId,
            meta: {
              dbUserId: p1.dbUserId,
              userId: p1.userId,
              username: p1.username,
              trophies: p1.trophies,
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
            },
            team: p2.team,
          },
        );
        emitMatchStart(p1.socketId, match, 'p1');
        emitMatchStart(p2.socketId, match, 'p2');
      },
      onBotMatched: (player, bot) => {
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
            },
            botName: bot.username,
            botTrophies: bot.trophies,
          },
        );
        emitMatchStart(player.socketId, match, 'p1');
      },
    },
    { redis: deps.redis },
  );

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
            select: { id: true, externalId: true, username: true, trophies: true },
          });
          if (user) {
            socket.data.dbUserId = user.id;
            socket.data.externalId = user.externalId;
            socket.data.username = user.username;
            socket.data.trophies = user.trophies;
            socket.data.userId = user.externalId;
          }
        }
      }
      if (!socket.data.userId) {
        socket.data.userId = `guest_${randomUUID().slice(0, 6)}`;
      }
      next();
    } catch {
      next();
    }
  });

  const loadAuthorizedTeam = async (
    socket: ArenaSocket,
    fallbackTeam?: TeamMemberSelection[],
  ): Promise<{
    dbUserId?: string;
    username: string;
    trophies: number;
    totalMatchesPlayed: number;
    pveMaxStageUnlocked: number;
    team: TeamMemberSelection[];
  }> => {
    if (!socket.data.dbUserId) {
      return {
        username: socket.data.username ?? 'مهمان',
        trophies: 0,
        totalMatchesPlayed: 0,
        pveMaxStageUnlocked: 1,
        team: fallbackTeam ?? [],
      };
    }

    const profile = await deps.economyService.getUserProfile(socket.data.dbUserId);
    const charById = new Map(profile.characters.map((c) => [c.characterId, c]));
    const serverDeck: TeamMemberSelection[] = profile.deck.map((id) => ({
      characterId: id,
      level: charById.get(id)?.level ?? 1,
    }));

    socket.data.username = profile.username;
    socket.data.trophies = profile.trophies;

    return {
      dbUserId: profile.id,
      username: profile.username,
      trophies: profile.trophies,
      totalMatchesPlayed: profile.totalMatchesPlayed,
      pveMaxStageUnlocked: profile.pveMaxStageUnlocked,
      team: serverDeck.length === 3 ? serverDeck : (fallbackTeam ?? []),
    };
  };

  io.on('connection', (socket: ArenaSocket) => {
    // بازیابی خودکار اتصال (Auto-Reconnect) در صورت وجود مسابقه فعال برای userId
    const reconnected = matchManager.reconnectPlayer(socket.data.userId, socket.id);
    if (reconnected) {
      emitMatchStateToSocket(socket, reconnected.match, reconnected.side, {
        reconnected: true,
      });
    }
    /** ورود به صف مچ‌میکینگ PvP (۷۰٪ کاپ + ۳۰٪ مجموع لول تیم، فالبک ۱۰ ثانیه‌ای به ربات فارسی) */
    socket.on('match:find', async (payload, ack) => {
      try {
        if (!socket.data.dbUserId) {
          socket.emit('match:error', {
            code: 'UNAUTHORIZED',
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED,
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
          return;
        }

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
        matchmaking.cancel(socket.id);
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
            messageFa: ERROR_MESSAGES_FA.UNAUTHORIZED,
          });
          ack?.({ ok: false, error: 'UNAUTHORIZED' });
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

    /** ارسال ایموت و کری‌خوانی با کول‌داون ۳ ثانیه‌ای برای جلوگیری از اسپم */
    socket.on('match:emote', (payload) => {
      const side = socket.data.side;
      if (!payload?.matchId || !side || socket.data.matchId !== payload.matchId) return;
      if (!VALID_EMOTE_IDS.has(payload.emoteId)) return;

      const now = Date.now();
      const cooldownKey = `${payload.matchId}:${side}`;
      const lastSentAt = emoteCooldowns.get(cooldownKey) ?? 0;
      if (now - lastSentAt < EMOTE_COOLDOWN_MS) return;

      emoteCooldowns.set(cooldownKey, now);

      io.to(payload.matchId).emit('match:emote', {
        matchId: payload.matchId,
        side,
        emoteId: payload.emoteId,
        timestamp: now,
      });
    });

    /** خروج از مسابقه (بستن فوری اتاق تمرینی و پاک‌سازی کامل تایمرها) */
    socket.on('match:leave', (payload, ack) => {
      matchmaking.cancel(socket.id);
      const targetMatchId = payload?.matchId ?? socket.data.matchId;
      matchManager.handlePlayerLeave(socket.id, targetMatchId);

      if (targetMatchId) {
        socket.leave(targetMatchId);
      }
      if (socket.data.matchId === targetMatchId || !payload?.matchId) {
        socket.data.matchId = undefined;
        socket.data.side = undefined;
      }

      ack?.({ ok: true });
    });

    socket.on('disconnect', () => {
      matchmaking.cancel(socket.id);
      matchManager.handleDisconnect(socket.id);
    });
  });

  return { matchManager, matchmaking };
}
