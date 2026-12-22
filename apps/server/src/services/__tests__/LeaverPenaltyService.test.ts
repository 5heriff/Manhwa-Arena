import { afterEach, describe, expect, it } from 'vitest';
import {
  LEAVER_LOCKOUT_STRIKE_2_SEC,
  LEAVER_LOCKOUT_STRIKE_3_PLUS_SEC,
  LEAVER_WINDOW_MS,
  LeaverPenaltyService,
} from '../LeaverPenaltyService.js';

describe('LeaverPenaltyService', () => {
  let service: LeaverPenaltyService;

  afterEach(() => {
    service?.dispose();
  });

  it('applies escalating penalties: strike 1 warn (0s), strike 2 (120s), strike 3+ (600s)', () => {
    service = new LeaverPenaltyService();
    const t0 = 1_000_000;

    // Strike 1: warning only, no lockout
    const s1 = service.recordAbandonment('u1', t0);
    expect(s1.strikeCount).toBe(1);
    expect(s1.lockoutSec).toBe(0);
    expect(s1.lockoutUntil).toBeNull();
    expect(service.getLockoutStatus('u1', t0)).toEqual({
      locked: false,
      remainingSec: 0,
      lockoutUntil: null,
      strikeCount: 1,
    });

    // Strike 2: 120s lockout
    const t1 = t0 + 10_000;
    const s2 = service.recordAbandonment('u1', t1);
    expect(s2.strikeCount).toBe(2);
    expect(s2.lockoutSec).toBe(LEAVER_LOCKOUT_STRIKE_2_SEC);
    expect(s2.lockoutUntil).toBe(t1 + 120_000);
    expect(service.getLockoutStatus('u1', t1 + 30_000)).toEqual({
      locked: true,
      remainingSec: 90,
      lockoutUntil: t1 + 120_000,
      strikeCount: 2,
    });

    // Strike 3: 600s lockout
    const t2 = t1 + 200_000;
    const s3 = service.recordAbandonment('u1', t2);
    expect(s3.strikeCount).toBe(3);
    expect(s3.lockoutSec).toBe(LEAVER_LOCKOUT_STRIKE_3_PLUS_SEC);
    expect(s3.lockoutUntil).toBe(t2 + 600_000);
    expect(service.getLockoutStatus('u1', t2 + 100_000)).toEqual({
      locked: true,
      remainingSec: 500,
      lockoutUntil: t2 + 600_000,
      strikeCount: 3,
    });

    // Strike 4: stays at 600s lockout
    const t3 = t2 + 700_000;
    const s4 = service.recordAbandonment('u1', t3);
    expect(s4.strikeCount).toBe(4);
    expect(s4.lockoutSec).toBe(LEAVER_LOCKOUT_STRIKE_3_PLUS_SEC);
    expect(s4.lockoutUntil).toBe(t3 + 600_000);
  });

  it('expires strikes outside the 2-hour sliding window', () => {
    service = new LeaverPenaltyService();
    const t0 = 1_000_000;

    service.recordAbandonment('u1', t0);
    service.recordAbandonment('u1', t0 + 1_000);
    expect(service.getLockoutStatus('u1', t0 + 2_000).strikeCount).toBe(2);

    // After 2 hours + 1ms from first strike, first strike expires
    const afterFirstExpires = t0 + LEAVER_WINDOW_MS + 1;
    expect(service.getLockoutStatus('u1', afterFirstExpires).strikeCount).toBe(1);
    expect(service.getLockoutStatus('u1', afterFirstExpires).locked).toBe(false);

    // After 2 hours from second strike, all strikes are cleared
    const afterAllExpire = t0 + 1_000 + LEAVER_WINDOW_MS + 1;
    expect(service.getLockoutStatus('u1', afterAllExpire)).toEqual({
      locked: false,
      remainingSec: 0,
      lockoutUntil: null,
      strikeCount: 0,
    });

    // A new abandonment starts cleanly at strike 1 again
    const fresh = service.recordAbandonment('u1', afterAllExpire + 5_000);
    expect(fresh.strikeCount).toBe(1);
    expect(fresh.lockoutSec).toBe(0);
  });
});
