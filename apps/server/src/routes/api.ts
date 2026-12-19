import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { IAuthProvider } from '../adapters/auth/IAuthProvider.js';
import type { EconomyService } from '../services/EconomyService.js';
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
}
