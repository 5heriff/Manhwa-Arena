import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MatchmakingService,
  PERSIAN_BOT_NAMES,
  buildLevelMatchedBot,
  computeMatchmakingRating,
} from '../Matchmaking.js';

describe('MatchmakingService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('computes rating as 70% trophies + 30% team level sum', () => {
    expect(computeMatchmakingRating(1000, 10)).toBe(703);
    expect(computeMatchmakingRating(0, 3)).toBe(0.9);
  });

  it('builds a level-matched bot with a natural Persian name', () => {
    const bot = buildLevelMatchedBot(
      300,
      [
        { characterId: 'han_yoojin', level: 2 },
        { characterId: 'jin_taekyung', level: 2 },
        { characterId: 'ryu_hanbin', level: 2 },
      ],
      () => 0.25,
    );
    expect(PERSIAN_BOT_NAMES).toContain(bot.username);
    expect(bot.team).toHaveLength(3);
    expect(bot.trophies).toBeGreaterThanOrEqual(0);
  });

  it('builds a strictly level-1 common bot against a level-1 player team', () => {
    const bot = buildLevelMatchedBot(
      0,
      [
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
        { characterId: 'ryu_hanbin', level: 1 },
      ],
      () => 0.99,
    );
    expect(bot.team).toHaveLength(3);
    expect(bot.team.every((m) => m.level === 1)).toBe(true);
  });

  it('immediately matches new players (<3 matches) with a bot', () => {
    const onBotMatched = vi.fn();
    const onPvpMatched = vi.fn();
    const mm = new MatchmakingService({ onBotMatched, onPvpMatched });

    const res = mm.enqueue({
      socketId: 's1',
      dbUserId: 'u1',
      userId: 'ext1',
      username: 'آرش',
      trophies: 0,
      team: [
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
        { characterId: 'ryu_hanbin', level: 1 },
      ],
      totalMatchesPlayed: 2,
    });

    expect(res.immediateBot).toBe(true);
    expect(onBotMatched).toHaveBeenCalledTimes(1);
    expect(onPvpMatched).not.toHaveBeenCalled();
    mm.dispose();
  });

  it('pairs two compatible players in PvP queue', () => {
    const onBotMatched = vi.fn();
    const onPvpMatched = vi.fn();
    const mm = new MatchmakingService({ onBotMatched, onPvpMatched });

    const team = [
      { characterId: 'han_yoojin', level: 2 },
      { characterId: 'jin_taekyung', level: 2 },
      { characterId: 'ryu_hanbin', level: 2 },
    ];

    mm.enqueue({
      socketId: 's1',
      dbUserId: 'u1',
      userId: 'ext1',
      username: 'بازیکن۱',
      trophies: 200,
      team,
      totalMatchesPlayed: 5,
    });

    mm.enqueue({
      socketId: 's2',
      dbUserId: 'u2',
      userId: 'ext2',
      username: 'بازیکن۲',
      trophies: 240,
      team,
      totalMatchesPlayed: 6,
    });

    expect(onPvpMatched).toHaveBeenCalledTimes(1);
    expect(onBotMatched).not.toHaveBeenCalled();
    expect(mm.getQueueSize()).toBe(0);
    mm.dispose();
  });

  it('falls back to a Persian-named bot after 10 seconds with no opponent', () => {
    vi.useFakeTimers();
    const onBotMatched = vi.fn();
    const onPvpMatched = vi.fn();
    const mm = new MatchmakingService({ onBotMatched, onPvpMatched }, { botFallbackMs: 10_000 });

    mm.enqueue({
      socketId: 's1',
      dbUserId: 'u1',
      userId: 'ext1',
      username: 'بازیکن۱',
      trophies: 500,
      team: [
        { characterId: 'han_yoojin', level: 3 },
        { characterId: 'jin_taekyung', level: 3 },
        { characterId: 'ryu_hanbin', level: 3 },
      ],
      totalMatchesPlayed: 10,
    });

    expect(mm.getQueueSize()).toBe(1);
    vi.advanceTimersByTime(10_001);
    expect(onBotMatched).toHaveBeenCalledTimes(1);
    expect(mm.getQueueSize()).toBe(0);
    mm.dispose();
  });
});
