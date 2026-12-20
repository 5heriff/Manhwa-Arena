import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { AdPlacement, RewardedAdsConfig, SeasonPassTrack } from '@manhwa-arena/shared';
import type { IAuthProvider } from '../adapters/auth/IAuthProvider.js';
import type { AdRewardService } from '../services/AdRewardService.js';
import type { BattlePassService } from '../services/BattlePassService.js';
import type { EconomyService } from '../services/EconomyService.js';
import type { LeagueService } from '../services/LeagueService.js';
import type { QuestService } from '../services/QuestService.js';
import type { ShopService } from '../services/ShopService.js';
import type { PrismaClient } from '@prisma/client';

const ERROR_HTTP_MAP: Record<string, { status: number; messageFa: string }> = {
  INVALID_USERNAME: { status: 400, messageFa: 'نام کاربری باید بین ۲ تا ۲۴ کاراکتر باشد.' },
  USER_NOT_FOUND: { status: 404, messageFa: 'کاربر یافت نشد.' },
  INVALID_DECK_SIZE: { status: 400, messageFa: 'تیم باید دقیقاً شامل ۳ قهرمان باشد.' },
  DUPLICATE_DECK_CHARACTER: { status: 400, messageFa: 'امکان انتخاب تکراری یک قهرمان وجود ندارد.' },
  CHARACTER_NOT_FOUND: { status: 404, messageFa: 'قهرمان یافت نشد.' },
  CHARACTER_NOT_OWNED: { status: 400, messageFa: 'ابتدا باید این قهرمان را باز کنید.' },
  CHARACTER_MAX_LEVEL: { status: 400, messageFa: 'این قهرمان به سقف لول ۱۲ رسیده است.' },
  INSUFFICIENT_CARDS: { status: 400, messageFa: 'تعداد کارت تکراری کافی نیست.' },
  INSUFFICIENT_GOLD: { status: 400, messageFa: 'سکه کافی ندارید.' },
  INSUFFICIENT_CRYSTALS: { status: 400, messageFa: 'کریستال کافی ندارید.' },
  INVALID_CHEST_SLOT: { status: 400, messageFa: 'جایگاه صندوقچه نامعتبر است.' },
  CHEST_NOT_FOUND: { status: 404, messageFa: 'صندوقچه‌ای در این جایگاه وجود ندارد.' },
  CHEST_ALREADY_UNLOCKING: { status: 400, messageFa: 'این صندوقچه در حال باز شدن یا آماده است.' },
  ANOTHER_CHEST_UNLOCKING: { status: 400, messageFa: 'هم‌زمان فقط یک صندوقچه می‌تواند باز شود.' },
  CHEST_NOT_READY: { status: 400, messageFa: 'تایمر صندوقچه هنوز تمام نشده است.' },
  SHOP_ITEM_NOT_FOUND: { status: 404, messageFa: 'آیتم فروشگاه یافت نشد.' },
  INVALID_AMOUNT: { status: 400, messageFa: 'مبلغ تراکنش نامعتبر است.' },
  INVALID_IDEMPOTENCY_KEY: { status: 400, messageFa: 'کلید یکتای تراکنش نامعتبر است.' },
  LEAGUE_NOT_FOUND: { status: 404, messageFa: 'لیگ مورد نظر یافت نشد.' },
  LEAGUE_HAS_NO_REWARD: { status: 400, messageFa: 'این لیگ جایزه ارتقا ندارد.' },
  LEAGUE_NOT_REACHED: { status: 400, messageFa: 'هنوز به کاپ لازم برای این لیگ نرسیده‌اید.' },
  LEAGUE_REWARD_ALREADY_CLAIMED: { status: 400, messageFa: 'جایزه این لیگ قبلاً دریافت شده است.' },
  QUEST_NOT_FOUND: { status: 404, messageFa: 'مأموریت یافت نشد.' },
  QUEST_ALREADY_CLAIMED: { status: 400, messageFa: 'جایزه این مأموریت قبلاً دریافت شده است.' },
  QUEST_NOT_COMPLETED: { status: 400, messageFa: 'این مأموریت هنوز تکمیل نشده است.' },
  PASS_TIER_NOT_FOUND: { status: 404, messageFa: 'سطح گذرنامه فصل یافت نشد.' },
  INVALID_PASS_TRACK: { status: 400, messageFa: 'ردیف جایزه گذرنامه نامعتبر است.' },
  PASS_TIER_LOCKED: { status: 400, messageFa: 'هنوز XP کافی برای باز کردن این سطح ندارید.' },
  PASS_PREMIUM_REQUIRED: { status: 403, messageFa: 'برای دریافت این جایزه باید گذرنامه طلایی را فعال کنید.' },
  PASS_REWARD_ALREADY_CLAIMED: { status: 400, messageFa: 'جایزه این سطح قبلاً دریافت شده است.' },
  INVALID_DAILY_OFFER_SLOT: { status: 400, messageFa: 'اسلات پیشنهاد روزانه نامعتبر است.' },
  DAILY_OFFER_ALREADY_CLAIMED: { status: 400, messageFa: 'این پیشنهاد روزانه قبلاً دریافت شده است.' },
  COSMETIC_NOT_FOUND: { status: 404, messageFa: 'آیتم کازمتیک یافت نشد.' },
  COSMETIC_ALREADY_OWNED: { status: 400, messageFa: 'شما قبلاً این آیتم را دارید.' },
  COSMETIC_NOT_OWNED: { status: 403, messageFa: 'ابتدا باید این آیتم را خریداری کنید.' },
  INVALID_STICKER_LIST: { status: 400, messageFa: 'لیست استیکرها نامعتبر است.' },
  INVALID_AD_PLACEMENT: { status: 400, messageFa: 'جایگاه تبلیغ نامعتبر است.' },
  ADS_DISABLED: { status: 403, messageFa: 'سیستم تبلیغات جایزه‌دار در حال حاضر غیرفعال است.' },
  AD_DAILY_LIMIT_REACHED: { status: 429, messageFa: 'سقف مشاهده تبلیغ امروز شما پر شده است.' },
  AD_COOLDOWN_ACTIVE: { status: 429, messageFa: 'لطفاً چند لحظه تا تبلیغ بعدی صبر کنید.' },
  AD_TOKEN_INVALID: { status: 400, messageFa: 'توکن تبلیغ نامعتبر است.' },
  AD_TOKEN_EXPIRED: { status: 400, messageFa: 'زمان اعتبار توکن تبلیغ به پایان رسیده است.' },
  AD_TOKEN_ALREADY_USED: { status: 400, messageFa: 'این توکن تبلیغ قبلاً استفاده شده است.' },
  AD_NOT_FINISHED: { status: 400, messageFa: 'لطفاً تا پایان پخش تبلیغ صبر کنید.' },
  CHEST_NOT_UNLOCKING: { status: 400, messageFa: 'این صندوقچه در حال باز شدن نیست.' },
};

function handleApiError(reply: FastifyReply, err: unknown) {
  const code = err instanceof Error ? err.message : 'INTERNAL_ERROR';
  const mapped = ERROR_HTTP_MAP[code];
  if (mapped) {
    return reply.code(mapped.status).send({
      ok: false,
      error: code,
      messageFa: mapped.messageFa,
    });
  }
  console.error('[API Error]', err);
  return reply.code(500).send({
    ok: false,
    error: 'INTERNAL_ERROR',
    messageFa: 'خطای داخلی سرور رخ داد.',
  });
}

export interface ApiDependencies {
  prisma: PrismaClient;
  authProvider: IAuthProvider;
  economyService: EconomyService;
  leagueService: LeagueService;
  questService: QuestService;
  battlePassService: BattlePassService;
  shopService: ShopService;
  adRewardService: AdRewardService;
}

export async function registerApiRoutes(
  app: FastifyInstance,
  deps: ApiDependencies,
): Promise<void> {
  const resolveAuthUser = async (request: FastifyRequest, reply: FastifyReply) => {
    const authHeader = request.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      await reply.code(401).send({
        ok: false,
        error: 'UNAUTHORIZED',
        messageFa: 'لطفاً ابتدا وارد حساب خود شوید.',
      });
      return null;
    }

    const identity = await deps.authProvider.verifyToken(token);
    if (!identity) {
      await reply.code(401).send({
        ok: false,
        error: 'INVALID_TOKEN',
        messageFa: 'نشست کاربری نامعتبر است. دوباره وارد شوید.',
      });
      return null;
    }

    const user = await deps.prisma.user.findUnique({
      where: { externalId: identity.externalUserId },
      select: { id: true, externalId: true, username: true },
    });

    if (!user) {
      await reply.code(401).send({
        ok: false,
        error: 'USER_NOT_FOUND',
        messageFa: 'حساب کاربری یافت نشد.',
      });
      return null;
    }

    return user;
  };

  /** ورود سریع با نام کاربری (MockAuthProvider -> در آینده Kronko) */
  app.post('/api/auth/login', async (request, reply) => {
    try {
      const body = (request.body ?? {}) as { username?: string };
      const identity = await deps.authProvider.authenticate({
        username: body.username ?? '',
      });
      const profile = await deps.economyService.ensureUserWithStarterRoster(
        identity.externalUserId,
        identity.username,
      );
      const token = await deps.authProvider.issueToken(identity);

      return reply.send({ ok: true, token, profile });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** دریافت پروفایل کامل کاربر */
  app.get('/api/me', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const profile = await deps.economyService.getUserProfile(user.id);
      return reply.send({ ok: true, profile });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** ذخیره چیدمان ۳ نفره تیم فعال */
  app.put('/api/deck', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const body = (request.body ?? {}) as { characterIds?: string[] };
      const profile = await deps.economyService.updateDeck(user.id, body.characterIds ?? []);
      return reply.send({ ok: true, profile });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** ارتقای لول کاراکتر با سکه و کارت تکراری */
  app.post('/api/characters/:characterId/upgrade', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { characterId: string };
      const body = (request.body ?? {}) as { idempotencyKey?: string };
      const result = await deps.economyService.upgradeCharacter(
        user.id,
        params.characterId,
        body.idempotencyKey,
      );
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** شروع تایمر باز کردن صندوقچه */
  app.post('/api/chests/:slotIndex/start', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { slotIndex: string };
      const slotIndex = Number(params.slotIndex);
      const profile = await deps.economyService.startChestUnlock(user.id, slotIndex);
      return reply.send({ ok: true, profile });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** باز کردن صندوقچه (بعد از تایمر یا فوری با کریستال) */
  app.post('/api/chests/:slotIndex/open', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { slotIndex: string };
      const body = (request.body ?? {}) as { instant?: boolean; idempotencyKey?: string };
      const slotIndex = Number(params.slotIndex);
      const result = await deps.economyService.openChest(user.id, slotIndex, {
        instant: Boolean(body.instant),
        idempotencyKey: body.idempotencyKey,
      });
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** لیست بسته‌های تستی فروشگاه */
  app.get('/api/shop', async (_request, reply) => {
    return reply.send({ ok: true, items: deps.economyService.getShopItems() });
  });

  /** خرید از فروشگاه متصل به IWalletProvider با idempotencyKey */
  app.post('/api/shop/purchase', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const body = (request.body ?? {}) as { itemId?: string; idempotencyKey?: string };
      const result = await deps.economyService.purchaseShopItem(
        user.id,
        body.itemId ?? '',
        body.idempotencyKey,
      );
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** وضعیت بج‌های اعلان قرمز (مأموریت‌ها، بتل‌پس، لیگ‌ها) */
  app.get('/api/retention/badges', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const [quests, pass, leagues] = await Promise.all([
        deps.questService.getDailyQuests(user.id),
        deps.battlePassService.getProgress(user.id),
        deps.leagueService.getLeagueStatus(user.id),
      ]);
      return reply.send({
        ok: true,
        badges: {
          questsClaimable: quests.claimableCount,
          battlePassClaimable: pass.claimableCount,
          leaguesClaimable: leagues.claimableCount,
        },
      });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** دریافت مأموریت‌های روزانه کاربر */
  app.get('/api/quests', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const data = await deps.questService.getDailyQuests(user.id);
      return reply.send({ ok: true, ...data });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** دریافت جایزه یک مأموریت روزانه */
  app.post('/api/quests/:questId/claim', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { questId: string };
      const body = (request.body ?? {}) as { idempotencyKey?: string };
      const result = await deps.questService.claimQuest(
        user.id,
        params.questId,
        body.idempotencyKey,
      );
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** وضعیت بتل‌پس فصل جاری */
  app.get('/api/battle-pass', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const progress = await deps.battlePassService.getProgress(user.id);
      return reply.send({ ok: true, progress });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** دریافت جایزه یک سطح از بتل‌پس */
  app.post('/api/battle-pass/claim', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const body = (request.body ?? {}) as {
        tier?: number;
        track?: SeasonPassTrack;
        idempotencyKey?: string;
      };
      const result = await deps.battlePassService.claimTierReward(
        user.id,
        Number(body.tier),
        body.track ?? 'free',
        body.idempotencyKey,
      );
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** فعال‌سازی گذرنامه طلایی فصل */
  app.post('/api/battle-pass/purchase-premium', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const body = (request.body ?? {}) as { idempotencyKey?: string };
      const result = await deps.battlePassService.purchasePremium(user.id, body.idempotencyKey);
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** وضعیت لیگ کاربر و مسیر صعود */
  app.get('/api/leagues', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const status = await deps.leagueService.getLeagueStatus(user.id);
      return reply.send({ ok: true, status });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** دریافت جایزه یک‌بار ارتقا به لیگ */
  app.post('/api/leagues/:leagueId/claim', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { leagueId: string };
      const body = (request.body ?? {}) as { idempotencyKey?: string };
      const result = await deps.leagueService.claimLeagueReward(
        user.id,
        params.leagueId,
        body.idempotencyKey,
      );
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** جدول ۵۰ بازیکن برتر + جایگاه کاربر */
  app.get('/api/leaderboard', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const leaderboard = await deps.leagueService.getLeaderboard(user.id, 50);
      return reply.send({ ok: true, leaderboard });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** پیشنهادهای روزانه فروشگاه (۳ اسلات: ۱ هدیه رایگان + ۲ بسته کارت) */
  app.get('/api/shop/daily-offers', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const data = await deps.shopService.getDailyOffers(user.id);
      return reply.send({ ok: true, ...data });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** دریافت یا خرید یک پیشنهاد روزانه */
  app.post('/api/shop/daily-offers/:slotIndex/claim', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { slotIndex: string };
      const body = (request.body ?? {}) as { idempotencyKey?: string };
      const result = await deps.shopService.claimDailyOffer(
        user.id,
        Number(params.slotIndex),
        body.idempotencyKey,
      );
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** وضعیت کازمتیک‌های کاربر (قاب‌ها و استیکرها) */
  app.get('/api/cosmetics', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const cosmetics = await deps.shopService.getCosmeticsState(user.id);
      return reply.send({ ok: true, cosmetics });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** خرید قاب پروفایل یا استیکر با کریستال */
  app.post('/api/cosmetics/:cosmeticId/purchase', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { cosmeticId: string };
      const body = (request.body ?? {}) as { idempotencyKey?: string };
      const result = await deps.shopService.purchaseCosmetic(
        user.id,
        params.cosmeticId,
        body.idempotencyKey,
      );
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** تجهیز قاب پروفایل */
  app.put('/api/cosmetics/equip-frame', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const body = (request.body ?? {}) as { frameId?: string };
      const result = await deps.shopService.equipFrame(user.id, body.frameId ?? '');
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** چیدمان ۶ استیکر فعال وسط بازی */
  app.put('/api/cosmetics/equip-stickers', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const body = (request.body ?? {}) as { stickerIds?: string[] };
      const result = await deps.shopService.equipStickers(user.id, body.stickerIds ?? []);
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** وضعیت سهمیه تبلیغات جایزه‌دار کاربر */
  app.get('/api/ads/status', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const status = await deps.adRewardService.getAdStatus(user.id);
      return reply.send({ ok: true, status });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** شروع نشست تماشای تبلیغ جایزه‌دار و صدور توکن یک‌بارمصرف */
  app.post('/api/ads/start', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const body = (request.body ?? {}) as {
        placement?: AdPlacement;
        chestSlotIndex?: number;
      };
      const watch = await deps.adRewardService.startAd(
        user.id,
        body.placement ?? 'free_gold',
        body.chestSlotIndex,
      );
      return reply.send({ ok: true, watch });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** تایید پایان تبلیغ و دریافت جایزه */
  app.post('/api/ads/complete', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const body = (request.body ?? {}) as { token?: string };
      const result = await deps.adRewardService.completeAd(user.id, body.token ?? '');
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** خواندن و تغییر زنده تنظیمات تبلیغات (محافظت‌شده با ADMIN_SECRET) */
  const checkAdminSecret = async (request: FastifyRequest, reply: FastifyReply) => {
    const configured = process.env.ADMIN_SECRET;
    const provided = request.headers['x-admin-secret'];
    if (!configured || provided !== configured) {
      await reply.code(403).send({
        ok: false,
        error: 'FORBIDDEN',
        messageFa: 'دسترسی ادمین نامعتبر است.',
      });
      return false;
    }
    return true;
  };

  app.get('/api/admin/config/ads', async (request, reply) => {
    if (!(await checkAdminSecret(request, reply))) return;
    try {
      const config = await deps.adRewardService.getConfig();
      return reply.send({ ok: true, config });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.put('/api/admin/config/ads', async (request, reply) => {
    if (!(await checkAdminSecret(request, reply))) return;
    try {
      const body = (request.body ?? {}) as Partial<RewardedAdsConfig>;
      const config = await deps.adRewardService.updateConfig(body);
      return reply.send({ ok: true, config });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });
}
