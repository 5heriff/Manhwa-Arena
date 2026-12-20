import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHARACTER_BY_ID, PVE_STAGES } from '@manhwa-arena/shared';
import { MatchManager } from '../MatchManager.js';

describe('MatchManager', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('sets all practice bot units to exact level 1 when player team is level 1', () => {
    vi.useFakeTimers();
    const mm = new MatchManager({ onEvents: vi.fn() });

    const { match } = mm.createBotMatch(
      'sock_1',
      'user_1',
      [
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
        { characterId: 'ryu_hanbin', level: 1 },
      ],
      undefined,
      { mode: 'practice' },
    );

    const botLevels = match.state.players.p2.units.map((u) => u.level);
    expect(botLevels).toEqual([1, 1, 1]);

    mm.cleanupMatch(match.matchId);
  });

  it('matches practice bot levels within ±1 of player average level', () => {
    vi.useFakeTimers();
    const mm = new MatchManager({ onEvents: vi.fn() });

    const { match } = mm.createBotMatch(
      'sock_2',
      'user_2',
      [
        { characterId: 'han_yoojin', level: 4 },
        { characterId: 'jin_taekyung', level: 5 },
        { characterId: 'ryu_hanbin', level: 6 },
      ],
      undefined,
      { mode: 'practice' },
    );

    for (const unit of match.state.players.p2.units) {
      expect(unit.level).toBeGreaterThanOrEqual(4);
      expect(unit.level).toBeLessThanOrEqual(6);
    }

    mm.cleanupMatch(match.matchId);
  });

  it('respects explicit level 1 botTeam in practice mode instead of rarity startLevel', () => {
    vi.useFakeTimers();
    const mm = new MatchManager({ onEvents: vi.fn() });

    const { match } = mm.createBotMatch(
      'sock_3',
      'user_3',
      [
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
        { characterId: 'ryu_hanbin', level: 1 },
      ],
      [
        { characterId: 'chung_myung', level: 1 },
        { characterId: 'arthur_leywin', level: 1 },
        { characterId: 'bai_xiaochun', level: 1 },
      ],
      { mode: 'practice' },
    );

    expect(match.state.players.p2.units.map((u) => u.level)).toEqual([1, 1, 1]);
    mm.cleanupMatch(match.matchId);
  });

  it('immediately closes practice match and clears all timers on handlePlayerLeave', async () => {
    vi.useFakeTimers();
    const onEvents = vi.fn();
    const mm = new MatchManager({ onEvents });

    const { match } = mm.createBotMatch(
      'sock_leave',
      'user_leave',
      [
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
        { characterId: 'ryu_hanbin', level: 1 },
      ],
      undefined,
      { mode: 'practice' },
    );

    const res = mm.handlePlayerLeave('sock_leave', match.matchId);
    expect(res.left).toBe(true);
    expect(mm.getMatch(match.matchId)).toBeUndefined();

    // No events should fire after leaving even well past the 18s turn timer and BotAI delays
    await vi.advanceTimersByTimeAsync(60_000);
    expect(onEvents).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('validates all 5 PvE stages and references valid characters from characters.json', () => {
    expect(PVE_STAGES).toHaveLength(5);
    expect(PVE_STAGES.map((s) => s.stage)).toEqual([1, 2, 3, 4, 5]);
    expect(PVE_STAGES[4]?.isBoss).toBe(true);

    for (const stage of PVE_STAGES) {
      expect(stage.enemies).toHaveLength(3);
      for (const enemy of stage.enemies) {
        expect(CHARACTER_BY_ID.has(enemy.characterId)).toBe(true);
        expect(enemy.level).toBe(stage.stage);
      }
      expect(stage.rewards.gold).toBeGreaterThan(0);
    }

    expect(PVE_STAGES[0]?.rewards).toEqual({ gold: 150 });
    expect(PVE_STAGES[1]?.rewards).toEqual({ gold: 250 });
    expect(PVE_STAGES[2]?.rewards).toEqual({ gold: 400, chestType: 'silver' });
    expect(PVE_STAGES[3]?.rewards).toEqual({ gold: 600, crystals: 10 });
    expect(PVE_STAGES[4]?.rewards).toEqual({ gold: 1000, chestType: 'gold' });
  });

  it('creates PvE match with exact stage enemy levels even below rarity startLevel', () => {
    vi.useFakeTimers();
    const mm = new MatchManager({ onEvents: vi.fn() });
    const stage5 = PVE_STAGES[4]!;

    const { match } = mm.createPveMatch(
      'sock_pve',
      'user_pve',
      [
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
        { characterId: 'ryu_hanbin', level: 1 },
      ],
      stage5,
    );

    expect(match.mode).toBe('pve');
    expect(match.pveStage).toBe(5);
    expect(match.state.players.p2.units.map((u) => u.characterId)).toEqual([
      'sung_jinwoo',
      'chung_myung',
      'kim_dokja',
    ]);
    expect(match.state.players.p2.units.map((u) => u.level)).toEqual([5, 5, 5]);
    mm.cleanupMatch(match.matchId);
  });

  it('preserves active match on socket disconnect and restores it on reconnect', async () => {
    vi.useFakeTimers();
    const onEvents = vi.fn();
    const mm = new MatchManager({ onEvents }, undefined, { reconnectGraceMs: 30_000 });

    const { match } = mm.createPvpMatch(
      {
        socketId: 'sock_p1_old',
        meta: { userId: 'u_p1', username: 'بازیکن ۱', trophies: 100 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
      {
        socketId: 'sock_p2',
        meta: { userId: 'u_p2', username: 'بازیکن ۲', trophies: 100 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
    );

    // قطع اتصال بازیکن ۱ نباید بلافاصله مسابقه را کنسل کند
    mm.handleDisconnect('sock_p1_old');
    expect(mm.getMatch(match.matchId)?.state.winner).toBeNull();
    expect(mm.getActiveMatchByUserId('u_p1')?.match.matchId).toBe(match.matchId);
    expect(mm.getMatch(match.matchId)?.playerSockets.p1).toBeUndefined();

    // بازیکن پس از ۱۰ ثانیه دوباره وصل می‌شود
    await vi.advanceTimersByTimeAsync(10_000);
    const reconnected = mm.reconnectPlayer('u_p1', 'sock_p1_new');
    expect(reconnected?.match.matchId).toBe(match.matchId);
    expect(reconnected?.side).toBe('p1');
    expect(mm.getMatch(match.matchId)?.playerSockets.p1).toBe('sock_p1_new');

    // حتی پس از گذشت مهلت قبلی، مسابقه نباید forfeit شده باشد
    await vi.advanceTimersByTimeAsync(30_000);
    expect(mm.getMatch(match.matchId)?.state.winner).toBeNull();

    mm.cleanupMatch(match.matchId);
  });

  it('forfeits PvP match after reconnect grace expires when player does not return', async () => {
    vi.useFakeTimers();
    const onEvents = vi.fn();
    const onMatchEnded = vi.fn();
    const mm = new MatchManager({ onEvents, onMatchEnded }, undefined, {
      reconnectGraceMs: 30_000,
    });

    const { match } = mm.createPvpMatch(
      {
        socketId: 'sock_p1',
        meta: { userId: 'u_p1', username: 'P1', trophies: 0 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
      {
        socketId: 'sock_p2',
        meta: { userId: 'u_p2', username: 'P2', trophies: 0 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
    );

    mm.handleDisconnect('sock_p1');
    await vi.advanceTimersByTimeAsync(30_000);

    expect(match.state.winner).toBe('p2');
    expect(onMatchEnded).toHaveBeenCalledTimes(1);
    expect(mm.getActiveMatchByUserId('u_p1')).toBeUndefined();
    expect(mm.getActiveMatchByUserId('u_p2')).toBeUndefined();
  });

  it('immediately forfeits PvP match on explicit handlePlayerLeave', () => {
    vi.useFakeTimers();
    const onMatchEnded = vi.fn();
    const mm = new MatchManager({ onEvents: vi.fn(), onMatchEnded });

    const { match } = mm.createPvpMatch(
      {
        socketId: 'sock_p1',
        meta: { userId: 'u_p1', username: 'P1', trophies: 0 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
      {
        socketId: 'sock_p2',
        meta: { userId: 'u_p2', username: 'P2', trophies: 0 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
    );

    const res = mm.handlePlayerLeave('sock_p1', match.matchId);
    expect(res.left).toBe(true);
    expect(match.state.winner).toBe('p2');
    expect(onMatchEnded).toHaveBeenCalledTimes(1);
    expect(mm.getActiveMatchByUserId('u_p1')).toBeUndefined();
  });
});
