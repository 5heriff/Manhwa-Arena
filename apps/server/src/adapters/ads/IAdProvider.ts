import type { AdPlacement, AdWatchTokenDTO } from '@manhwa-arena/shared';

export interface VerifyAdTokenResult {
  valid: boolean;
  userId?: string;
  placement?: AdPlacement;
  chestSlotIndex?: number;
  error?: string;
}

/**
 * آداپتور تبلیغات جایزه‌دار (Mock -> AdNetwork / Kronko).
 * برای جلوگیری از تقلب، هر نشست نمایش تبلیغ یک توکن یک‌بارمصرف با انقضای کوتاه دریافت می‌کند.
 */
export interface IAdProvider {
  readonly providerName: string;
  startWatchSession(params: {
    userId: string;
    placement: AdPlacement;
    chestSlotIndex?: number;
  }): Promise<AdWatchTokenDTO>;
  verifyAndConsumeToken(token: string, expectedUserId: string): Promise<VerifyAdTokenResult>;
}
