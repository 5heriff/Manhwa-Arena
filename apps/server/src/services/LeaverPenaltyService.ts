export const LEAVER_WINDOW_MS = 2 * 60 * 60_000; // 2 hours sliding window
export const LEAVER_LOCKOUT_STRIKE_2_SEC = 120; // 2 minutes
export const LEAVER_LOCKOUT_STRIKE_3_PLUS_SEC = 600; // 10 minutes
const LEAVER_CLEANUP_INTERVAL_MS = 10 * 60_000;

export interface LeaverLockoutStatus {
  locked: boolean;
  remainingSec: number;
  lockoutUntil: number | null;
  strikeCount: number;
}

export interface LeaverAbandonmentResult {
  strikeCount: number;
  lockoutSec: number;
  lockoutUntil: number | null;
}

interface LeaverRecord {
  strikes: number[];
  lockoutUntil: number | null;
}

/**
 * سرویس سبک و مستقل جریمه پلکانی خروج عمدی / دیسکانکت / AFK در صف رده‌بندی.
 * مبتنی بر پنجره لغزنده ۲ ساعته در حافظه سرور با پاک‌سازی دوره‌ای (unref).
 */
export class LeaverPenaltyService {
  private readonly records = new Map<string, LeaverRecord>();
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor(options?: { cleanupIntervalMs?: number }) {
    const intervalMs = options?.cleanupIntervalMs ?? LEAVER_CLEANUP_INTERVAL_MS;
    if (intervalMs > 0) {
      this.cleanupTimer = setInterval(() => {
        this.pruneAll(Date.now());
      }, intervalMs);
      this.cleanupTimer.unref?.();
    }
  }

  public recordAbandonment(userId: string, now = Date.now()): LeaverAbandonmentResult {
    const record = this.pruneAndGet(userId, now) ?? { strikes: [], lockoutUntil: null };
    record.strikes.push(now);

    const strikeCount = record.strikes.length;
    let lockoutSec = 0;
    if (strikeCount === 2) {
      lockoutSec = LEAVER_LOCKOUT_STRIKE_2_SEC;
    } else if (strikeCount >= 3) {
      lockoutSec = LEAVER_LOCKOUT_STRIKE_3_PLUS_SEC;
    }

    if (lockoutSec > 0) {
      const candidateUntil = now + lockoutSec * 1000;
      record.lockoutUntil =
        record.lockoutUntil && record.lockoutUntil > candidateUntil
          ? record.lockoutUntil
          : candidateUntil;
    }

    this.records.set(userId, record);

    return {
      strikeCount,
      lockoutSec,
      lockoutUntil: record.lockoutUntil && record.lockoutUntil > now ? record.lockoutUntil : null,
    };
  }

  public getLockoutStatus(userId: string, now = Date.now()): LeaverLockoutStatus {
    const record = this.pruneAndGet(userId, now);
    if (!record) {
      return {
        locked: false,
        remainingSec: 0,
        lockoutUntil: null,
        strikeCount: 0,
      };
    }

    const activeLockoutUntil =
      record.lockoutUntil && record.lockoutUntil > now ? record.lockoutUntil : null;
    const remainingSec = activeLockoutUntil ? Math.ceil((activeLockoutUntil - now) / 1000) : 0;

    return {
      locked: remainingSec > 0,
      remainingSec,
      lockoutUntil: activeLockoutUntil,
      strikeCount: record.strikes.length,
    };
  }

  public clearUserPenalties(userId: string): void {
    this.records.delete(userId);
  }

  public getActiveOffendersSnapshot(now = Date.now()): Array<{
    userId: string;
    strikeCount: number;
    locked: boolean;
    remainingSec: number;
    lockoutUntil: number | null;
  }> {
    this.pruneAll(now);
    const result: Array<{
      userId: string;
      strikeCount: number;
      locked: boolean;
      remainingSec: number;
      lockoutUntil: number | null;
    }> = [];
    for (const [userId, record] of this.records.entries()) {
      const activeLockoutUntil =
        record.lockoutUntil && record.lockoutUntil > now ? record.lockoutUntil : null;
      const remainingSec = activeLockoutUntil ? Math.ceil((activeLockoutUntil - now) / 1000) : 0;
      if (record.strikes.length > 0 || remainingSec > 0) {
        result.push({
          userId,
          strikeCount: record.strikes.length,
          locked: remainingSec > 0,
          remainingSec,
          lockoutUntil: activeLockoutUntil,
        });
      }
    }
    result.sort((a, b) => b.strikeCount - a.strikeCount || b.remainingSec - a.remainingSec);
    return result;
  }

  public dispose(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.records.clear();
  }

  private pruneAndGet(userId: string, now: number): LeaverRecord | undefined {
    const record = this.records.get(userId);
    if (!record) return undefined;

    const cutoff = now - LEAVER_WINDOW_MS;
    record.strikes = record.strikes.filter((ts) => ts > cutoff);
    if (record.lockoutUntil !== null && record.lockoutUntil <= now) {
      record.lockoutUntil = null;
    }

    if (record.strikes.length === 0 && record.lockoutUntil === null) {
      this.records.delete(userId);
      return undefined;
    }

    return record;
  }

  private pruneAll(now: number): void {
    for (const userId of this.records.keys()) {
      this.pruneAndGet(userId, now);
    }
  }
}
