import { randomUUID } from 'node:crypto';
import type { AdPlacement, AdWatchTokenDTO } from '@manhwa-arena/shared';
import type { IAdProvider, VerifyAdTokenResult } from './IAdProvider.js';

interface StoredAdSession {
  userId: string;
  placement: AdPlacement;
  chestSlotIndex?: number;
  readyAtMs: number;
  expiresAtMs: number;
  consumed: boolean;
}

export class MockAdProvider implements IAdProvider {
  public readonly providerName = 'mock_rewarded_ads';
  private readonly sessions = new Map<string, StoredAdSession>();
  private readonly durationSec: number;

  constructor(options?: { durationSec?: number }) {
    this.durationSec = options?.durationSec ?? 5;
  }

  public async startWatchSession(params: {
    userId: string;
    placement: AdPlacement;
    chestSlotIndex?: number;
  }): Promise<AdWatchTokenDTO> {
    const token = `ad_${randomUUID()}`;
    const now = Date.now();
    const expiresAtMs = now + 2 * 60 * 1000;
    const readyAtMs = now + Math.max(0, this.durationSec - 1) * 1000;

    // باطل کردن توکن قبلی استفاده‌نشده همان کاربر (حداکثر ۱ توکن فعال هم‌زمان)
    for (const [existingToken, existingSession] of this.sessions) {
      if (existingSession.userId === params.userId && !existingSession.consumed) {
        this.sessions.delete(existingToken);
      }
    }

    this.sessions.set(token, {
      userId: params.userId,
      placement: params.placement,
      chestSlotIndex: params.chestSlotIndex,
      readyAtMs,
      expiresAtMs,
      consumed: false,
    });

    return {
      token,
      placement: params.placement,
      durationSec: this.durationSec,
      chestSlotIndex: params.chestSlotIndex,
      expiresAt: new Date(expiresAtMs).toISOString(),
    };
  }

  public async verifyAndConsumeToken(
    token: string,
    expectedUserId: string,
  ): Promise<VerifyAdTokenResult> {
    const session = this.sessions.get(token);
    if (!session) {
      return { valid: false, error: 'AD_TOKEN_INVALID' };
    }
    if (session.consumed) {
      return { valid: false, error: 'AD_TOKEN_ALREADY_USED' };
    }
    if (session.userId !== expectedUserId) {
      return { valid: false, error: 'AD_TOKEN_INVALID' };
    }
    const now = Date.now();
    if (now > session.expiresAtMs) {
      this.sessions.delete(token);
      return { valid: false, error: 'AD_TOKEN_EXPIRED' };
    }
    if (now < session.readyAtMs) {
      return { valid: false, error: 'AD_NOT_FINISHED' };
    }

    session.consumed = true;
    this.sessions.delete(token);
    return {
      valid: true,
      userId: session.userId,
      placement: session.placement,
      chestSlotIndex: session.chestSlotIndex,
    };
  }
}
