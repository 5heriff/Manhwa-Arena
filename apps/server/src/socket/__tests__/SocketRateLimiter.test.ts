import { describe, expect, it } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { GlobalChatService } from '../../services/GlobalChatService.js';
import {
  BATTLE_STICKER_COOLDOWN_MS,
  BATTLE_STICKER_MAX_PER_MATCH,
  GLOBAL_SOCKET_RULE,
  GLOBAL_VIOLATION_DISCONNECT_THRESHOLD,
  SocketRateLimiter,
} from '../SocketRateLimiter.js';

describe('SocketRateLimiter', () => {
  it('enforces global sliding window and signals disconnect after repeated violations', () => {
    let now = 10_000;
    const limiter = new SocketRateLimiter({ now: () => now, cleanupIntervalMs: 0 });

    for (let i = 0; i < GLOBAL_SOCKET_RULE.max; i += 1) {
      expect(limiter.checkGlobal('sock_1').allowed).toBe(true);
    }

    for (let v = 1; v <= GLOBAL_VIOLATION_DISCONNECT_THRESHOLD; v += 1) {
      const res = limiter.checkGlobal('sock_1');
      expect(res.allowed).toBe(false);
      expect(res.shouldDisconnect).toBe(false);
    }

    const finalRes = limiter.checkGlobal('sock_1');
    expect(finalRes.allowed).toBe(false);
    expect(finalRes.shouldDisconnect).toBe(true);

    // بعد از گذشت پنجره ۵ ثانیه‌ای دوباره مجاز می‌شود
    now += GLOBAL_SOCKET_RULE.windowMs + 1;
    expect(limiter.checkGlobal('sock_1').allowed).toBe(true);
    limiter.dispose();
  });

  it('enforces per-event limits for clan chat, match actions, challenges, and reports', () => {
    let now = 100_000;
    const limiter = new SocketRateLimiter({ now: () => now, cleanupIntervalMs: 0 });

    // clan:send_message: max 1 / 2s and 6 / 20s
    expect(limiter.checkEvent('clan:send_message', 'u1').allowed).toBe(true);
    expect(limiter.checkEvent('clan:send_message', 'u1').allowed).toBe(false);
    for (let i = 0; i < 5; i += 1) {
      now += 2_100;
      expect(limiter.checkEvent('clan:send_message', 'u1').allowed).toBe(true);
    }
    now += 2_100;
    // هفتمین پیام در کمتر از ۲۰ ثانیه رد می‌شود
    expect(limiter.checkEvent('clan:send_message', 'u1').allowed).toBe(false);

    // friend:challenge_send: 1 / 5s global, 1 / 10s same target
    expect(limiter.checkEvent('friend:challenge_send', 'u2', { targetKey: 't1' }).allowed).toBe(true);
    now += 5_100;
    expect(limiter.checkEvent('friend:challenge_send', 'u2', { targetKey: 't1' }).allowed).toBe(false);
    expect(limiter.checkEvent('friend:challenge_send', 'u2', { targetKey: 't2' }).allowed).toBe(true);

    // global_chat:report: 1 / 15s and 5 / 10min
    for (let i = 0; i < 5; i += 1) {
      expect(limiter.checkEvent('global_chat:report', 'u3').allowed).toBe(true);
      expect(limiter.checkEvent('global_chat:report', 'u3').allowed).toBe(false);
      now += 15_100;
    }
    expect(limiter.checkEvent('global_chat:report', 'u3').allowed).toBe(false);

    limiter.dispose();
  });

  it('enforces 3s cooldown and 15-sticker per-match limit on battle stickers', () => {
    let now = 50_000;
    const limiter = new SocketRateLimiter({ now: () => now, cleanupIntervalMs: 0 });

    for (let i = 0; i < BATTLE_STICKER_MAX_PER_MATCH; i += 1) {
      expect(limiter.checkBattleSticker('match_1', 'p1').allowed).toBe(true);
      expect(limiter.checkBattleSticker('match_1', 'p1').allowed).toBe(false);
      now += BATTLE_STICKER_COOLDOWN_MS;
    }

    // استیکر ۱۶م حتی بعد از گذشت کول‌داون رد می‌شود
    now += BATTLE_STICKER_COOLDOWN_MS * 2;
    const blocked = limiter.checkBattleSticker('match_1', 'p1');
    expect(blocked.allowed).toBe(false);
    expect(blocked.errorCode).toBe('STICKER_MATCH_LIMIT');

    // بازیکن دیگر در همان نبرد مستقل است
    expect(limiter.checkBattleSticker('match_1', 'p2').allowed).toBe(true);

    limiter.cleanupMatch('match_1');
    expect(limiter.getTrackedCounts().battleStickers).toBe(0);
    limiter.dispose();
  });
});

describe('GlobalChatService report buffer hardening', () => {
  it('deduplicates reporter+message and prevents one attacker from evicting other users reports', () => {
    const chat = new GlobalChatService({} as PrismaClient);

    // ۵ گزارش واقعی از کاربران دیگر
    for (let i = 0; i < 5; i += 1) {
      const res = chat.reportMessage(`honest_${i}`, {
        reportedUserId: 'bad_actor',
        messageId: `real_msg_${i}`,
        reason: 'فحاشی',
      });
      expect(res.reported).toBe(true);
    }

    // گزارش تکراری یک پیام توسط یک کاربر رد می‌شود
    expect(
      chat.reportMessage('honest_0', {
        reportedUserId: 'bad_actor',
        messageId: 'real_msg_0',
        reason: 'دوباره',
      }).reported,
    ).toBe(false);

    // مهاجم ۳۰ گزارش مختلف ثبت می‌کند -> فقط حداکثر ۱۰ گزارش از او نگه داشته می‌شود و گزارش‌های واقعی پاک نمی‌شوند
    for (let i = 0; i < 30; i += 1) {
      chat.reportMessage('attacker', {
        reportedUserId: `victim_${i}`,
        messageId: `spam_msg_${i}`,
        reason: 'اسپم گزارش',
      });
    }

    const reports = chat.getReports();
    const attackerReports = reports.filter((r) => r.reporterUserId === 'attacker');
    const honestReports = reports.filter((r) => r.reporterUserId.startsWith('honest_'));

    expect(attackerReports).toHaveLength(10);
    expect(honestReports).toHaveLength(5);
    expect(reports).toHaveLength(15);
  });
});
