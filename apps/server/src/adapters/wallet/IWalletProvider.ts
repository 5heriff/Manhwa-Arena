import type { WalletCurrency } from '@manhwa-arena/shared';

export interface WalletBalance {
  externalUserId: string;
  gold: number;
  crystals: number;
  tomanMock: number;
}

export interface WalletOperationInput {
  externalUserId: string;
  currency: WalletCurrency;
  amount: number;
  idempotencyKey: string;
  reason: string;
  metadata?: Record<string, unknown>;
}

export interface WalletOperationResult {
  transactionId: string;
  idempotencyKey: string;
  currency: WalletCurrency;
  amount: number;
  balanceAfter: number;
  replayed: boolean;
}

/**
 * آداپتور کیف پول (Mock -> Kronko).
 * تمامی عملیات‌های مالی باید دارای idempotencyKey یکتا باشند تا از
 * کسر یا واریز تکراری در اثر تلاش مجدد شبکه جلوگیری شود.
 */
export interface IWalletProvider {
  readonly providerName: string;
  getBalance(externalUserId: string): Promise<WalletBalance>;
  debit(input: WalletOperationInput): Promise<WalletOperationResult>;
  credit(input: WalletOperationInput): Promise<WalletOperationResult>;
}
