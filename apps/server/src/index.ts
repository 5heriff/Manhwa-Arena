import { resolve } from 'node:path';
import dotenv from 'dotenv';

// بارگذاری .env از ریشه مونوریپو (و fallback به پوشه جاری)
dotenv.config({ path: resolve(process.cwd(), '../../.env') });
dotenv.config();

import Fastify from 'fastify';
import cors from '@fastify/cors';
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
import { BattlePassService } from './services/BattlePassService.js';
import { EconomyService } from './services/EconomyService.js';
import { LeagueService } from './services/LeagueService.js';
import { QuestService } from './services/QuestService.js';
import { ShopService } from './services/ShopService.js';
import { disconnectPrisma, prisma } from './services/prisma.js';
import { redisService } from './services/redis.js';
import { registerSocketHandlers } from './socket/handlers.js';

const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? '0.0.0.0';
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? '*';

async function bootstrap() {
  const app = Fastify({ logger: true });

  await app.register(cors, {
    origin: CLIENT_ORIGIN === '*' ? true : [CLIENT_ORIGIN, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  // آداپتورهای جداشده برای جایگزینی آینده با Kronko
  const authProvider = new MockAuthProvider();
  const walletProvider = new MockWalletProvider(prisma);
  const adProvider = new MockAdProvider({ durationSec: 5 });
  const economyService = new EconomyService(prisma, walletProvider);
  const leagueService = new LeagueService(prisma, walletProvider, economyService);
  const battlePassService = new BattlePassService(prisma, walletProvider, economyService);
  const questService = new QuestService(prisma, walletProvider, battlePassService, economyService);
  const shopService = new ShopService(prisma, walletProvider, economyService);
  const adRewardService = new AdRewardService(prisma, adProvider, walletProvider, economyService);

  economyService.setOnCharacterUpgraded(async (userId) => {
    await questService.recordCardUpgrade(userId);
  });

  redisService.connect();

  app.get('/health', async () => ({
    status: 'ok',
    service: 'manhwa-arena-server',
    redisConnected: redisService.isConnected(),
    timestamp: Date.now(),
  }));

  await registerApiRoutes(app, {
    prisma,
    authProvider,
    economyService,
    leagueService,
    questService,
    battlePassService,
    shopService,
    adRewardService,
  });

  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >(app.server, {
    cors: {
      origin: CLIENT_ORIGIN === '*' ? true : [CLIENT_ORIGIN, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  const { matchmaking } = registerSocketHandlers(io, {
    prisma,
    authProvider,
    economyService,
    questService,
    battlePassService,
    redis: redisService,
  });

  const shutdown = async () => {
    matchmaking.dispose();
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
