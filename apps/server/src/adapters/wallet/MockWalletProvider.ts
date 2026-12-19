import type { Prisma, PrismaClient } from '@prisma/client';
import type { WalletCurrency } from '@manhwa-arena/shared';
import type {
  IWalletProvider,
  WalletBalance,
  WalletOperationInput,
  WalletOperationResult,
} from './IWalletProvider.js';

export type WalletDbClient = Pick<PrismaClient, 'user' | 'transaction' | '$transaction'>;

/**
 * پیاده‌سازی Mock کیف پول متصل به جدول Transaction در PostgreSQL.
 * پشتیبانی کامل از idempotencyKey: اگر درخواست با همان کلید دوباره ارسال شود،
 * تراکنش قبلی بدون کسر/واریز مجدد برگردانده می‌شود.
 */
export class MockWalletProvider implements IWalletProvider {
  public readonly providerName = 'mock';
  private readonly prisma: WalletDbClient;

  constructor(prisma: WalletDbClient) {
    this.prisma = prisma;
  }

  public async getBalance(externalUserId: string): Promise<WalletBalance> {
    const user = await this.prisma.user.findUnique({
      where: { externalId: externalUserId },
      select: { externalId: true, gold: true, crystals: true },
    });

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    return {
      externalUserId: user.externalId,
      gold: user.gold,
      crystals: user.crystals,
      tomanMock: 1_000_000, // موجودی تستی کرونکو برای شبیه‌سازی خرید بسته
    };
  }

  public async debit(input: WalletOperationInput): Promise<WalletOperationResult> {
    return this.applyOperation('debit', input);
  }

  public async credit(input: WalletOperationInput): Promise<WalletOperationResult> {
    return this.applyOperation('credit', input);
  }

  private async applyOperation(
    type: 'debit' | 'credit',
    input: WalletOperationInput,
  ): Promise<WalletOperationResult> {
    const amount = Math.round(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('INVALID_AMOUNT');
    }
    if (!input.idempotencyKey || input.idempotencyKey.trim().length < 4) {
      throw new Error('INVALID_IDEMPOTENCY_KEY');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });

      if (existing) {
        return {
          transactionId: existing.id,
          idempotencyKey: existing.idempotencyKey,
          currency: existing.currency as WalletCurrency,
          amount: existing.amount,
          balanceAfter: existing.balanceAfter,
          replayed: true,
        };
      }

      const user = await tx.user.findUnique({
        where: { externalId: input.externalUserId },
        select: { id: true, gold: true, crystals: true },
      });

      if (!user) {
        throw new Error('USER_NOT_FOUND');
      }

      let balanceAfter = 0;

      if (input.currency === 'toman_mock') {
        // در حالت Mock، تومان مجازی فقط ثبت تراکنش دارد و موجودی کرونکو را شبیه‌سازی می‌کند
        balanceAfter = type === 'debit' ? Math.max(0, 1_000_000 - amount) : 1_000_000 + amount;
      } else {
        const field = input.currency === 'gold' ? 'gold' : 'crystals';
        const currentBalance = user[field];

        if (type === 'debit' && currentBalance < amount) {
          throw new Error(
            input.currency === 'gold' ? 'INSUFFICIENT_GOLD' : 'INSUFFICIENT_CRYSTALS',
          );
        }

        balanceAfter = type === 'debit' ? currentBalance - amount : currentBalance + amount;

        await tx.user.update({
          where: { id: user.id },
          data: { [field]: balanceAfter },
        });
      }

      const record = await tx.transaction.create({
        data: {
          userId: user.id,
          idempotencyKey: input.idempotencyKey,
          type,
          currency: input.currency,
          amount,
          balanceAfter,
          reason: input.reason,
          metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
        },
      });

      return {
        transactionId: record.id,
        idempotencyKey: record.idempotencyKey,
        currency: input.currency,
        amount,
        balanceAfter,
        replayed: false,
      };
    });
  }
}
