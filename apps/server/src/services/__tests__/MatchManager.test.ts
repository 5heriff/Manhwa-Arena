import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AUTO_END_TURN_DELAY_MS,
  CHARACTER_BY_ID,
  PVE_STAGES,
  STICKERS,
  TURN_DURATION_MS,
  TURN_DURATION_SECONDS,
} from '@manhwa-arena/shared';
import {
  AFK_FORFEIT_TIMEOUT_THRESHOLD,
  MATCH_INTRO_DELAY_MS,
  MatchManager,
  ROPE_PENALTY_TURN_DURATION_MS,
  resolveSharedArenaTheme,
  sanitizeBattleStateForClient,
} from '../MatchManager.js';

describe('resolveSharedArenaTheme', () => {
  it('picks the non-default theme when only one player has a custom theme', () => {
    expect(resolveSharedArenaTheme('theme_eclipse', 'theme_default')).toBe('theme_eclipse');
    expect(resolveSharedArenaTheme('theme_default', 'theme_blood_moon')).toBe('theme_blood_moon');
    expect(resolveSharedArenaTheme('theme_eclipse', null)).toBe('theme_eclipse');
    expect(resolveSharedArenaTheme(undefined, 'theme_blood_moon')).toBe('theme_blood_moon');
  });

  it('picks 50/50 randomly when both players have custom themes', () => {
    expect(resolveSharedArenaTheme('theme_eclipse', 'theme_blood_moon', () => 0.1)).toBe('theme_eclipse');
    expect(resolveSharedArenaTheme('theme_eclipse', 'theme_blood_moon', () => 0.9)).toBe('theme_blood_moon');
  });

  it('falls back to theme_default when neither player has a custom theme', () => {
    expect(resolveSharedArenaTheme('theme_default', 'theme_default')).toBe('theme_default');
    expect(resolveSharedArenaTheme(undefined, null)).toBe('theme_default');
  });
});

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

    // No events should fire after leaving even well past the 30s turn timer and BotAI delays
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
    expect(match.endReason).toBe('disconnect_timeout');
    expect(match.abandonedSide).toBe('p1');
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
    expect(match.endReason).toBe('forfeit');
    expect(match.abandonedSide).toBe('p1');
    expect(onMatchEnded).toHaveBeenCalledTimes(1);
    expect(mm.getActiveMatchByUserId('u_p1')).toBeUndefined();
  });

  it('uses a 30-second turn duration timer', async () => {
    vi.useFakeTimers();
    const onEvents = vi.fn();
    const mm = new MatchManager({ onEvents }, undefined, { introDelayMs: 0 });

    expect(TURN_DURATION_SECONDS).toBe(30);
    expect(TURN_DURATION_MS).toBe(30_000);

    const startTime = Date.now();
    const { match } = mm.createPvpMatch(
      {
        socketId: 'sock_t1',
        meta: { userId: 'u_t1', username: 'P1', trophies: 0 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
      {
        socketId: 'sock_t2',
        meta: { userId: 'u_t2', username: 'P2', trophies: 0 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
    );

    expect(match.turnDeadline - startTime).toBe(30_000);
    const initialSide = match.state.activeSide;

    // At 18s (old timeout) and 29.9s, turn must NOT have ended
    await vi.advanceTimersByTimeAsync(18_000);
    expect(match.state.activeSide).toBe(initialSide);
    await vi.advanceTimersByTimeAsync(11_900);
    expect(match.state.activeSide).toBe(initialSide);

    // At 30s, turn must auto-end and switch side
    await vi.advanceTimersByTimeAsync(100);
    expect(match.state.activeSide).not.toBe(initialSide);
    expect(onEvents).toHaveBeenCalled();

    mm.cleanupMatch(match.matchId);
  });

  it('auto-ends turn after 900ms when energy reaches 0 and no ultimate is ready', async () => {
    vi.useFakeTimers();
    const onEvents = vi.fn();
    const mm = new MatchManager({ onEvents });

    const { match } = mm.createPvpMatch(
      {
        socketId: 'sock_a1',
        meta: { userId: 'u_a1', username: 'P1', trophies: 0 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
      {
        socketId: 'sock_a2',
        meta: { userId: 'u_a2', username: 'P2', trophies: 0 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
    );

    const activeSide = match.state.activeSide;
    const player = match.state.players[activeSide];
    const enemySide = activeSide === 'p1' ? 'p2' : 'p1';
    const targetId = match.state.players[enemySide].units[0]!.instanceId;

    // Set energy so casting a single basic attack (cost 1) leaves energy at 0, with no aura
    const basicCost = CHARACTER_BY_ID.get(player.units[0]!.characterId)!.skills.basic.energyCost;
    player.energy = basicCost;
    for (const u of player.units) u.aura = 0;

    const actionRes = mm.handlePlayerAction(match.matchId, activeSide, {
      casterId: player.units[0]!.instanceId,
      skillSlot: 'basic',
      targetId,
    });
    expect(actionRes.ok).toBe(true);
    expect(player.energy).toBe(0);
    expect(mm.hasAnyExecutableAction(match.state, activeSide)).toBe(false);

    // Must wait ~900ms before handing off the turn (cinematic delay)
    expect(match.state.activeSide).toBe(activeSide);
    await vi.advanceTimersByTimeAsync(AUTO_END_TURN_DELAY_MS - 100);
    expect(match.state.activeSide).toBe(activeSide);

    await vi.advanceTimersByTimeAsync(100);
    expect(match.state.activeSide).toBe(enemySide);

    mm.cleanupMatch(match.matchId);
  });

  it('does NOT auto-end turn when energy reaches 0 but at least one alive hero has a ready ultimate', async () => {
    vi.useFakeTimers();
    const onEvents = vi.fn();
    const mm = new MatchManager({ onEvents });

    const { match } = mm.createPvpMatch(
      {
        socketId: 'sock_u1',
        meta: { userId: 'u_u1', username: 'P1', trophies: 0 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
      {
        socketId: 'sock_u2',
        meta: { userId: 'u_u2', username: 'P2', trophies: 0 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
    );

    const activeSide = match.state.activeSide;
    const player = match.state.players[activeSide];
    const enemySide = activeSide === 'p1' ? 'p2' : 'p1';
    const targetId = match.state.players[enemySide].units[0]!.instanceId;

    const basicCost = CHARACTER_BY_ID.get(player.units[0]!.characterId)!.skills.basic.energyCost;
    player.energy = basicCost;
    player.units[0]!.aura = 0;
    player.units[1]!.aura = 100; // Ultimate ready!
    player.units[2]!.aura = 0;

    const actionRes = mm.handlePlayerAction(match.matchId, activeSide, {
      casterId: player.units[0]!.instanceId,
      skillSlot: 'basic',
      targetId,
    });
    expect(actionRes.ok).toBe(true);
    expect(player.energy).toBe(0);
    expect(mm.hasAnyExecutableAction(match.state, activeSide)).toBe(true);

    // Wait well past 900ms — turn must remain with active player
    await vi.advanceTimersByTimeAsync(5_000);
    expect(match.state.activeSide).toBe(activeSide);

    // Manual end turn still works properly
    const endRes = mm.handleEndTurn(match.matchId, activeSide);
    expect(endRes.ok).toBe(true);
    expect(match.state.activeSide).toBe(enemySide);

    mm.cleanupMatch(match.matchId);
  });

  it('has 10 unique die-cut stickers with calloutText, imageUrl, and animationPreset', () => {
    expect(STICKERS).toHaveLength(10);
    const urls = new Set(STICKERS.map((s) => s.imageUrl));
    const presets = new Set(STICKERS.map((s) => s.animationPreset));
    expect(urls.size).toBe(10);
    expect(presets.size).toBe(10);
    for (const s of STICKERS) {
      expect(s.imageUrl).toMatch(/^\/assets\/cosmetics\/stickers\/sticker_[a-z]+\.webp$/);
      expect(s.calloutText.length).toBeGreaterThan(0);
    }
  });

  it('neutralizes rngSeed in sanitizeBattleStateForClient without mutating server state', () => {
    vi.useFakeTimers();
    const mm = new MatchManager({ onEvents: vi.fn() });
    const { match } = mm.createBotMatch('sock_rng', 'user_rng', undefined, undefined, {
      mode: 'bot',
      botDifficulty: 'master',
    });

    const originalSeed = match.state.rngSeed;
    expect(originalSeed).not.toBe(0);

    const sanitized = sanitizeBattleStateForClient(match.state);
    expect(sanitized.rngSeed).toBe(0);
    expect(match.state.rngSeed).toBe(originalSeed);
    expect((sanitized as unknown as Record<string, unknown>).botDifficulty).toBeUndefined();
    expect((sanitized as unknown as Record<string, unknown>).isBotMatch).toBeUndefined();

    mm.cleanupMatch(match.matchId);
  });

  it('shrinks turn timer to 10s after 2 consecutive timeouts and auto-forfeits AFK player after 4', async () => {
    vi.useFakeTimers();
    const onMatchEnded = vi.fn();
    const mm = new MatchManager({ onEvents: vi.fn(), onMatchEnded });

    const { match } = mm.createPvpMatch(
      {
        socketId: 'sp1',
        meta: { userId: 'u1', username: 'P1', trophies: 500 },
        team: [
          { characterId: 'han_yoojin', level: 3 },
          { characterId: 'jin_taekyung', level: 3 },
          { characterId: 'ryu_hanbin', level: 3 },
        ],
      },
      {
        socketId: 'sp2',
        meta: { userId: 'u2', username: 'P2', trophies: 500 },
        team: [
          { characterId: 'han_yoojin', level: 3 },
          { characterId: 'jin_taekyung', level: 3 },
          { characterId: 'ryu_hanbin', level: 3 },
        ],
      },
    );

    const afkSide = match.state.activeSide;
    const otherSide = afkSide === 'p1' ? 'p2' : 'p1';

    // 1st timeout for afkSide
    mm.handleEndTurn(match.matchId, afkSide, { isTimeout: true });
    expect(match.consecutiveTimeouts[afkSide]).toBe(1);
    mm.handleEndTurn(match.matchId, otherSide); // otherSide plays normally

    // 2nd timeout for afkSide -> next turn for afkSide must use 10s penalty timer
    mm.handleEndTurn(match.matchId, afkSide, { isTimeout: true });
    expect(match.consecutiveTimeouts[afkSide]).toBe(2);
    const beforeOtherEnd = Date.now();
    mm.handleEndTurn(match.matchId, otherSide);
    expect(match.turnDeadline - beforeOtherEnd).toBeLessThanOrEqual(ROPE_PENALTY_TURN_DURATION_MS + 50);

    // 3rd timeout for afkSide
    mm.handleEndTurn(match.matchId, afkSide, { isTimeout: true });
    expect(match.consecutiveTimeouts[afkSide]).toBe(3);
    mm.handleEndTurn(match.matchId, otherSide);

    // 4th timeout for afkSide -> auto-forfeit
    mm.handleEndTurn(match.matchId, afkSide, { isTimeout: true });
    expect(match.consecutiveTimeouts[afkSide]).toBe(AFK_FORFEIT_TIMEOUT_THRESHOLD);
    expect(match.state.winner).toBe(otherSide);
    expect(match.endedByForfeit).toBe(true);
    expect(match.endReason).toBe('afk_timeout');
    expect(match.abandonedSide).toBe(afkSide);
    expect(onMatchEnded).toHaveBeenCalledTimes(1);

    mm.cleanupMatch(match.matchId);
  });

  it('prevents multi-tab fake win on handlePlayerLeave when a second tab sends leave', () => {
    const onEvents = vi.fn();
    const onMatchEnded = vi.fn();
    const mm = new MatchManager({ onEvents, onMatchEnded });

    const { match } = mm.createPvpMatch(
      {
        socketId: 'sock_p1_tab1',
        meta: { userId: 'u_p1', username: 'P1', trophies: 100 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
      {
        socketId: 'sock_p2_tab1',
        meta: { userId: 'u_p2', username: 'P2', trophies: 100 },
        team: [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
      },
    );

    // تب دومِ P1 با socketId متفاوت سعی می‌کند خارج شود -> نباید P2 بازنده شود
    const wrongSideRes = mm.handlePlayerLeave('sock_p1_tab2', match.matchId, {
      side: 'p2',
      userId: 'u_p1',
    });
    expect(wrongSideRes.left).toBe(false);
    expect(match.state.winner).toBeNull();

    // خروج از تب دومِ P1 با سمت واقعی خودش (p1) باید فقط P1 را بازنده کند
    const validRes = mm.handlePlayerLeave('sock_p1_tab2', match.matchId, {
      side: 'p1',
      userId: 'u_p1',
    });
    expect(validRes.left).toBe(true);
    expect(match.abandonedSide).toBe('p1');
    expect(match.state.winner).toBe('p2');
    mm.cleanupMatch(match.matchId);
  });

  it('delays bot turn 1 action until after introDelayMs plus natural think delay', async () => {
    vi.useFakeTimers();
    const onEvents = vi.fn();
    const mm = new MatchManager({ onEvents }, undefined, {
      introDelayMs: MATCH_INTRO_DELAY_MS,
      botDelayScale: 1,
    });

    expect(MATCH_INTRO_DELAY_MS).toBe(2400);

    const startTime = Date.now();
    const stage5 = PVE_STAGES[4]!;
    const { match } = mm.createPveMatch(
      'sock_bot_intro',
      'user_bot_intro',
      [
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
        { characterId: 'ryu_hanbin', level: 1 },
      ],
      stage5,
    );

    // در مرحله ۵ برج چالش تیم ربات سریع‌تر است و نوبت ۱ را شروع می‌کند
    expect(match.isBotMatch).toBe(true);
    expect(match.state.activeSide).toBe(match.botSide);
    expect(match.turnDeadline - startTime).toBe(TURN_DURATION_MS + MATCH_INTRO_DELAY_MS);

    // قبل از پایان introDelayMs هیچ اکشنی نباید اجرا شود
    await vi.advanceTimersByTimeAsync(MATCH_INTRO_DELAY_MS - 1);
    expect(onEvents).not.toHaveBeenCalled();

    // در طول حداقل مکث فکر کردن ابتدای نوبت ربات (1300ms) نیز نباید اکشنی اجرا شود
    await vi.advanceTimersByTimeAsync(1_200);
    expect(onEvents).not.toHaveBeenCalled();

    // پس از سپری شدن introDelayMs و سقف مکث فکر کردن ربات (2400ms)، باید اولین اکشن اجرا شده باشد
    await vi.advanceTimersByTimeAsync(1_300);
    expect(onEvents).toHaveBeenCalled();
    expect(match.actedInCurrentTurn || match.state.activeSide !== match.botSide).toBe(true);

    // پاک‌سازی کامل تمام تایمرهای ربات و نوبت
    mm.cleanupMatch(match.matchId);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('applies tiered botDifficulty across all 5 PvE stages', () => {
    vi.useFakeTimers();
    const expectedDifficulties = ['novice', 'intermediate', 'intermediate', 'skilled', 'master'];
    expect(PVE_STAGES.map((s) => s.botDifficulty)).toEqual(expectedDifficulties);

    const mm = new MatchManager({ onEvents: vi.fn() });
    for (let i = 0; i < PVE_STAGES.length; i += 1) {
      const stage = PVE_STAGES[i]!;
      const { match } = mm.createPveMatch(
        `sock_pve_diff_${i}`,
        `user_pve_diff_${i}`,
        [
          { characterId: 'han_yoojin', level: 1 },
          { characterId: 'jin_taekyung', level: 1 },
          { characterId: 'ryu_hanbin', level: 1 },
        ],
        stage,
      );
      expect(match.botDifficulty).toBe(expectedDifficulties[i]);
      expect(match.participants.p2.username).toBe(stage.enemyNameFa || stage.titleFa);
      mm.cleanupMatch(match.matchId);
    }
  });

  it('preserves avgPlayerLevel - 1 reduction for novice bots in ranked bot mode even for rare/epic heroes', () => {
    vi.useFakeTimers();
    const mm = new MatchManager({ onEvents: vi.fn() });

    const { match } = mm.createBotMatch(
      'sock_novice_bot',
      'user_novice_bot',
      [
        { characterId: 'han_yoojin', level: 3 },
        { characterId: 'jin_taekyung', level: 3 },
        { characterId: 'ryu_hanbin', level: 3 },
      ],
      [
        { characterId: 'jin_muwon', level: 2 }, // rare (startLevel 3)
        { characterId: 'arthur_leywin', level: 2 }, // epic (startLevel 5)
        { characterId: 'khun_aguero', level: 2 }, // rare (startLevel 3)
      ],
      {
        mode: 'bot',
        botDifficulty: 'novice',
      },
    );

    expect(match.state.players.p2.units.map((u) => u.level)).toEqual([2, 2, 2]);
    mm.cleanupMatch(match.matchId);
  });
});
