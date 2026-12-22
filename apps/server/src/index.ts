import { resolve } from 'node:path';
import dotenv from 'dotenv';

// بارگذاری .env از ریشه مونوریپو (و fallback به پوشه جاری)
dotenv.config({ path: resolve(process.cwd(), '../../.env') });
dotenv.config();

import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  InterServerEvents,
  ServerToClientEvents,
  SocketData,
} from '@manhwa-arena/shared';
import { MockAdProvider } from './adapters/ads/index.js';
import { MockAuthProvider } from './adapters/auth/index.js';
import { MockWalletProvider } from './adapters/wallet/index.js';
import { registerApiRoutes } from './routes/api.js';
import { AdRewardService } from './services/AdRewardService.js';
import { AdminService } from './services/AdminService.js';
import { BattlePassService } from './services/BattlePassService.js';
import { ClanService } from './services/ClanService.js';
import { DirectMessageService } from './services/DirectMessageService.js';
import { EconomyService } from './services/EconomyService.js';
import { FriendService } from './services/FriendService.js';
import { GlobalChatService } from './services/GlobalChatService.js';
import { LeagueService } from './services/LeagueService.js';
import { ProfileService } from './services/ProfileService.js';
import { QuestService } from './services/QuestService.js';
import { RealtimeSyncService } from './services/RealtimeSyncService.js';
import { ShopService } from './services/ShopService.js';
import { TournamentService } from './services/TournamentService.js';
import { disconnectPrisma, prisma } from './services/prisma.js';
import { redisService } from './services/redis.js';
import { registerSocketHandlers } from './socket/handlers.js';
import { defaultProfanityFilter } from './utils/ProfanityFilter.js';

const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? '0.0.0.0';
const NODE_ENV = process.env.NODE_ENV ?? 'development';
const IS_PRODUCTION = NODE_ENV === 'production';
const IS_TEST = NODE_ENV === 'test';
const RAW_CORS_ORIGIN = (process.env.CORS_ORIGIN ?? process.env.CLIENT_ORIGIN ?? '').trim();
const EXPLICIT_CORS_ORIGINS =
  RAW_CORS_ORIGIN && RAW_CORS_ORIGIN !== '*'
    ? RAW_CORS_ORIGIN.split(',')
        .map((o) => o.trim())
        .filter((o) => o.length > 0 && o !== '*')
    : [];

const TUNNEL_ORIGIN_PATTERNS = [
  /^https?:\/\/([a-z0-9-]+\.)*pinggy\.net$/i,
  /^https?:\/\/([a-z0-9-]+\.)*pinggy-free\.link$/i,
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i,
];

function isAllowedOrigin(origin: string | undefined, callback: (err: Error | null, allow: boolean) => void) {
  // درخواست‌های بدون هدر Origin (مثل healthcheck یا تماس سرور-به-سرور)
  if (!origin) {
    callback(null, true);
    return;
  }

  if (IS_PRODUCTION) {
    // در پروداکشن فقط دامنه‌های دقیق تعریف‌شده در CORS_ORIGIN مجازند (هرگز '*' یا تانل‌ها با credentials)
    callback(null, EXPLICIT_CORS_ORIGINS.includes(origin));
    return;
  }

  if (RAW_CORS_ORIGIN === '*' || RAW_CORS_ORIGIN === '') {
    callback(null, true);
    return;
  }

  if (
    EXPLICIT_CORS_ORIGINS.includes(origin) ||
    TUNNEL_ORIGIN_PATTERNS.some((pattern) => pattern.test(origin))
  ) {
    callback(null, true);
    return;
  }
  callback(null, false);
}

async function bootstrap() {
  const app = Fastify({ logger: true, bodyLimit: 64 * 1024 });

  if (IS_PRODUCTION && (!RAW_CORS_ORIGIN || RAW_CORS_ORIGIN === '*')) {
    app.log.warn(
      '[SECURITY] CORS_ORIGIN is empty or "*" in production. Wildcard CORS with credentials is disabled; only requests without an Origin header or explicit domains in CORS_ORIGIN will be allowed.',
    );
  }

  await app.register(cors, {
    origin: isAllowedOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  // آداپتورهای جداشده برای جایگزینی آینده با Kronko
  const authProvider = new MockAuthProvider();

  await app.register(rateLimit, {
    global: true,
    max: IS_TEST ? 100_000 : 120,
    timeWindow: '1 minute',
    keyGenerator: async (request) => {
      const authHeader = request.headers.authorization;
      if (authHeader?.startsWith('Bearer ')) {
        const token = authHeader.slice(7).trim();
        if (token) {
          try {
            const identity = await authProvider.verifyToken(token);
            if (identity?.externalUserId) {
              return `user:${identity.externalUserId}`;
            }
          } catch {
            // fallback به IP در صورت نامعتبر بودن توکن
          }
        }
      }
      return `ip:${request.ip}`;
    },
    errorResponseBuilder: () => ({
      ok: false,
      error: 'RATE_LIMITED',
      messageFa: 'تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً چند ثانیه صبر کنید.',
    }),
  });
  const walletProvider = new MockWalletProvider(prisma);
  const adProvider = new MockAdProvider({ durationSec: 5 });
  const economyService = new EconomyService(prisma, walletProvider);
  const leagueService = new LeagueService(prisma, walletProvider, economyService);
  const battlePassService = new BattlePassService(prisma, walletProvider, economyService);
  const questService = new QuestService(prisma, walletProvider, battlePassService, economyService);
  const shopService = new ShopService(prisma, walletProvider, economyService);
  const adRewardService = new AdRewardService(prisma, adProvider, walletProvider, economyService);
  const clanService = new ClanService(prisma, walletProvider, battlePassService);
  const globalChatService = new GlobalChatService(prisma);
  const friendService = new FriendService(prisma);
  const dmService = new DirectMessageService(prisma, friendService);
  const realtimeSync = new RealtimeSyncService({ friendService });
  const profileService = new ProfileService(prisma, realtimeSync);
  const tournamentService = new TournamentService(prisma, walletProvider, battlePassService);
  const adminService = new AdminService(prisma, walletProvider);

  // بارگذاری زنده کلمات سفارشی فیلتر از SystemConfig هنگام راه‌اندازی سرور
  try {
    const filterWords = await adminService.getFilterWords();
    defaultProfanityFilter.setCustomOverrides(
      filterWords.customBlockedWords,
      filterWords.customAllowedWords,
    );
  } catch (err) {
    app.log.warn({ err }, 'Failed to load custom profanity filter overrides on startup');
  }

  economyService.setOnCharacterUpgraded(async (userId) => {
    await questService.recordCardUpgrade(userId);
    realtimeSync.notifyQuestsSync(userId, 'card_upgraded');
  });

  redisService.connect();

  app.get('/health', async () => ({
    status: 'ok',
    service: 'manhwa-arena-server',
    redisConnected: redisService.isConnected(),
    timestamp: Date.now(),
  }));

  let clanBridgeRef: ReturnType<typeof registerSocketHandlers>['clanBridge'] | undefined;
  let friendBridgeRef: ReturnType<typeof registerSocketHandlers>['friendBridge'] | undefined;
  let adminBridgeRef: ReturnType<typeof registerSocketHandlers>['adminBridge'] | undefined;
  let matchManagerRef: ReturnType<typeof registerSocketHandlers>['matchManager'] | undefined;

  adminService.setHooks({
    getOnlineUserCount: () => friendBridgeRef?.getOnlineUserIds().size ?? 0,
    getActiveMatchCount: () => matchManagerRef?.getActiveMatchCount() ?? 0,
    onAnnouncementChanged: (message, updatedAt) => {
      adminBridgeRef?.broadcastAnnouncement(message, updatedAt);
    },
    onUserBanned: (userId, banReason) => {
      adminBridgeRef?.kickUser(
        userId,
        'BANNED',
        banReason?.trim()
          ? `حساب کاربری شما مسدود شده است. دلیل: ${banReason.trim()}`
          : 'حساب کاربری شما توسط مدیریت مسدود شده است.',
      );
    },
    onMaintenanceCountdown: (scheduledAt, messageFa) => {
      adminBridgeRef?.emitMaintenanceCountdown?.(scheduledAt, messageFa);
    },
    onGiftAvailable: (gift) => {
      adminBridgeRef?.emitGiftAvailable?.(gift);
    },
    onUserWarning: (userId, payload) => {
      adminBridgeRef?.emitUserWarning?.(userId, payload);
    },
    onProfileSync: (userId, reason) => {
      realtimeSync.notifyProfileSync(userId, reason);
    },
    onClearLeaverLockout: (userId) => {
      adminBridgeRef?.clearLeaverLockout?.(userId);
    },
    onClanPinnedUpdated: (clanId, pinnedMessage, pinnedByUsername) => {
      adminBridgeRef?.emitClanPinnedUpdated?.(clanId, pinnedMessage, pinnedByUsername);
    },
    onClanMemberUpdated: (clanId, reason, userId) => {
      clanBridgeRef?.emitClanMemberUpdated(clanId, { clanId, reason, userId });
    },
    onClanDisbanded: (_clanId, memberUserIds) => {
      for (const uid of memberUserIds) {
        clanBridgeRef?.syncUserClanRoom(uid, null);
        realtimeSync.notifyClanSync(uid, 'kicked');
      }
    },
  });

  // بازیابی شمارش معکوس تعمیرات نرم در صورت ری‌استارت سرور
  void adminService.restoreScheduledMaintenanceOnStartup().catch((err) => {
    app.log.warn({ err }, 'Failed to restore scheduled maintenance timer on startup');
  });

  await registerApiRoutes(app, {
    prisma,
    authProvider,
    economyService,
    leagueService,
    questService,
    battlePassService,
    shopService,
    adRewardService,
    clanService,
    friendService,
    dmService,
    globalChatService,
    profileService,
    tournamentService,
    adminService,
    realtimeSync,
    getClanBridge: () => clanBridgeRef,
    getAdminBridge: () => adminBridgeRef,
    getMatchManager: () => matchManagerRef,
    getRedisStatus: () =>
      !process.env.REDIS_URL ? 'disabled' : redisService.isConnected() ? 'connected' : 'disconnected',
    getOnlineUserIds: () => realtimeSync.getOnlineUserIds(),
  });

  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >(app.server, {
    cors: {
      origin: isAllowedOrigin,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  const { matchManager, matchmaking, tournamentMatchmaking, rateLimiter, leaverPenaltyService, clanBridge, friendBridge, adminBridge } =
    registerSocketHandlers(io, {
      prisma,
      authProvider,
      economyService,
      questService,
      battlePassService,
      clanService,
      globalChatService,
      dmService,
      friendService,
      tournamentService,
      adminService,
      realtimeSync,
      redis: redisService,
    });
  matchManagerRef = matchManager;
  clanBridgeRef = clanBridge;
  friendBridgeRef = friendBridge;
  adminBridgeRef = adminBridge;

  const shutdown = async () => {
    adminService.disposeTimers();
    matchmaking.dispose();
    tournamentMatchmaking.dispose();
    rateLimiter.dispose();
    leaverPenaltyService.dispose();
    await redisService.disconnect();
    await disconnectPrisma();
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());

  await app.listen({ port: PORT, host: HOST });
  app.log.info(`Manhwa Arena Server listening on http://localhost:${PORT}`);
}

bootstrap().catch((err) => {
  console.error('Failed to start Manhwa Arena Server:', err);
  process.exit(1);
});
