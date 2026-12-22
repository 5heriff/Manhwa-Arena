export interface RateLimitRule {
  max: number;
  windowMs: number;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  retryAfterMs?: number;
  shouldDisconnect?: boolean;
  errorCode?: string;
  messageFa?: string;
}

export const GLOBAL_SOCKET_RULE: RateLimitRule = { max: 30, windowMs: 5_000 };
export const GLOBAL_VIOLATION_DISCONNECT_THRESHOLD = 3;
export const GLOBAL_VIOLATION_WINDOW_MS = 15_000;

export const BATTLE_STICKER_COOLDOWN_MS = 3_000;
export const BATTLE_STICKER_MAX_PER_MATCH = 15;

export const EVENT_RATE_LIMIT_RULES: Record<string, readonly RateLimitRule[]> = {
  'clan:send_message': [
    { max: 1, windowMs: 2_000 },
    { max: 6, windowMs: 20_000 },
  ],
  'match:action': [{ max: 8, windowMs: 2_000 }],
  'match:find': [{ max: 1, windowMs: 2_000 }],
  'tournament:find': [{ max: 1, windowMs: 2_000 }],
  'tournament:join_queue': [{ max: 1, windowMs: 2_000 }],
  'friend:challenge_send': [{ max: 1, windowMs: 5_000 }],
  'global_chat:report': [
    { max: 1, windowMs: 15_000 },
    { max: 5, windowMs: 10 * 60_000 },
  ],
  'dm:send': [
    { max: 1, windowMs: 1_000 },
    { max: 10, windowMs: 15_000 },
  ],
  'dm:typing': [{ max: 1, windowMs: 2_000 }],
  'dm:report': [
    { max: 1, windowMs: 15_000 },
    { max: 5, windowMs: 10 * 60_000 },
  ],
};

const FRIEND_CHALLENGE_SAME_TARGET_RULE: RateLimitRule = { max: 1, windowMs: 10_000 };

export const SOCKET_RATE_LIMIT_MESSAGE_FA =
  'تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً چند ثانیه صبر کنید.';
export const SOCKET_SPAM_DISCONNECT_MESSAGE_FA =
  'به دلیل ارسال بیش از حد درخواست (اسپم)، اتصال شما قطع شد.';
export const BATTLE_STICKER_LIMIT_MESSAGE_FA =
  'سقف ارسال استیکر در این نبرد (۱۵ عدد) تکمیل شده است.';

interface WindowBucket {
  timestamps: number[];
  maxWindowMs: number;
  lastTouchedAt: number;
}

interface MatchStickerState {
  count: number;
  lastSentAt: number;
  lastTouchedAt: number;
}

export interface RateLimitViolationLog {
  socketId: string;
  userId: string | null;
  username: string | null;
  eventName: string;
  errorCode: string;
  timestamp: string;
}

const MAX_VIOLATION_LOGS = 200;

export class SocketRateLimiter {
  private readonly buckets = new Map<string, WindowBucket>();
  private readonly violations = new Map<string, number[]>();
  private readonly battleStickers = new Map<string, MatchStickerState>();
  private readonly violationLogs: RateLimitViolationLog[] = [];
  private readonly nowFn: () => number;
  private cleanupTimer?: NodeJS.Timeout;

  constructor(options?: { now?: () => number; cleanupIntervalMs?: number }) {
    this.nowFn = options?.now ?? (() => Date.now());
    const intervalMs = options?.cleanupIntervalMs ?? 60_000;
    if (intervalMs > 0) {
      this.cleanupTimer = setInterval(() => {
        this.cleanupExpired();
      }, intervalMs);
      this.cleanupTimer.unref?.();
    }
  }

  /** بررسی سقف سراسری هر سوکت (۳۰ رویداد در ۵ ثانیه + قطع اتصال پس از بیش از ۳ تخطی در ۱۵ ثانیه) */
  public checkGlobal(socketId: string): RateLimitCheckResult {
    const now = this.nowFn();
    const key = `global:${socketId}`;
    const check = this.consumeWindow(key, GLOBAL_SOCKET_RULE, now);
    if (check.allowed) {
      return { allowed: true };
    }

    const list = (this.violations.get(socketId) ?? []).filter(
      (ts) => now - ts < GLOBAL_VIOLATION_WINDOW_MS,
    );
    list.push(now);
    this.violations.set(socketId, list);

    const shouldDisconnect = list.length > GLOBAL_VIOLATION_DISCONNECT_THRESHOLD;
    return {
      allowed: false,
      retryAfterMs: check.retryAfterMs,
      shouldDisconnect,
      errorCode: shouldDisconnect ? 'SPAM_DISCONNECT' : 'RATE_LIMITED',
      messageFa: shouldDisconnect
        ? SOCKET_SPAM_DISCONNECT_MESSAGE_FA
        : SOCKET_RATE_LIMIT_MESSAGE_FA,
    };
  }

  /** بررسی سقف اختصاصی هر رویداد بر اساس کلید کاربر (`dbUserId` یا fallback `socketId`) */
  public checkEvent(
    eventName: string,
    actorKey: string,
    extra?: { targetKey?: string },
  ): RateLimitCheckResult {
    const now = this.nowFn();
    const rules = EVENT_RATE_LIMIT_RULES[eventName];
    if (!rules || rules.length === 0) {
      return { allowed: true };
    }

    // قبل از ثبت، تمام پنجره‌ها را چک کن تا درخواست ردشده سهمیه را نسوزاند
    let maxRetryMs = 0;
    const ruleChecks: Array<{ key: string; rule: RateLimitRule }> = [];

    for (let i = 0; i < rules.length; i += 1) {
      const rule = rules[i]!;
      const key = `ev:${eventName}:${i}:${actorKey}`;
      ruleChecks.push({ key, rule });
      const res = this.peekWindow(key, rule, now);
      if (!res.allowed) {
        maxRetryMs = Math.max(maxRetryMs, res.retryAfterMs ?? 0);
      }
    }

    if (eventName === 'friend:challenge_send' && extra?.targetKey) {
      const pairKey = `ev:friend:challenge_target:${actorKey}:${extra.targetKey}`;
      ruleChecks.push({ key: pairKey, rule: FRIEND_CHALLENGE_SAME_TARGET_RULE });
      const pairRes = this.peekWindow(pairKey, FRIEND_CHALLENGE_SAME_TARGET_RULE, now);
      if (!pairRes.allowed) {
        maxRetryMs = Math.max(maxRetryMs, pairRes.retryAfterMs ?? 0);
      }
    }

    if (maxRetryMs > 0) {
      return {
        allowed: false,
        retryAfterMs: maxRetryMs,
        errorCode: 'RATE_LIMITED',
        messageFa: SOCKET_RATE_LIMIT_MESSAGE_FA,
      };
    }

    for (const { key, rule } of ruleChecks) {
      this.recordTimestamp(key, rule.windowMs, now);
    }

    return { allowed: true };
  }

  /**
   * بررسی محدودیت استیکر / ایموت وسط نبرد (`battle:emote`, `battle:sticker`, `match:emote`):
   * - کول‌داون ۳ ثانیه بین دو استیکر
   * - سقف ۱۵ استیکر در هر نبرد برای هر بازیکن
   */
  public checkBattleSticker(matchId: string, actorKey: string): RateLimitCheckResult {
    const now = this.nowFn();
    const key = `${matchId}:${actorKey}`;
    const state = this.battleStickers.get(key) ?? {
      count: 0,
      lastSentAt: 0,
      lastTouchedAt: now,
    };

    if (state.count >= BATTLE_STICKER_MAX_PER_MATCH) {
      return {
        allowed: false,
        errorCode: 'STICKER_MATCH_LIMIT',
        messageFa: BATTLE_STICKER_LIMIT_MESSAGE_FA,
      };
    }

    if (state.lastSentAt > 0 && now - state.lastSentAt < BATTLE_STICKER_COOLDOWN_MS) {
      return {
        allowed: false,
        retryAfterMs: BATTLE_STICKER_COOLDOWN_MS - (now - state.lastSentAt),
        errorCode: 'STICKER_COOLDOWN',
        messageFa: SOCKET_RATE_LIMIT_MESSAGE_FA,
      };
    }

    state.count += 1;
    state.lastSentAt = now;
    state.lastTouchedAt = now;
    this.battleStickers.set(key, state);
    return { allowed: true };
  }

  public cleanupSocket(socketId: string): void {
    this.buckets.delete(`global:${socketId}`);
    this.violations.delete(socketId);
  }

  public cleanupMatch(matchId: string): void {
    const prefix = `${matchId}:`;
    for (const key of this.battleStickers.keys()) {
      if (key.startsWith(prefix)) {
        this.battleStickers.delete(key);
      }
    }
  }

  public cleanupExpired(): void {
    const now = this.nowFn();

    for (const [key, bucket] of this.buckets) {
      bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < bucket.maxWindowMs);
      if (bucket.timestamps.length === 0) {
        this.buckets.delete(key);
      }
    }

    for (const [socketId, list] of this.violations) {
      const alive = list.filter((ts) => now - ts < GLOBAL_VIOLATION_WINDOW_MS);
      if (alive.length === 0) {
        this.violations.delete(socketId);
      } else {
        this.violations.set(socketId, alive);
      }
    }

    // پاک‌سازی وضعیت استیکرهای نبردهای قدیمی‌تر از ۱ ساعت
    const stickerTtlMs = 60 * 60_000;
    for (const [key, state] of this.battleStickers) {
      if (now - state.lastTouchedAt > stickerTtlMs) {
        this.battleStickers.delete(key);
      }
    }
  }

  public getTrackedCounts(): { buckets: number; violations: number; battleStickers: number } {
    return {
      buckets: this.buckets.size,
      violations: this.violations.size,
      battleStickers: this.battleStickers.size,
    };
  }

  public dispose(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
    this.buckets.clear();
    this.violations.clear();
    this.battleStickers.clear();
    this.violationLogs.length = 0;
  }

  public recordViolation(entry: {
    socketId: string;
    userId?: string | null;
    username?: string | null;
    eventName: string;
    errorCode: string;
  }): void {
    this.violationLogs.push({
      socketId: entry.socketId,
      userId: entry.userId ?? null,
      username: entry.username ?? null,
      eventName: entry.eventName,
      errorCode: entry.errorCode,
      timestamp: new Date(this.nowFn()).toISOString(),
    });
    if (this.violationLogs.length > MAX_VIOLATION_LOGS) {
      this.violationLogs.splice(0, this.violationLogs.length - MAX_VIOLATION_LOGS);
    }
  }

  public getRecentViolations(limit = 50): RateLimitViolationLog[] {
    const safeLimit = Math.max(1, Math.min(MAX_VIOLATION_LOGS, Math.floor(limit)));
    return this.violationLogs.slice(-safeLimit).reverse();
  }

  private peekWindow(
    key: string,
    rule: RateLimitRule,
    now: number,
  ): { allowed: boolean; retryAfterMs?: number } {
    const bucket = this.buckets.get(key);
    if (!bucket) return { allowed: true };

    const active = bucket.timestamps.filter((ts) => now - ts < rule.windowMs);
    bucket.timestamps = active;
    bucket.lastTouchedAt = now;

    if (active.length >= rule.max) {
      const oldest = active[0]!;
      const retryAfterMs = Math.max(1, rule.windowMs - (now - oldest));
      return { allowed: false, retryAfterMs };
    }
    return { allowed: true };
  }

  private recordTimestamp(key: string, windowMs: number, now: number): void {
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { timestamps: [], maxWindowMs: windowMs, lastTouchedAt: now };
      this.buckets.set(key, bucket);
    }
    bucket.maxWindowMs = Math.max(bucket.maxWindowMs, windowMs);
    bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < bucket.maxWindowMs);
    bucket.timestamps.push(now);
    bucket.lastTouchedAt = now;
  }

  private consumeWindow(
    key: string,
    rule: RateLimitRule,
    now: number,
  ): { allowed: boolean; retryAfterMs?: number } {
    const check = this.peekWindow(key, rule, now);
    if (!check.allowed) {
      return check;
    }
    this.recordTimestamp(key, rule.windowMs, now);
    return { allowed: true };
  }
}
