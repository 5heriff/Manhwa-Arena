import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type {
  AdPlacement,
  AdminBanUserPayload,
  AdminMuteUserPayload,
  AdminResolveReportPayload,
  AdminShadowMuteUserPayload,
  AdminCreateCustomTournamentPayload,
  AdminGrantCurrencyPayload,
  AdminGrantItemPayload,
  CreateGlobalGiftPayload,
  SeasonPassTrack,
  UpdateProfilePayload,
  UpdateSystemConfigPayload,
} from '@manhwa-arena/shared';
import type { IAuthProvider } from '../adapters/auth/IAuthProvider.js';
import type { AdRewardService } from '../services/AdRewardService.js';
import { isUserAdmin, type AdminService } from '../services/AdminService.js';
import type { BattlePassService } from '../services/BattlePassService.js';
import type { ClanService } from '../services/ClanService.js';
import { DmError, type DirectMessageService } from '../services/DirectMessageService.js';
import type { EconomyService } from '../services/EconomyService.js';
import type { FriendService } from '../services/FriendService.js';
import { ChatError, type GlobalChatService } from '../services/GlobalChatService.js';
import type { LeagueService } from '../services/LeagueService.js';
import type { ProfileService } from '../services/ProfileService.js';
import type { QuestService } from '../services/QuestService.js';
import type { RealtimeSyncService } from '../services/RealtimeSyncService.js';
import type { ShopService } from '../services/ShopService.js';
import type { TournamentService } from '../services/TournamentService.js';
import type { AdminSocketBridge, ClanSocketBridge } from '../socket/handlers.js';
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
  COSMETIC_UNLOCK_BY_ACHIEVEMENT_ONLY: { status: 400, messageFa: 'این لقب فقط با رسیدن به شرط افتخار آن باز می‌شود.' },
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
  CLAN_NAME_INVALID: { status: 400, messageFa: 'نام کلن باید بین ۳ تا ۲۴ کاراکتر باشد.' },
  CLAN_NAME_PROFANITY: { status: 400, messageFa: 'نام کلن شامل کلمات نامناسب است.' },
  PROFILE_BIO_PROFANITY: { status: 400, messageFa: 'بیوگرافی پروفایل شامل کلمات نامناسب است.' },
  CLAN_TAG_INVALID: { status: 400, messageFa: 'تگ کلن باید ۳ تا ۵ کاراکتر (حروف انگلیسی و عدد) باشد.' },
  CLAN_DESCRIPTION_TOO_LONG: { status: 400, messageFa: 'توضیحات کلن بیش از حد طولانی است.' },
  CLAN_BADGE_INVALID: { status: 400, messageFa: 'نشان کلن انتخاب‌شده معتبر نیست.' },
  CLAN_MIN_TROPHIES_INVALID: { status: 400, messageFa: 'حداقل کاپ ورودی نامعتبر است.' },
  CLAN_ALREADY_IN_CLAN: { status: 400, messageFa: 'شما هم‌اکنون عضو یک کلن هستید.' },
  CLAN_NAME_TAKEN: { status: 409, messageFa: 'این نام کلن قبلاً ثبت شده است.' },
  CLAN_TAG_TAKEN: { status: 409, messageFa: 'این تگ کلن قبلاً ثبت شده است.' },
  CLAN_NOT_FOUND: { status: 404, messageFa: 'کلن مورد نظر یافت نشد.' },
  NOT_IN_CLAN: { status: 400, messageFa: 'شما عضو هیچ کلنی نیستید.' },
  CLAN_NOT_OPEN: { status: 403, messageFa: 'عضویت در این کلن نیازمند تایید است.' },
  CLAN_FULL: { status: 400, messageFa: 'ظرفیت این کلن تکمیل شده است.' },
  CLAN_TROPHIES_TOO_LOW: { status: 403, messageFa: 'کاپ شما کمتر از حداقل ورودی این کلن است.' },
  CLAN_PERMISSION_DENIED: { status: 403, messageFa: 'شما دسترسی لازم برای این عملیات را ندارید.' },
  CLAN_TARGET_NOT_FOUND: { status: 404, messageFa: 'عضو مورد نظر در این کلن یافت نشد.' },
  CLAN_CANNOT_TARGET_SELF: { status: 400, messageFa: 'امکان اجرای این عملیات روی خودتان وجود ندارد.' },
  CLAN_INVALID_ROLE_ACTION: { status: 400, messageFa: 'عملیات تغییر رتبه نامعتبر است.' },
  CLAN_MESSAGE_INVALID: { status: 400, messageFa: 'متن پیام باید بین ۱ تا ۲۴۰ کاراکتر باشد.' },
  CLAN_MESSAGE_DUPLICATE: { status: 429, messageFa: 'ارسال ۲ پیام تکراری پشت‌سرهم مجاز نیست.' },
  CLAN_MESSAGE_PROFANITY: { status: 400, messageFa: 'پیام شما شامل کلمات نامناسب است.' },
  CLAN_DESCRIPTION_PROFANITY: { status: 400, messageFa: 'توضیحات کلن شامل کلمات نامناسب است.' },
  CLAN_PINNED_MESSAGE_PROFANITY: { status: 400, messageFa: 'پیام سنجاق‌شده شامل کلمات نامناسب است.' },
  FRIEND_NOT_FRIENDS: { status: 403, messageFa: 'ابتدا باید با این بازیکن دوست باشید.' },
  DM_EMPTY: { status: 400, messageFa: 'متن پیام نمی‌تواند خالی باشد.' },
  DM_TOO_LONG: { status: 400, messageFa: 'طول پیام خصوصی بیش از حد مجاز است.' },
  REPORT_NOT_FOUND: { status: 404, messageFa: 'گزارش مورد نظر یافت نشد.' },
  CHAT_MUTED: { status: 403, messageFa: 'حساب شما در چت سکوت شده است.' },
  CLAN_DONATION_MIN_MATCHES_REQUIRED: {
    status: 403,
    messageFa: 'برای درخواست یا اهدای کارت در کلن باید حداقل ۳ نبرد انجام داده باشید.',
  },
  CARD_RARITY_NOT_REQUESTABLE: { status: 400, messageFa: 'فقط کارت‌های معمولی و نادر قابل درخواست هستند.' },
  CARD_REQUEST_COOLDOWN_ACTIVE: { status: 429, messageFa: 'هر ۷ ساعت فقط یک‌بار می‌توانید درخواست کارت بدهید.' },
  DONATION_REQUEST_NOT_FOUND: { status: 404, messageFa: 'درخواست کارت یافت نشد.' },
  DONATION_REQUEST_WRONG_CLAN: { status: 403, messageFa: 'این درخواست متعلق به کلن شما نیست.' },
  CANNOT_DONATE_TO_SELF: { status: 400, messageFa: 'نمی‌توانید به درخواست خودتان کارت اهدا کنید.' },
  DONATION_DAILY_LIMIT_REACHED: { status: 429, messageFa: 'سقف روزانه اهدای کارت (۱۲ عدد) تکمیل شده است.' },
  REQUEST_ALREADY_FULFILLED: { status: 400, messageFa: 'این درخواست کارت تکمیل شده است.' },
  REQUEST_DONOR_LIMIT_REACHED: { status: 400, messageFa: 'حداکثر ۲ کارت می‌توانید به یک درخواست اهدا کنید.' },
  INSUFFICIENT_CARDS_TO_DONATE: { status: 400, messageFa: 'برای اهدا باید حداقل ۱ کپی از این کارت داشته باشید.' },
  FRIEND_CANNOT_ADD_SELF: { status: 400, messageFa: 'امکان ارسال درخواست دوستی به خودتان وجود ندارد.' },
  ALREADY_FRIENDS: { status: 400, messageFa: 'این بازیکن هم‌اکنون در لیست دوستان شماست.' },
  FRIEND_REQUEST_ALREADY_SENT: { status: 400, messageFa: 'درخواست دوستی قبلاً ارسال شده است.' },
  FRIEND_REQUEST_NOT_FOUND: { status: 404, messageFa: 'درخواست دوستی یافت نشد.' },
  FRIEND_PERMISSION_DENIED: { status: 403, messageFa: 'شما دسترسی لازم برای این عملیات را ندارید.' },
  FRIEND_REQUEST_NOT_PENDING: { status: 400, messageFa: 'این درخواست دوستی دیگر در انتظار نیست.' },
  FRIENDSHIP_NOT_FOUND: { status: 404, messageFa: 'این بازیکن در لیست دوستان شما نیست.' },
  TOURNAMENT_NOT_ACTIVE: { status: 400, messageFa: 'در حال حاضر تورنمنت فعالی وجود ندارد.' },
  TOURNAMENT_ALREADY_ACTIVE: { status: 400, messageFa: 'شما هم‌اکنون در تورنمنت فعال هستید.' },
  TOURNAMENT_ALREADY_COMPLETED: { status: 400, messageFa: 'شما این تورنمنت را با قهرمانی به پایان رسانده‌اید.' },
  TOURNAMENT_CANNOT_REENTER: { status: 400, messageFa: 'امکان ورود مجدد در وضعیت فعلی وجود ندارد.' },
  ADMIN_REASON_REQUIRED: { status: 400, messageFa: 'درج دلیل برای این اقدام مدیریتی الزامی است.' },
  INVALID_CHARACTER_ID: { status: 400, messageFa: 'شناسه قهرمان نامعتبر است.' },
  INVALID_COSMETIC_ID: { status: 400, messageFa: 'شناسه کازمتیک نامعتبر است.' },
  INVALID_CHEST_TYPE: { status: 400, messageFa: 'نوع صندوقچه نامعتبر است.' },
  INVALID_GRANT_KIND: { status: 400, messageFa: 'نوع آیتم اعطایی نامعتبر است.' },
  INVALID_BADGE_LIST: { status: 400, messageFa: 'لیست نشان‌ها نامعتبر است.' },
  TOO_MANY_BADGES: { status: 400, messageFa: 'تعداد نشان‌های انتخاب‌شده بیش از حد مجاز است.' },
  CHEST_SLOTS_FULL: { status: 400, messageFa: 'تمام جایگاه‌های صندوقچه این بازیکن پر است.' },
  USERNAME_TAKEN: { status: 409, messageFa: 'این نام کاربری قبلاً ثبت شده است.' },
  INVALID_TROPHY_DELTA: { status: 400, messageFa: 'مقدار تغییر کاپ نامعتبر است.' },
  WARNING_MESSAGE_REQUIRED: { status: 400, messageFa: 'متن اخطار الزامی است.' },
  CLAN_MEMBER_NOT_FOUND: { status: 404, messageFa: 'این کاربر عضو این کلن نیست.' },
  INVALID_CLAN_NAME: { status: 400, messageFa: 'نام کلن نامعتبر است.' },
  INVALID_CLAN_TAG: { status: 400, messageFa: 'تگ کلن باید ۳ تا ۵ کاراکتر (حروف انگلیسی و عدد) باشد.' },
  GIFT_TITLE_REQUIRED: { status: 400, messageFa: 'عنوان هدیه الزامی است.' },
  GIFT_REWARD_REQUIRED: { status: 400, messageFa: 'حداقل مقدار سکه یا کریستال باید بیشتر از صفر باشد.' },
  GIFT_NOT_FOUND: { status: 404, messageFa: 'هدیه مورد نظر یافت نشد.' },
  GIFT_EXPIRED: { status: 400, messageFa: 'مهلت دریافت این هدیه به پایان رسیده است.' },
  GIFT_ALREADY_CLAIMED: { status: 409, messageFa: 'شما قبلاً این هدیه را دریافت کرده‌اید.' },
  GIFT_NOT_ELIGIBLE: { status: 403, messageFa: 'شما واجد شرایط دریافت این هدیه نیستید.' },
  INVALID_CURRENCY: { status: 400, messageFa: 'ارز انتخاب‌شده نامعتبر است.' },
  ADMIN_CANNOT_BAN_SELF: { status: 400, messageFa: 'امکان مسدود کردن حساب خودتان وجود ندارد.' },
  INVALID_TOURNAMENT_TITLE: { status: 400, messageFa: 'عنوان تورنمنت باید بین ۳ تا ۸۰ کاراکتر باشد.' },
  INVALID_TOURNAMENT_DURATION: { status: 400, messageFa: 'مدت تورنمنت باید بین ۱ تا ۶۰ روز باشد.' },
  INVALID_TOURNAMENT_MAX_WINS: { status: 400, messageFa: 'سقف برد تورنمنت باید بین ۱ تا ۲۰ باشد.' },
  INVALID_TOURNAMENT_REENTRY_COST: { status: 400, messageFa: 'هزینه ورود مجدد نامعتبر است.' },
  PLAYER_TAG_GENERATION_FAILED: { status: 500, messageFa: 'خطا در تولید تگ یکتای بازیکن.' },
  CLAN_TARGET_ALREADY_IN_CLAN: { status: 400, messageFa: 'این بازیکن هم‌اکنون عضو یک کلن است.' },
  CLAN_INVITE_ALREADY_SENT: { status: 400, messageFa: 'دعوت‌نامه کلن قبلاً برای این بازیکن ارسال شده است.' },
  CLAN_INVITE_NOT_FOUND: { status: 404, messageFa: 'دعوت‌نامه کلن یافت نشد.' },
  CLAN_INVITE_NOT_PENDING: { status: 400, messageFa: 'این دعوت‌نامه دیگر معتبر نیست.' },
  CLAN_INVITE_PERMISSION_DENIED: { status: 403, messageFa: 'شما دسترسی لازم برای پاسخ به این دعوت‌نامه را ندارید.' },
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
  clanService: ClanService;
  friendService: FriendService;
  dmService?: DirectMessageService;
  globalChatService?: GlobalChatService;
  profileService: ProfileService;
  tournamentService: TournamentService;
  adminService: AdminService;
  realtimeSync?: RealtimeSyncService;
  getClanBridge?: () => ClanSocketBridge | undefined;
  getAdminBridge?: () => AdminSocketBridge | undefined;
  getMatchManager?: () => import('../services/MatchManager.js').MatchManager | undefined;
  getRedisStatus?: () => 'connected' | 'disabled' | 'disconnected';
  getOnlineUserIds?: () => ReadonlySet<string>;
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
      select: { id: true, externalId: true, username: true, isAdmin: true, isBanned: true, banReason: true },
    });

    if (!user) {
      await reply.code(401).send({
        ok: false,
        error: 'USER_NOT_FOUND',
        messageFa: 'حساب کاربری یافت نشد.',
      });
      return null;
    }

    if (user.isBanned) {
      await reply.code(403).send({
        ok: false,
        error: 'USER_BANNED',
        messageFa: user.banReason?.trim()
          ? `حساب کاربری شما مسدود شده است. دلیل: ${user.banReason.trim()}`
          : 'حساب کاربری شما مسدود شده است.',
      });
      return null;
    }

    if (!isUserAdmin(user)) {
      const sysConfig = await deps.adminService.getSystemConfig();
      if (sysConfig.maintenanceMode) {
        await reply.code(503).send({
          ok: false,
          error: 'MAINTENANCE_MODE',
          messageFa: sysConfig.maintenanceMessage,
        });
        return null;
      }
    }

    return user;
  };

  const requireAdmin = async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return null;
    if (!isUserAdmin(user)) {
      await reply.code(403).send({
        ok: false,
        error: 'FORBIDDEN',
        messageFa: 'دسترسی به این بخش فقط برای ادمین مجاز است.',
      });
      return null;
    }
    return user;
  };

  /** وضعیت عمومی سیستم (بدون نیاز به لاگین یا ادمین) */
  app.get('/api/system/status', async (_request, reply) => {
    try {
      const status = await deps.adminService.getPublicStatus();
      return reply.send({ ok: true, status });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** ورود سریع با نام کاربری (MockAuthProvider -> در آینده Kronko) */
  app.post('/api/auth/login', async (request, reply) => {
    try {
      const body = (request.body ?? {}) as { username?: string };
      const identity = await deps.authProvider.authenticate({
        username: body.username ?? '',
      });

      const existing = await deps.prisma.user.findUnique({
        where: { externalId: identity.externalUserId },
        select: { isAdmin: true, isBanned: true, banReason: true, username: true },
      });

      if (existing?.isBanned) {
        return reply.code(403).send({
          ok: false,
          error: 'USER_BANNED',
          messageFa: existing.banReason?.trim()
            ? `حساب کاربری شما مسدود شده است. دلیل: ${existing.banReason.trim()}`
            : 'حساب کاربری شما مسدود شده است.',
        });
      }

      const sysConfig = await deps.adminService.getSystemConfig();
      const willBeAdmin = isUserAdmin({
        isAdmin: existing?.isAdmin ?? false,
        username: identity.username,
      });

      if (sysConfig.maintenanceMode && !willBeAdmin) {
        return reply.code(503).send({
          ok: false,
          error: 'MAINTENANCE_MODE',
          messageFa: sysConfig.maintenanceMessage,
        });
      }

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

  const isTestEnv = process.env.NODE_ENV === 'test';
  const routeLimit = (max: number) => ({
    rateLimit: {
      max: isTestEnv ? 100_000 : max,
      timeWindow: '1 minute',
    },
  });

  /** خرید از فروشگاه متصل به IWalletProvider با idempotencyKey */
  app.post('/api/shop/purchase', { config: routeLimit(20) }, async (request, reply) => {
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
  app.post(
    '/api/shop/daily-offers/:slotIndex/claim',
    { config: routeLimit(20) },
    async (request, reply) => {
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
  app.post('/api/ads/start', { config: routeLimit(20) }, async (request, reply) => {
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
  app.post('/api/ads/complete', { config: routeLimit(20) }, async (request, reply) => {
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

  // ── سیستم کلن، چت کلن و اهدای کارت (فاز ۳ - گام اول) ──

  /** جستجو و لیست کلن‌ها */
  app.get('/api/clans', { config: routeLimit(25) }, async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const query = (request.query ?? {}) as { q?: string };
      const clans = await deps.clanService.searchClans(query.q);
      return reply.send({ ok: true, clans });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** پیشنهاد تگ‌های آزاد کلن (۴ تگ معتبر و یکتا) */
  app.get('/api/clans/tag-suggestions', { config: routeLimit(30) }, async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const query = (request.query ?? {}) as { tag?: string; name?: string };
      const suggestions = await deps.clanService.suggestAvailableTags({
        preferredTag: query.tag,
        clanName: query.name,
        count: 4,
      });
      return reply.send({ ok: true, suggestions });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** اطلاعات کلن فعلی کاربر + تاریخچه ۱۰۰ پیام آخر + وضعیت سقف اهدای روزانه */
  app.get('/api/clans/me', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const presenceMap = deps.realtimeSync?.getPresenceMap();
      const data = await deps.clanService.getMyClan(user.id, new Date(), presenceMap);
      return reply.send({ ok: true, ...data });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** ویرایش تنظیمات کلن توسط رهبر کلن */
  app.patch('/api/clans/me/settings', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const body = (request.body ?? {}) as {
        description?: string;
        badgeId?: string;
        minTrophies?: number;
        isOpen?: boolean;
      };
      const result = await deps.clanService.updateClanSettings(user.id, body);
      const bridge = deps.getClanBridge?.();
      bridge?.emitClanMemberUpdated(result.clanId, {
        clanId: result.clanId,
        reason: 'role',
        userId: user.id,
      });
      return reply.send({ ok: true, clan: result.clan });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** پروفایل عمومی کلن (قابل مشاهده برای اعضا و بازیکنان بیرون از کلن) */
  app.get('/api/clans/:clanId/profile', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { clanId: string };
      const presenceMap = deps.realtimeSync?.getPresenceMap();
      const profile = await deps.clanService.getClanProfile(
        user.id,
        decodeURIComponent(params.clanId),
        presenceMap,
      );
      return reply.send({ ok: true, profile });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** ساخت کلن جدید (هزینه: ۵۰۰ سکه) */
  app.post('/api/clans', { config: routeLimit(20) }, async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const body = (request.body ?? {}) as {
        name?: string;
        tag?: string;
        description?: string;
        badgeId?: string;
        minTrophies?: number;
        isOpen?: boolean;
        idempotencyKey?: string;
      };
      const result = await deps.clanService.createClan(user.id, {
        name: body.name ?? '',
        tag: body.tag ?? '',
        description: body.description,
        badgeId: body.badgeId,
        minTrophies: body.minTrophies,
        isOpen: body.isOpen,
        idempotencyKey: body.idempotencyKey,
      });
      const bridge = deps.getClanBridge?.();
      bridge?.syncUserClanRoom(user.id, result.clanId);
      if (result.systemMessage) {
        bridge?.emitClanMessage(result.clanId, result.systemMessage);
      }
      deps.realtimeSync?.notifyProfileSync(user.id, 'clan_joined');
      deps.realtimeSync?.notifyClanSync(user.id, 'joined');
      const profile = await deps.economyService.getUserProfile(user.id);
      return reply.send({
        ok: true,
        clan: result.clan,
        donationState: result.donationState,
        profile,
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'CLAN_TAG_TAKEN') {
        const body = (request.body ?? {}) as { tag?: string; name?: string };
        let suggestions: string[] = [];
        try {
          suggestions = await deps.clanService.suggestAvailableTags({
            preferredTag: body.tag,
            clanName: body.name,
            count: 4,
          });
        } catch {
          suggestions = [];
        }
        return reply.code(409).send({
          ok: false,
          error: 'CLAN_TAG_TAKEN',
          messageFa: ERROR_HTTP_MAP.CLAN_TAG_TAKEN?.messageFa ?? 'این تگ کلن قبلاً ثبت شده است.',
          suggestions,
        });
      }
      return handleApiError(reply, err);
    }
  });

  /** پیوستن به یک کلن باز */
  app.post('/api/clans/:clanId/join', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { clanId: string };
      const result = await deps.clanService.joinClan(user.id, params.clanId);
      const bridge = deps.getClanBridge?.();
      bridge?.syncUserClanRoom(user.id, result.clanId);
      if (result.systemMessage) {
        bridge?.emitClanMessage(result.clanId, result.systemMessage);
      }
      bridge?.emitClanMemberUpdated(result.clanId, {
        clanId: result.clanId,
        reason: 'join',
        userId: user.id,
      });
      deps.realtimeSync?.notifyProfileSync(user.id, 'clan_joined');
      deps.realtimeSync?.notifyClanSync(user.id, 'joined');
      const profile = await deps.economyService.getUserProfile(user.id);
      return reply.send({
        ok: true,
        clan: result.clan,
        donationState: result.donationState,
        profile,
      });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** خروج از کلن (انتقال خودکار رهبری یا حذف کلن در صورت خالی شدن) */
  app.post('/api/clans/leave', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const result = await deps.clanService.leaveClan(user.id);
      const bridge = deps.getClanBridge?.();
      bridge?.syncUserClanRoom(user.id, null);
      if (!result.clanDeleted) {
        for (const msg of result.systemMessages) {
          bridge?.emitClanMessage(result.clanId, msg);
        }
        bridge?.emitClanMemberUpdated(result.clanId, {
          clanId: result.clanId,
          reason: 'leave',
          userId: user.id,
        });
      }
      deps.realtimeSync?.notifyProfileSync(user.id, 'clan_left');
      deps.realtimeSync?.notifyClanSync(user.id, 'left');
      const profile = await deps.economyService.getUserProfile(user.id);
      return reply.send({
        ok: true,
        clanDeleted: result.clanDeleted,
        newLeaderUserId: result.newLeaderUserId,
        profile,
      });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** ارتقا یا تنزل رتبه عضو توسط رهبر کلن */
  app.post('/api/clans/members/:targetUserId/role', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { targetUserId: string };
      const body = (request.body ?? {}) as { action?: 'promote' | 'demote' };
      const result = await deps.clanService.updateMemberRole(
        user.id,
        params.targetUserId,
        body.action ?? 'promote',
      );
      const bridge = deps.getClanBridge?.();
      if (result.systemMessage) {
        bridge?.emitClanMessage(result.clanId, result.systemMessage);
      }
      bridge?.emitClanMemberUpdated(result.clanId, {
        clanId: result.clanId,
        reason: 'role',
        userId: params.targetUserId,
      });
      deps.realtimeSync?.notifyClanSync(params.targetUserId, 'role_changed');
      deps.realtimeSync?.notifyProfileSync(params.targetUserId, 'clan_role_changed');
      return reply.send({ ok: true, newRole: result.newRole, clan: result.clan });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** اخراج عضو توسط رهبر یا معاون کلن */
  app.post('/api/clans/members/:targetUserId/kick', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { targetUserId: string };
      const result = await deps.clanService.kickMember(user.id, params.targetUserId);
      const bridge = deps.getClanBridge?.();
      bridge?.syncUserClanRoom(params.targetUserId, null);
      if (result.systemMessage) {
        bridge?.emitClanMessage(result.clanId, result.systemMessage);
      }
      bridge?.emitClanMemberUpdated(result.clanId, {
        clanId: result.clanId,
        reason: 'kick',
        userId: params.targetUserId,
      });
      deps.realtimeSync?.notifyClanSync(params.targetUserId, 'kicked');
      deps.realtimeSync?.notifyProfileSync(params.targetUserId, 'clan_kicked');
      return reply.send({ ok: true, clan: result.clan });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  // ── سیستم پروفایل بازیکن و دعوت‌نامه‌های کلن (گام ۲) ──

  /** دریافت پروفایل عمومی بازیکن با userId یا playerTag */
  app.get('/api/profile/:identifier', { config: routeLimit(40) }, async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { identifier: string };
      const onlineIds =
        deps.realtimeSync?.getOnlineUserIds() ?? deps.getOnlineUserIds?.() ?? new Set<string>();
      const presenceMap = deps.realtimeSync?.getPresenceMap();
      const profile = await deps.profileService.getPublicProfile(
        user.id,
        decodeURIComponent(params.identifier),
        onlineIds,
        presenceMap,
      );
      return reply.send({ ok: true, profile });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** ویرایش پروفایل شخصی (بیو، آواتار قهرمان، قهرمان محبوب، قاب آواتار) */
  app.patch('/api/profile/me', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const body = (request.body ?? {}) as UpdateProfilePayload;
      const publicProfile = await deps.profileService.updateOwnProfile(user.id, body);
      const profile = await deps.economyService.getUserProfile(user.id);
      return reply.send({ ok: true, publicProfile, profile });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** ارسال دعوت‌نامه مستقیم کلن به بازیکن */
  app.post('/api/clans/invite/:targetUserId', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { targetUserId: string };
      const result = await deps.profileService.sendClanInvite(user.id, params.targetUserId);
      deps.realtimeSync?.notifyClanSync(result.targetUserId, 'invite_received');
      return reply.send({ ok: true, invite: result.invite });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** لیست دعوت‌نامه‌های کلن دریافتی */
  app.get('/api/clans/invites', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const invites = await deps.profileService.getMyClanInvites(user.id);
      return reply.send({ ok: true, invites });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** پذیرش یا رد دعوت‌نامه کلن */
  app.post('/api/clans/invites/:inviteId/respond', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { inviteId: string };
      const body = (request.body ?? {}) as { accept?: boolean };
      const accept = Boolean(body.accept);
      const result = await deps.profileService.respondClanInvite(user.id, params.inviteId, accept);

      if (result.status === 'ACCEPTED') {
        const bridge = deps.getClanBridge?.();
        bridge?.syncUserClanRoom(user.id, result.clanId);
        if (result.systemMessage) {
          bridge?.emitClanMessage(result.clanId, result.systemMessage);
        }
        bridge?.emitClanMemberUpdated(result.clanId, {
          clanId: result.clanId,
          reason: 'join',
          userId: user.id,
        });
        deps.realtimeSync?.notifyProfileSync(user.id, 'clan_joined');
        deps.realtimeSync?.notifyClanSync(user.id, 'joined');
      }

      const [myClan, invites, profile] = await Promise.all([
        deps.clanService.getMyClan(user.id),
        deps.profileService.getMyClanInvites(user.id),
        deps.economyService.getUserProfile(user.id),
      ]);
      return reply.send({
        ok: true,
        status: result.status,
        ...myClan,
        invites,
        profile,
      });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  // ── سیستم دوستان و مبارزه دوستانه (بخش اول گام پایانی) ──

  /** دریافت لیست دوستان + درخواست‌های ورودی و خروجی */
  app.get('/api/friends', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const onlineIds = deps.realtimeSync?.getOnlineUserIds() ?? deps.getOnlineUserIds?.() ?? new Set<string>();
      const presenceMap = deps.realtimeSync?.getPresenceMap();
      const data = await deps.friendService.getFriendsList(user.id, onlineIds, presenceMap);
      return reply.send({ ok: true, ...data });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** جستجوی بازیکن با نام کاربری (حداکثر ۱۰ نتیجه، بدون نمایش خود کاربر) */
  app.get('/api/friends/search', { config: routeLimit(20) }, async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const query = (request.query ?? {}) as { q?: string };
      const onlineIds = deps.realtimeSync?.getOnlineUserIds() ?? deps.getOnlineUserIds?.() ?? new Set<string>();
      const presenceMap = deps.realtimeSync?.getPresenceMap();
      const results = await deps.friendService.searchUsers(user.id, query.q ?? '', onlineIds, presenceMap);
      return reply.send({ ok: true, results });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** ارسال درخواست دوستی (یا پذیرش خودکار اگر طرف مقابل قبلاً درخواست داده باشد) */
  app.post('/api/friends/requests', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const body = (request.body ?? {}) as { targetUserId?: string };
      const result = await deps.friendService.sendRequest(user.id, body.targetUserId ?? '');
      deps.realtimeSync?.notifyFriendsSync(
        [user.id, result.targetUserId],
        result.autoAccepted ? 'request_accepted' : 'request_received',
        user.username,
      );
      const onlineIds = deps.realtimeSync?.getOnlineUserIds() ?? deps.getOnlineUserIds?.() ?? new Set<string>();
      const presenceMap = deps.realtimeSync?.getPresenceMap();
      const list = await deps.friendService.getFriendsList(user.id, onlineIds, presenceMap);
      return reply.send({ ok: true, ...result, ...list });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** پذیرش درخواست دوستی ورودی */
  app.post('/api/friends/requests/:requestId/accept', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { requestId: string };
      const accepted = await deps.friendService.acceptRequest(user.id, params.requestId);
      deps.realtimeSync?.notifyFriendsSync(
        [accepted.requesterId, accepted.addresseeId],
        'request_accepted',
        user.username,
      );
      const onlineIds = deps.realtimeSync?.getOnlineUserIds() ?? deps.getOnlineUserIds?.() ?? new Set<string>();
      const presenceMap = deps.realtimeSync?.getPresenceMap();
      const list = await deps.friendService.getFriendsList(user.id, onlineIds, presenceMap);
      return reply.send({ ok: true, ...list });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** رد درخواست دوستی ورودی */
  app.post('/api/friends/requests/:requestId/decline', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { requestId: string };
      const declined = await deps.friendService.declineRequest(user.id, params.requestId);
      deps.realtimeSync?.notifyFriendsSync(
        [declined.requesterId, declined.addresseeId],
        'request_declined',
        user.username,
      );
      const onlineIds = deps.realtimeSync?.getOnlineUserIds() ?? deps.getOnlineUserIds?.() ?? new Set<string>();
      const presenceMap = deps.realtimeSync?.getPresenceMap();
      const list = await deps.friendService.getFriendsList(user.id, onlineIds, presenceMap);
      return reply.send({ ok: true, ...list });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** لغو درخواست دوستی خروجی */
  app.delete('/api/friends/requests/:requestId', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { requestId: string };
      const cancelled = await deps.friendService.cancelRequest(user.id, params.requestId);
      deps.realtimeSync?.notifyFriendsSync(
        [cancelled.requesterId, cancelled.addresseeId],
        'request_cancelled',
        user.username,
      );
      const onlineIds = deps.realtimeSync?.getOnlineUserIds() ?? deps.getOnlineUserIds?.() ?? new Set<string>();
      const presenceMap = deps.realtimeSync?.getPresenceMap();
      const list = await deps.friendService.getFriendsList(user.id, onlineIds, presenceMap);
      return reply.send({ ok: true, ...list });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** حذف دوست */
  app.delete('/api/friends/:friendUserId', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const params = request.params as { friendUserId: string };
      await deps.friendService.removeFriend(user.id, params.friendUserId);
      deps.realtimeSync?.notifyFriendsSync(
        [user.id, params.friendUserId],
        'friend_removed',
        user.username,
      );
      const onlineIds = deps.realtimeSync?.getOnlineUserIds() ?? deps.getOnlineUserIds?.() ?? new Set<string>();
      const presenceMap = deps.realtimeSync?.getPresenceMap();
      const list = await deps.friendService.getFriendsList(user.id, onlineIds, presenceMap);
      return reply.send({ ok: true, ...list });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  // ── سیستم تورنمنت هفتگی عادلانه (لول برابر ۵) ──

  /** وضعیت تورنمنت فعال و پیشرفت کاربر */
  app.get('/api/tournament/current', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const state = await deps.tournamentService.getCurrentState(user.id);
      return reply.send({ ok: true, ...state });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** ورود اولیه (رایگان) یا ورود مجدد (۲۰ کریستال پس از ۳ باخت) */
  app.post('/api/tournament/enter', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const body = (request.body ?? {}) as { idempotencyKey?: string };
      const result = await deps.tournamentService.enterTournament(user.id, body.idempotencyKey);
      const profile = await deps.economyService.getUserProfile(user.id);
      return reply.send({ ok: true, ...result, profile });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** رده‌بندی ۲۰ بازیکن برتر تورنمنت فعال */
  app.get('/api/tournament/leaderboard', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const leaderboard = await deps.tournamentService.getLeaderboard(user.id, 20);
      return reply.send({ ok: true, leaderboard });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  // ── پنل مدیریت زنده / Admin Panel (بخش سوم) ──

  /** داشبورد آماری زنده و سلامت اقتصاد */
  app.get('/api/admin/overview', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const overview = await deps.adminService.getOverview();
      return reply.send({ ok: true, overview });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** خواندن تنظیمات زنده سیستم */
  app.get('/api/admin/config', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const config = await deps.adminService.getSystemConfig();
      return reply.send({ ok: true, config });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** ویرایش زنده تنظیمات تبلیغات، تعمیرات و اعلان سراسری */
  app.patch('/api/admin/config', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const body = (request.body ?? {}) as UpdateSystemConfigPayload;
      const config = await deps.adminService.updateSystemConfig(admin.id, body);
      return reply.send({ ok: true, config });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** جستجوی کاربران (تا ۲۰ نتیجه) */
  app.get('/api/admin/users', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const query = (request.query ?? {}) as { q?: string };
      const users = await deps.adminService.searchUsers(query.q, 20);
      return reply.send({ ok: true, users });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** اعطا یا کسر کنترل‌شده سکه/کریستال از طریق IWalletProvider */
  app.post('/api/admin/users/:userId/grant', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const params = request.params as { userId: string };
      const body = (request.body ?? {}) as AdminGrantCurrencyPayload;
      const result = await deps.adminService.grantOrDeductCurrency(admin.id, params.userId, body);
      return reply.send({ ok: true, result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** مسدود یا رفع مسدودیت کاربر + قطع فوری سوکت در صورت بن */
  app.post('/api/admin/users/:userId/ban', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const params = request.params as { userId: string };
      const body = (request.body ?? {}) as AdminBanUserPayload;
      const user = await deps.adminService.setUserBan(admin.id, params.userId, body);
      return reply.send({ ok: true, user });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** سکوت موقت یا رفع سکوت چت کاربر توسط ادمین */
  app.post('/api/admin/users/:userId/mute', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const params = request.params as { userId: string };
      const body = (request.body ?? {}) as AdminMuteUserPayload;
      const user = await deps.adminService.setUserChatMute(admin.id, params.userId, body);
      return reply.send({ ok: true, user });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** بستن تورنمنت فعلی و ایجاد تورنمنت سفارشی جدید */
  app.post('/api/admin/tournament/custom', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const body = (request.body ?? {}) as AdminCreateCustomTournamentPayload;
      const tournament = await deps.adminService.createCustomTournament(admin.id, body);
      return reply.send({ ok: true, tournament });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  /** لاگ اقدامات ادمین‌ها با فیلتر و جستجو (تا ۲۰۰ رکورد) */
  app.get('/api/admin/audit-logs', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const q = (request.query ?? {}) as { action?: string; q?: string; limit?: string };
      const limit = q.limit ? Number(q.limit) : 50;
      const logs = await deps.adminService.getAuditLogs({
        limit: Number.isFinite(limit) ? limit : 50,
        action: q.action,
        query: q.q,
      });
      return reply.send({ ok: true, logs });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  // ---------------------------------------------------------------------------
  // Direct Messages (DM) — Friends Only, Exempt from ProfanityFilter
  // ---------------------------------------------------------------------------

  app.get('/api/dm/conversations', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    if (!deps.dmService) {
      return reply.code(503).send({
        ok: false,
        error: 'SERVICE_UNAVAILABLE',
        messageFa: 'سرویس پیام خصوصی در دسترس نیست.',
      });
    }
    try {
      const onlineIds = deps.getOnlineUserIds?.() ?? new Set<string>();
      const presenceMap = deps.realtimeSync?.getPresenceMap();
      const conversations = await deps.dmService.getConversations(
        user.id,
        presenceMap,
        onlineIds,
      );
      return reply.send({ ok: true, conversations });
    } catch (err) {
      if (err instanceof DmError) {
        return reply.code(400).send({ ok: false, error: err.code, messageFa: err.messageFa });
      }
      return handleApiError(reply, err);
    }
  });

  app.get('/api/dm/:friendUserId/messages', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    if (!deps.dmService) {
      return reply.code(503).send({
        ok: false,
        error: 'SERVICE_UNAVAILABLE',
        messageFa: 'سرویس پیام خصوصی در دسترس نیست.',
      });
    }
    try {
      const params = request.params as { friendUserId: string };
      const query = (request.query ?? {}) as { limit?: string };
      const limit = query.limit ? Number(query.limit) : 80;
      const messages = await deps.dmService.getMessages(
        user.id,
        params.friendUserId,
        Number.isFinite(limit) ? limit : 80,
      );
      return reply.send({ ok: true, messages });
    } catch (err) {
      if (err instanceof DmError) {
        const status = err.code === 'FRIEND_NOT_FRIENDS' ? 403 : 400;
        return reply.code(status).send({ ok: false, error: err.code, messageFa: err.messageFa });
      }
      return handleApiError(reply, err);
    }
  });

  // ---------------------------------------------------------------------------
  // Admin Chat Monitoring & Live Moderation
  // ---------------------------------------------------------------------------

  app.post('/api/admin/users/:userId/shadow-mute', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const params = request.params as { userId: string };
      const body = (request.body ?? {}) as AdminShadowMuteUserPayload;
      const user = await deps.adminService.shadowMuteUser(
        admin.id,
        params.userId,
        body.durationMinutes ?? null,
      );
      return reply.send({ ok: true, user });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.get('/api/admin/chat/global', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!deps.globalChatService) {
      return reply.code(503).send({
        ok: false,
        error: 'SERVICE_UNAVAILABLE',
        messageFa: 'سرویس چت جهانی در دسترس نیست.',
      });
    }
    const query = (request.query ?? {}) as { roomId?: string };
    const roomId = (query.roomId ?? 'global:1').trim() || 'global:1';
    const rooms = deps.globalChatService.getRoomInfos();
    const messages = deps.globalChatService.getRoomMessagesForAdmin(roomId);
    return reply.send({ ok: true, roomId, rooms, messages });
  });

  app.delete('/api/admin/chat/global/:roomId/:messageId', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!deps.globalChatService) {
      return reply.code(503).send({
        ok: false,
        error: 'SERVICE_UNAVAILABLE',
        messageFa: 'سرویس چت جهانی در دسترس نیست.',
      });
    }
    const params = request.params as { roomId: string; messageId: string };
    const roomId = decodeURIComponent(params.roomId);
    const messageId = decodeURIComponent(params.messageId);
    const res = deps.globalChatService.deleteMessage(roomId, messageId);
    if (res.deleted) {
      deps.getAdminBridge?.()?.emitGlobalMessageDeleted(roomId, messageId);
      await deps.adminService.recordAuditLog({
        adminUserId: admin.id,
        action: 'GLOBAL_CHAT_DELETE_MESSAGE',
        targetId: messageId,
        details: { roomId },
      });
    }
    return reply.send({ ok: true, ...res });
  });

  app.post('/api/admin/chat/global/:roomId/settings', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!deps.globalChatService) {
      return reply.code(503).send({
        ok: false,
        error: 'SERVICE_UNAVAILABLE',
        messageFa: 'سرویس چت جهانی در دسترس نیست.',
      });
    }
    try {
      const params = request.params as { roomId: string };
      const roomId = decodeURIComponent(params.roomId);
      const body = (request.body ?? {}) as { frozen?: boolean; slowModeSec?: number };
      let room = deps.globalChatService.getRoomInfos().find((r) => r.roomId === roomId);
      if (typeof body.frozen === 'boolean') {
        room = deps.globalChatService.freezeRoom(roomId, body.frozen);
      }
      if (typeof body.slowModeSec === 'number' && Number.isFinite(body.slowModeSec)) {
        room = deps.globalChatService.setRoomSlowMode(roomId, body.slowModeSec);
      }
      if (room) {
        deps.getAdminBridge?.()?.emitGlobalRoomUpdated(room);
        await deps.adminService.recordAuditLog({
          adminUserId: admin.id,
          action: 'GLOBAL_CHAT_ROOM_SETTINGS',
          targetId: roomId,
          details: { frozen: room.frozen, slowModeSec: room.slowModeSec },
        });
      }
      return reply.send({ ok: true, room, rooms: deps.globalChatService.getRoomInfos() });
    } catch (err) {
      if (err instanceof ChatError) {
        return reply.code(400).send({ ok: false, error: err.code, messageFa: err.messageFa });
      }
      return handleApiError(reply, err);
    }
  });

  app.post('/api/admin/chat/global/:roomId/staff-message', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!deps.globalChatService) {
      return reply.code(503).send({
        ok: false,
        error: 'SERVICE_UNAVAILABLE',
        messageFa: 'سرویس چت جهانی در دسترس نیست.',
      });
    }
    try {
      const params = request.params as { roomId: string };
      const roomId = decodeURIComponent(params.roomId);
      const body = (request.body ?? {}) as { content?: string };
      const message = await deps.globalChatService.sendStaffMessage(
        admin.id,
        roomId,
        body.content ?? '',
      );
      deps.getAdminBridge?.()?.emitAdminChatMonitorEvent({ kind: 'global_message', message });
      // Also broadcast staff message directly to the room via app/io if bridge supports it
      deps.getAdminBridge?.()?.emitGlobalMessageToRoom?.(roomId, message);
      await deps.adminService.recordAuditLog({
        adminUserId: admin.id,
        action: 'GLOBAL_CHAT_STAFF_MESSAGE',
        targetId: roomId,
        details: { content: message.content },
      });
      return reply.send({ ok: true, message });
    } catch (err) {
      if (err instanceof ChatError) {
        return reply.code(400).send({ ok: false, error: err.code, messageFa: err.messageFa });
      }
      return handleApiError(reply, err);
    }
  });

  app.get('/api/admin/chat/clans', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const query = (request.query ?? {}) as { q?: string };
      const clans = await deps.adminService.searchClansForAdmin(query.q, 50);
      return reply.send({ ok: true, clans });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.get('/api/admin/chat/clans/:clanId/messages', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const params = request.params as { clanId: string };
      const messages = await deps.clanService.getClanMessagesForAdmin(params.clanId, 200);
      return reply.send({ ok: true, clanId: params.clanId, messages });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.delete('/api/admin/chat/clans/:clanId/:messageId', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const params = request.params as { clanId: string; messageId: string };
      const res = await deps.clanService.deleteMessageByAdmin(params.messageId, params.clanId);
      if (res.deleted && res.clanId) {
        deps.getAdminBridge?.()?.emitClanMessageDeleted(res.clanId, res.messageId);
        await deps.adminService.recordAuditLog({
          adminUserId: admin.id,
          action: 'CLAN_CHAT_DELETE_MESSAGE',
          targetId: res.messageId,
          details: { clanId: res.clanId },
        });
      }
      return reply.send({ ok: true, ...res });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.get('/api/admin/chat/reports', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const query = (request.query ?? {}) as { status?: string };
      const statusFilter = query.status === 'ALL' ? 'ALL' : 'PENDING';
      const reports = await deps.adminService.listChatReports(statusFilter, 100);
      return reply.send({ ok: true, reports });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.post('/api/admin/chat/reports/:reportId/resolve', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const params = request.params as { reportId: string };
      const body = (request.body ?? {}) as AdminResolveReportPayload;
      const report = await deps.adminService.resolveChatReport(admin.id, params.reportId, body, {
        deleteGlobalMessage: (roomId, messageId) => {
          const res = deps.globalChatService?.deleteMessage(roomId, messageId);
          if (res?.deleted) {
            deps.getAdminBridge?.()?.emitGlobalMessageDeleted(roomId, messageId);
          }
        },
        deleteClanMessage: async (messageId, clanId) => {
          const res = await deps.clanService.deleteMessageByAdmin(messageId, clanId);
          if (res.deleted && res.clanId) {
            deps.getAdminBridge?.()?.emitClanMessageDeleted(res.clanId, res.messageId);
          }
        },
        deleteDmMessage: async (messageId) => {
          if (!deps.dmService) return;
          try {
            const deleted = await deps.dmService.deleteMessageByAdmin(messageId);
            deps.getAdminBridge?.()?.emitDmMessageDeleted?.(
              deleted.pairKey,
              deleted.messageId,
              deleted.senderId,
              deleted.receiverId,
            );
          } catch (err) {
            if (err instanceof DmError && err.code === 'DM_MESSAGE_NOT_FOUND') {
              return;
            }
            throw err;
          }
        },
      });
      return reply.send({ ok: true, report });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.get('/api/admin/chat/automod-logs', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!deps.globalChatService) {
      return reply.code(503).send({
        ok: false,
        error: 'SERVICE_UNAVAILABLE',
        messageFa: 'سرویس چت جهانی در دسترس نیست.',
      });
    }
    const logs = deps.globalChatService.getAutoModLogs();
    return reply.send({ ok: true, logs });
  });

  app.get('/api/admin/chat/filter-words', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const data = await deps.adminService.getFilterWords();
      return reply.send({ ok: true, ...data });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.patch('/api/admin/chat/filter-words', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const body = (request.body ?? {}) as {
        customBlockedWords?: string[];
        customAllowedWords?: string[];
      };
      const data = await deps.adminService.updateFilterWords(admin.id, body);
      return reply.send({ ok: true, ...data });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  // ---------------------------------------------------------------------------
  // Phase 2: Admin DM Moderation
  // ---------------------------------------------------------------------------

  app.get('/api/admin/chat/dm/conversations', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!deps.dmService) {
      return reply.code(503).send({
        ok: false,
        error: 'SERVICE_UNAVAILABLE',
        messageFa: 'سرویس پیام خصوصی در دسترس نیست.',
      });
    }
    try {
      const q = (request.query ?? {}) as { q?: string; userId?: string; limit?: string };
      const conversations = await deps.dmService.listConversationsForAdmin({
        query: q.q,
        userId: q.userId,
        limit: q.limit ? Number(q.limit) : 50,
      });
      return reply.send({ ok: true, conversations });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.get('/api/admin/chat/dm/:pairKey/messages', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!deps.dmService) {
      return reply.code(503).send({
        ok: false,
        error: 'SERVICE_UNAVAILABLE',
        messageFa: 'سرویس پیام خصوصی در دسترس نیست.',
      });
    }
    try {
      const { pairKey } = request.params as { pairKey: string };
      const messages = await deps.dmService.getMessagesForAdmin(decodeURIComponent(pairKey), 200);
      return reply.send({ ok: true, messages });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.delete('/api/admin/chat/dm/messages/:messageId', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    if (!deps.dmService) {
      return reply.code(503).send({
        ok: false,
        error: 'SERVICE_UNAVAILABLE',
        messageFa: 'سرویس پیام خصوصی در دسترس نیست.',
      });
    }
    try {
      const { messageId } = request.params as { messageId: string };
      const deleted = await deps.dmService.deleteMessageByAdmin(messageId);
      deps.getAdminBridge?.()?.emitDmMessageDeleted?.(
        deleted.pairKey,
        deleted.messageId,
        deleted.senderId,
        deleted.receiverId,
      );
      await deps.adminService.recordAuditLog({
        adminUserId: admin.id,
        action: 'DM_MESSAGE_DELETE',
        targetId: deleted.messageId,
        details: { pairKey: deleted.pairKey, senderId: deleted.senderId, receiverId: deleted.receiverId },
      });
      return reply.send({ ok: true, ...deleted });
    } catch (err) {
      if (err instanceof DmError) {
        return reply.code(404).send({ ok: false, error: err.code, messageFa: err.messageFa });
      }
      return handleApiError(reply, err);
    }
  });

  // ---------------------------------------------------------------------------
  // Phase 2: Player Inspector & Support
  // ---------------------------------------------------------------------------

  app.get('/api/admin/users/:userId/details', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const { userId } = request.params as { userId: string };
      const details = await deps.adminService.getUserDetails(
        userId,
        deps.getAdminBridge?.()?.getLeaverStatus,
      );
      return reply.send({ ok: true, details });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.post('/api/admin/users/:userId/grant-item', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const { userId } = request.params as { userId: string };
      const body = (request.body ?? {}) as AdminGrantItemPayload;
      const result = await deps.adminService.grantItemToUser(admin.id, userId, body);
      return reply.send(result);
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.post('/api/admin/users/:userId/clear-bio', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const { userId } = request.params as { userId: string };
      await deps.adminService.clearUserBio(admin.id, userId);
      return reply.send({ ok: true });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.post('/api/admin/users/:userId/rename', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const { userId } = request.params as { userId: string };
      const body = (request.body ?? {}) as { username?: string; reason?: string };
      const result = await deps.adminService.renameUser(
        admin.id,
        userId,
        body.username ?? '',
        body.reason ?? '',
      );
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.post('/api/admin/users/:userId/trophies', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const { userId } = request.params as { userId: string };
      const body = (request.body ?? {}) as { delta?: number; reason?: string };
      const result = await deps.adminService.adjustUserTrophies(
        admin.id,
        userId,
        Number(body.delta ?? 0),
        body.reason ?? '',
      );
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.post('/api/admin/users/:userId/clear-leaver-lockout', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const { userId } = request.params as { userId: string };
      await deps.adminService.clearUserLeaverLockout(admin.id, userId);
      return reply.send({ ok: true });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.post('/api/admin/users/:userId/warn', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const { userId } = request.params as { userId: string };
      const body = (request.body ?? {}) as { messageFa?: string };
      const result = await deps.adminService.warnUser(
        admin.id,
        admin.username,
        userId,
        body.messageFa ?? '',
      );
      return reply.send({ ok: true, warning: result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  // ---------------------------------------------------------------------------
  // Phase 2: Live Matches & Anti-Abuse Radar
  // ---------------------------------------------------------------------------

  app.get('/api/admin/matches/live', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    const matches = deps.getMatchManager?.()?.getLiveMatchesSnapshot() ?? [];
    return reply.send({ ok: true, matches });
  });

  app.post('/api/admin/matches/:matchId/force-end', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const { matchId } = request.params as { matchId: string };
      const body = (request.body ?? {}) as { reasonFa?: string };
      const ended = deps.getAdminBridge?.()?.forceEndMatch?.(matchId, body.reasonFa) ?? false;
      if (!ended) {
        return reply.code(404).send({
          ok: false,
          error: 'MATCH_NOT_FOUND',
          messageFa: 'نبرد مورد نظر یافت نشد یا قبلاً به پایان رسیده است.',
        });
      }
      await deps.adminService.recordAuditLog({
        adminUserId: admin.id,
        action: 'MATCH_FORCE_END',
        targetId: matchId,
        details: { reasonFa: body.reasonFa ?? '' },
      });
      return reply.send({ ok: true, matchId });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.get('/api/admin/anti-abuse/radar', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const rawOffenders = deps.getAdminBridge?.()?.getLeaverOffenders?.() ?? [];
      const rateLimitViolations = deps.getAdminBridge?.()?.getRateLimitViolations?.(50) ?? [];

      const since24h = new Date(Date.now() - 24 * 3_600_000);
      const shortMatches = await deps.prisma.matchLog.findMany({
        where: { createdAt: { gte: since24h }, turns: { lt: 3 }, mode: 'pvp' },
        select: { player1Id: true, player2Id: true, winnerSide: true },
        take: 500,
      });

      const surrenderCounts = new Map<string, number>();
      for (const m of shortMatches) {
        const loserId = m.winnerSide === 'p1' ? m.player2Id : m.player1Id;
        if (loserId) {
          surrenderCounts.set(loserId, (surrenderCounts.get(loserId) ?? 0) + 1);
        }
      }

      const userIdSet = new Set<string>([
        ...rawOffenders.map((o) => o.userId),
        ...surrenderCounts.keys(),
      ]);
      const users =
        userIdSet.size > 0
          ? await deps.prisma.user.findMany({
              where: { id: { in: [...userIdSet] } },
              select: { id: true, username: true },
            })
          : [];
      const nameMap = new Map(users.map((u) => [u.id, u.username]));

      const leaverOffenders = rawOffenders.map((o) => ({
        ...o,
        username: nameMap.get(o.userId) ?? o.userId,
      }));
      const earlySurrenders = [...surrenderCounts.entries()]
        .map(([userId, count]) => ({ userId, username: nameMap.get(userId) ?? userId, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 30);

      return reply.send({
        ok: true,
        radar: {
          leaverOffenders,
          earlySurrenders,
          rateLimitViolations,
        },
      });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  // ---------------------------------------------------------------------------
  // Phase 2: Clan Moderation
  // ---------------------------------------------------------------------------

  app.get('/api/admin/clans', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const q = (request.query ?? {}) as { q?: string };
      const clans = await deps.adminService.listClansDetailedForAdmin(q.q, 50);
      return reply.send({ ok: true, clans });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.get('/api/admin/clans/:clanId', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const { clanId } = request.params as { clanId: string };
      const clan = await deps.adminService.getClanDetailsForAdmin(clanId);
      return reply.send({ ok: true, clan });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.patch('/api/admin/clans/:clanId', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const { clanId } = request.params as { clanId: string };
      const body = (request.body ?? {}) as {
        name?: string;
        tag?: string;
        description?: string;
        pinnedMessage?: string | null;
        reason?: string;
      };
      const clan = await deps.adminService.updateClanByAdmin(admin.id, clanId, body);
      return reply.send({ ok: true, clan });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.post('/api/admin/clans/:clanId/transfer-leader', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const { clanId } = request.params as { clanId: string };
      const body = (request.body ?? {}) as { newLeaderUserId?: string; reason?: string };
      const clan = await deps.adminService.transferClanLeaderByAdmin(
        admin.id,
        clanId,
        body.newLeaderUserId ?? '',
        body.reason ?? '',
      );
      return reply.send({ ok: true, clan });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.delete('/api/admin/clans/:clanId', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const { clanId } = request.params as { clanId: string };
      const body = (request.body ?? {}) as { reason?: string };
      const result = await deps.adminService.disbandClanByAdmin(
        admin.id,
        clanId,
        body.reason ?? '',
      );
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  // ---------------------------------------------------------------------------
  // Phase 2: Global Gifts (Admin + Player)
  // ---------------------------------------------------------------------------

  app.get('/api/admin/gifts', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const gifts = await deps.adminService.listGlobalGiftsForAdmin();
      return reply.send({ ok: true, gifts });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.post('/api/admin/gifts', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const body = (request.body ?? {}) as CreateGlobalGiftPayload;
      const gift = await deps.adminService.createGlobalGift(admin.id, body);
      return reply.send({ ok: true, gift });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.delete('/api/admin/gifts/:giftId', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const { giftId } = request.params as { giftId: string };
      await deps.adminService.deleteGlobalGift(admin.id, giftId);
      return reply.send({ ok: true });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.get('/api/gifts/pending', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const gifts = await deps.adminService.getPendingGiftsForUser(user.id);
      return reply.send({ ok: true, gifts });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.post('/api/gifts/:giftId/claim', async (request, reply) => {
    const user = await resolveAuthUser(request, reply);
    if (!user) return;
    try {
      const { giftId } = request.params as { giftId: string };
      const claimed = await deps.adminService.claimGlobalGift(user.id, giftId);
      return reply.send({ ok: true, ...claimed });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  // ---------------------------------------------------------------------------
  // Phase 2: Graceful Maintenance & Server Health
  // ---------------------------------------------------------------------------

  app.post('/api/admin/maintenance/schedule', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const body = (request.body ?? {}) as { delayMinutes: number | null; message?: string };
      const result = await deps.adminService.scheduleMaintenance(
        admin.id,
        body.delayMinutes,
        body.message,
      );
      return reply.send({ ok: true, ...result });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.get('/api/admin/health', async (request, reply) => {
    const admin = await requireAdmin(request, reply);
    if (!admin) return;
    try {
      const health = await deps.adminService.getHealthSnapshot({
        socketConnections: deps.getAdminBridge?.()?.getSocketCount?.() ?? 0,
        activeMatches: deps.getMatchManager?.()?.getActiveMatchCount() ?? 0,
        redisStatus: deps.getRedisStatus?.() ?? 'disabled',
      });
      return reply.send({ ok: true, health });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });

  app.get('/api/system/public-config', async (_request, reply) => {
    try {
      const status = await deps.adminService.getPublicStatus();
      return reply.send({ ok: true, status });
    } catch (err) {
      return handleApiError(reply, err);
    }
  });
}
