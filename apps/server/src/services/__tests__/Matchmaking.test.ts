import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHARACTER_BY_ID } from '@manhwa-arena/shared';
import {
  BOT_FALLBACK_MAX_MS,
  BOT_FALLBACK_MIN_MS,
  FIRST_MATCH_BOT_FALLBACK_MAX_MS,
  FIRST_MATCH_BOT_FALLBACK_MIN_MS,
  MatchmakingService,
  NATURAL_BOT_NAMES,
  PVP_REMATCH_COOLDOWN_MS,
  TournamentMatchmakingService,
  buildLevelMatchedBot,
  buildTournamentBot,
  computeBotFallbackDelayMs,
  computeEffectiveTeamLevel,
  computeMatchmakingRating,
  pickNaturalBotName,
  resolveLeagueBotFloorLevel,
} from '../Matchmaking.js';

describe('botNames', () => {
  it('contains at least 60 unique natural gamer/manhwa names', () => {
    expect(NATURAL_BOT_NAMES.length).toBeGreaterThanOrEqual(60);
    expect(new Set(NATURAL_BOT_NAMES).size).toBe(NATURAL_BOT_NAMES.length);
  });

  it('does not include any old cliché bot names', () => {
    const bannedCliches = [
      'میدنایت فایتر',
      'آرش کماندار',
      'سهراب سایه‌رو',
      'کیانا جادوگر',
      'پارسا شکارچی',
      'نیما شمشیرزن',
      'هلیا ستاره‌بین',
      'رادین طوفان',
      'سارا تیرانداز',
      'امیرحسین افسونگر',
      'نگین تیغ‌زن',
      'کامیار سایه',
      'ملیکا نگهبان',
      'برسام آتشین',
      'تارا نقابدار',
      'دانیال گرگ',
      'پرنیان مهتاب',
    ];
    for (const oldName of bannedCliches) {
      expect(NATURAL_BOT_NAMES).not.toContain(oldName);
    }
  });

  it('never picks the player own username when excluded', () => {
    const targetName = NATURAL_BOT_NAMES[0]!;
    for (let i = 0; i < 50; i += 1) {
      const picked = pickNaturalBotName(() => i / 50, targetName);
      expect(picked).not.toBe(targetName);
    }
  });
});

describe('MatchmakingService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('computes rating as 70% trophies + 30% team level sum', () => {
    expect(computeMatchmakingRating(1000, 10)).toBe(703);
    expect(computeMatchmakingRating(0, 3)).toBe(0.9);
  });

  it('computes randomized botFallbackDelayMs inside required ranges', () => {
    expect(computeBotFallbackDelayMs(0, () => 0)).toBe(FIRST_MATCH_BOT_FALLBACK_MIN_MS);
    expect(computeBotFallbackDelayMs(0, () => 0.9999)).toBeLessThanOrEqual(
      FIRST_MATCH_BOT_FALLBACK_MAX_MS,
    );
    expect(computeBotFallbackDelayMs(1, () => 0)).toBe(BOT_FALLBACK_MIN_MS);
    expect(computeBotFallbackDelayMs(1, () => 0.9999)).toBeLessThanOrEqual(BOT_FALLBACK_MAX_MS);

    for (let i = 0; i < 100; i += 1) {
      const firstDelay = computeBotFallbackDelayMs(0);
      expect(firstDelay).toBeGreaterThanOrEqual(8_000);
      expect(firstDelay).toBeLessThanOrEqual(14_000);

      const normalDelay = computeBotFallbackDelayMs(5);
      expect(normalDelay).toBeGreaterThanOrEqual(50_000);
      expect(normalDelay).toBeLessThanOrEqual(72_000);
    }
  });

  it('builds a level-matched bot with natural name, own-team avatar, frame, and banner', () => {
    const bot = buildLevelMatchedBot(
      1500,
      [
        { characterId: 'han_yoojin', level: 5 },
        { characterId: 'jin_taekyung', level: 5 },
        { characterId: 'ryu_hanbin', level: 5 },
      ],
      () => 0.25,
      { excludeUsername: 'آرش' },
    );

    expect(NATURAL_BOT_NAMES).toContain(bot.username);
    expect(bot.username).not.toBe('آرش');
    expect(bot.team).toHaveLength(3);
    expect(bot.team.map((m) => m.characterId)).toContain(bot.avatarHeroId);
    expect(bot.frameId).toBeTruthy();
    expect(bot.bannerId).toBeTruthy();
    expect(bot.difficulty).toBe('master');
    // کف لیگ در ۱۵۰۰ کاپ (رنک S) سطح ۶ است
    expect(bot.team.every((m) => m.level === 6)).toBe(true);
  });

  it('computes effective team level to stop sandbagging ([7, 1, 1] -> 6)', () => {
    expect(
      computeEffectiveTeamLevel([
        { characterId: 'han_yoojin', level: 5 },
        { characterId: 'jin_taekyung', level: 5 },
        { characterId: 'ryu_hanbin', level: 5 },
      ]),
    ).toBe(5);
    expect(
      computeEffectiveTeamLevel([
        { characterId: 'sung_jinwoo', level: 7 },
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
      ]),
    ).toBe(6);
    expect(computeEffectiveTeamLevel([])).toBe(1);
  });

  it('resolves league bot floor levels across all 5 trophy tiers', () => {
    expect(resolveLeagueBotFloorLevel(0)).toBe(1);
    expect(resolveLeagueBotFloorLevel(199)).toBe(1);
    expect(resolveLeagueBotFloorLevel(200)).toBe(2);
    expect(resolveLeagueBotFloorLevel(499)).toBe(2);
    expect(resolveLeagueBotFloorLevel(500)).toBe(4);
    expect(resolveLeagueBotFloorLevel(999)).toBe(4);
    expect(resolveLeagueBotFloorLevel(1000)).toBe(6);
    expect(resolveLeagueBotFloorLevel(1999)).toBe(6);
    expect(resolveLeagueBotFloorLevel(2000)).toBe(8);
    expect(resolveLeagueBotFloorLevel(3500)).toBe(8);
  });

  it('pitted against 2000+ trophy low-level players, builds at least lv8 synergistic bot with epic/legendary hero', () => {
    let seed = 424242;
    const seededRng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const lowTeam = [
      { characterId: 'han_yoojin', level: 1 },
      { characterId: 'jin_taekyung', level: 2 },
      { characterId: 'ryu_hanbin', level: 1 },
    ];

    for (let i = 0; i < 30; i += 1) {
      const bot = buildLevelMatchedBot(2100, lowTeam, seededRng);
      expect(bot.difficulty).toBe('master');
      expect(bot.team).toHaveLength(3);
      expect(bot.team.every((m) => m.level >= 8)).toBe(true);

      const defs = bot.team.map((m) => CHARACTER_BY_ID.get(m.characterId)!);
      const hasHighRarity = defs.some((d) => d.rarity === 'epic' || d.rarity === 'legendary');
      expect(hasHighRarity).toBe(true);

      const factionCounts = new Map<string, number>();
      for (const d of defs) {
        factionCounts.set(d.faction, (factionCounts.get(d.faction) ?? 0) + 1);
      }
      expect(Math.max(...factionCounts.values())).toBeGreaterThanOrEqual(2);
    }
  });

  it('escalates difficulty on 3+ win streak, adds +1 level in master, and blocks loss-streak downgrade at 1000+', () => {
    const teamLv5 = [
      { characterId: 'han_yoojin', level: 5 },
      { characterId: 'jin_taekyung', level: 5 },
      { characterId: 'ryu_hanbin', level: 5 },
    ];

    // 700 کاپ: پایه skilled -> با ۳ برد متوالی به master ارتقا و سطح ربات +۱ می‌شود (۶)
    const winStreakBot = buildLevelMatchedBot(700, teamLv5, () => 0.4, {
      recentWinStreak: 3,
    });
    expect(winStreakBot.difficulty).toBe('master');
    expect(winStreakBot.team.every((m) => m.level === 6)).toBe(true);

    // سقف maxLevel کاتالوگ (۱۲) نباید شکسته شود
    const lv12Team = [
      { characterId: 'han_yoojin', level: 12 },
      { characterId: 'jin_taekyung', level: 12 },
      { characterId: 'ryu_hanbin', level: 12 },
    ];
    const cappedBot = buildLevelMatchedBot(2200, lv12Team, () => 0.4, {
      recentWinStreak: 4,
    });
    expect(cappedBot.team.every((m) => m.level === 12)).toBe(true);

    // ۲+ باخت متوالی در ۱۵۰۰ کاپ نباید سختی را پایین بیاورد
    const noDowngradeBot = buildLevelMatchedBot(1500, teamLv5, () => 0.4, {
      recentLossStreak: 3,
    });
    expect(noDowngradeBot.difficulty).toBe('master');
    expect(noDowngradeBot.team.every((m) => m.level === 6)).toBe(true);
  });

  it('does not protect high-trophy lv1 players with newbie shield and ignores levelDiff at 1000+ trophies', () => {
    const onPvpMatched = vi.fn();
    const mm = new MatchmakingService(
      { onPvpMatched, onBotMatched: vi.fn() },
      { botFallbackMs: 60_000 },
    );

    mm.enqueue({
      socketId: 's_sandbag',
      dbUserId: 'u_sandbag',
      userId: 'e_sandbag',
      username: 'سندبگ',
      trophies: 1500,
      team: [
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
        { characterId: 'ryu_hanbin', level: 1 },
      ],
      totalMatchesPlayed: 40,
    });

    mm.enqueue({
      socketId: 's_real',
      dbUserId: 'u_real',
      userId: 'e_real',
      username: 'حریف_واقعی',
      trophies: 1450,
      team: [
        { characterId: 'sung_jinwoo', level: 7 },
        { characterId: 'chung_myung', level: 7 },
        { characterId: 'kim_dokja', level: 7 },
      ],
      totalMatchesPlayed: 80,
    });

    expect(onPvpMatched).toHaveBeenCalledTimes(1);
    expect(mm.getQueueSize()).toBe(0);
    mm.dispose();
  });

  it('blocks [4, 1, 1] sandbagger from matching [1, 1, 1] newbie even after 40 seconds', () => {
    vi.useFakeTimers();
    const onPvpMatched = vi.fn();
    const mm = new MatchmakingService(
      { onPvpMatched, onBotMatched: vi.fn() },
      { botFallbackMs: 60_000, scanIntervalMs: 2_000 },
    );

    mm.enqueue({
      socketId: 's_sandbag_411',
      dbUserId: 'u_sandbag_411',
      userId: 'e_sandbag_411',
      username: 'سندبگ_۴۱۱',
      trophies: 150,
      team: [
        { characterId: 'han_yoojin', level: 4 },
        { characterId: 'jin_taekyung', level: 1 },
        { characterId: 'ryu_hanbin', level: 1 },
      ],
      totalMatchesPlayed: 15,
    });

    mm.enqueue({
      socketId: 's_newbie_111',
      dbUserId: 'u_newbie_111',
      userId: 'e_newbie_111',
      username: 'تازه‌وارد_۱۱۱',
      trophies: 100,
      team: [
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
        { characterId: 'ryu_hanbin', level: 1 },
      ],
      totalMatchesPlayed: 3,
    });

    vi.advanceTimersByTime(40_000);
    expect(onPvpMatched).not.toHaveBeenCalled();
    expect(mm.getQueueSize()).toBe(2);
    mm.dispose();
  });

  it('blocks [7, 1, 1] sandbagger (effective 6) from matching [3, 3, 3] (effective 3) even after 40 seconds', () => {
    vi.useFakeTimers();
    const onPvpMatched = vi.fn();
    const mm = new MatchmakingService(
      { onPvpMatched, onBotMatched: vi.fn() },
      { botFallbackMs: 60_000, scanIntervalMs: 2_000 },
    );

    mm.enqueue({
      socketId: 's_sandbag_711',
      dbUserId: 'u_sandbag_711',
      userId: 'e_sandbag_711',
      username: 'سندبگ_۷۱۱',
      trophies: 500,
      team: [
        { characterId: 'sung_jinwoo', level: 7 },
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
      ],
      totalMatchesPlayed: 25,
    });

    mm.enqueue({
      socketId: 's_fair_333',
      dbUserId: 'u_fair_333',
      userId: 'e_fair_333',
      username: 'متعادل_۳۳۳',
      trophies: 500,
      team: [
        { characterId: 'han_yoojin', level: 3 },
        { characterId: 'jin_taekyung', level: 3 },
        { characterId: 'ryu_hanbin', level: 3 },
      ],
      totalMatchesPlayed: 20,
    });

    vi.advanceTimersByTime(40_000);
    expect(onPvpMatched).not.toHaveBeenCalled();
    expect(mm.getQueueSize()).toBe(2);
    mm.dispose();
  });

  it('passes recentWinStreak from queue entry into bot fallback', () => {
    vi.useFakeTimers();
    const onBotMatched = vi.fn();
    const mm = new MatchmakingService(
      { onPvpMatched: vi.fn(), onBotMatched },
      { botFallbackMs: 5_000, rng: () => 0.4 },
    );

    mm.enqueue({
      socketId: 's_streak',
      dbUserId: 'u_streak',
      userId: 'e_streak',
      username: 'وین‌استریک',
      trophies: 750,
      team: [
        { characterId: 'han_yoojin', level: 5 },
        { characterId: 'jin_taekyung', level: 5 },
        { characterId: 'ryu_hanbin', level: 5 },
      ],
      totalMatchesPlayed: 20,
      recentWinStreak: 3,
    });

    vi.advanceTimersByTime(5_100);
    expect(onBotMatched).toHaveBeenCalledTimes(1);
    const bot = onBotMatched.mock.calls[0]?.[1];
    expect(bot?.difficulty).toBe('master');
    expect(bot?.team.every((m: { level: number }) => m.level === 6)).toBe(true);
    mm.dispose();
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
    expect(bot.difficulty).toBe('novice');
  });

  it('excludes healers from novice bot teams (even at level 1 common pool) while master stays exact avgPlayerLevel', () => {
    let seed = 987654;
    const seededRng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };

    const lv1Team = [
      { characterId: 'han_yoojin', level: 1 },
      { characterId: 'jin_taekyung', level: 1 },
      { characterId: 'ryu_hanbin', level: 1 },
    ];
    const lv6Team = [
      { characterId: 'han_yoojin', level: 6 },
      { characterId: 'jin_taekyung', level: 6 },
      { characterId: 'ryu_hanbin', level: 6 },
    ];

    for (let i = 0; i < 60; i += 1) {
      const noviceLv1 = buildLevelMatchedBot(0, lv1Team, seededRng, { difficulty: 'novice' });
      expect(noviceLv1.team).toHaveLength(3);
      expect(
        noviceLv1.team.every((m) => CHARACTER_BY_ID.get(m.characterId)?.role !== 'healer'),
      ).toBe(true);

      const noviceLv6 = buildLevelMatchedBot(100, lv6Team, seededRng, { difficulty: 'novice' });
      expect(noviceLv6.team).toHaveLength(3);
      expect(
        noviceLv6.team.every((m) => CHARACTER_BY_ID.get(m.characterId)?.role !== 'healer'),
      ).toBe(true);

      const masterLv6 = buildLevelMatchedBot(1500, lv6Team, seededRng, { difficulty: 'master' });
      expect(masterLv6.difficulty).toBe('master');
      expect(masterLv6.team.every((m) => m.level === 6)).toBe(true);
    }
  });

  it('does NOT immediately match new players with 1-2 games; only first game uses 8-14s fallback', () => {
    vi.useFakeTimers();
    const onBotMatched = vi.fn();
    const onPvpMatched = vi.fn();
    const mm = new MatchmakingService({ onBotMatched, onPvpMatched }, { rng: () => 0.5 });

    // بازی دوم (totalMatchesPlayed = 1) نباید فوری بات بگیرد
    const resNormal = mm.enqueue({
      socketId: 's_normal',
      dbUserId: 'u_normal',
      userId: 'ext_normal',
      username: 'بازیکن_دوم',
      trophies: 100,
      team: [
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
        { characterId: 'ryu_hanbin', level: 1 },
      ],
      totalMatchesPlayed: 1,
    });
    expect(resNormal.immediateBot).toBe(false);
    expect(resNormal.botFallbackDelayMs).toBeGreaterThanOrEqual(50_000);
    expect(resNormal.botFallbackDelayMs).toBeLessThanOrEqual(72_000);
    expect(onBotMatched).not.toHaveBeenCalled();
    mm.cancel('s_normal');

    // بازی اول (totalMatchesPlayed = 0) با تایمر 8 تا 14 ثانیه و سطح novice
    const resFirst = mm.enqueue({
      socketId: 's_first',
      dbUserId: 'u_first',
      userId: 'ext_first',
      username: 'تازه‌وارد',
      trophies: 0,
      team: [
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
        { characterId: 'ryu_hanbin', level: 1 },
      ],
      totalMatchesPlayed: 0,
    });
    expect(resFirst.immediateBot).toBe(false);
    expect(resFirst.botFallbackDelayMs).toBeGreaterThanOrEqual(8_000);
    expect(resFirst.botFallbackDelayMs).toBeLessThanOrEqual(14_000);

    // تا قبل از پایان تایمر (11s با rng=0.5) اگر حریف واقعی نباشد، بات نمی‌آید
    vi.advanceTimersByTime(10_900);
    expect(onBotMatched).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(onBotMatched).toHaveBeenCalledTimes(1);
    expect(onBotMatched.mock.calls[0]?.[1]?.difficulty).toBe('novice');

    mm.dispose();
  });

  it('uses expanding search window to match real players before bot fallback', () => {
    vi.useFakeTimers();
    const onBotMatched = vi.fn();
    const onPvpMatched = vi.fn();
    const mm = new MatchmakingService(
      { onBotMatched, onPvpMatched },
      { rng: () => 0.5, scanIntervalMs: 2_000 },
    );

    const teamLv3 = [
      { characterId: 'han_yoojin', level: 3 },
      { characterId: 'jin_taekyung', level: 3 },
      { characterId: 'ryu_hanbin', level: 3 },
    ];
    const teamLv5 = [
      { characterId: 'han_yoojin', level: 5 },
      { characterId: 'jin_taekyung', level: 5 },
      { characterId: 'ryu_hanbin', level: 5 },
    ];

    mm.enqueue({
      socketId: 's1',
      dbUserId: 'u1',
      userId: 'ext1',
      username: 'بازیکن۱',
      trophies: 500,
      team: teamLv3,
      totalMatchesPlayed: 10,
    });

    // اختلاف کاپ 220 و اختلاف لول 2: در بازه 0..18s نباید مچ شود
    mm.enqueue({
      socketId: 's2',
      dbUserId: 'u2',
      userId: 'ext2',
      username: 'بازیکن۲',
      trophies: 720,
      team: teamLv5,
      totalMatchesPlayed: 12,
    });

    expect(onPvpMatched).not.toHaveBeenCalled();
    expect(mm.getQueueSize()).toBe(2);

    // در بازه 18..38s اختلاف کاپ <= 280 و اختلاف لول <= 2.5 مجاز است -> باید مچ شوند!
    vi.advanceTimersByTime(18_000);
    expect(onPvpMatched).toHaveBeenCalledTimes(1);
    expect(onBotMatched).not.toHaveBeenCalled();
    expect(mm.getQueueSize()).toBe(0);

    mm.dispose();
  });

  it('enforces hard level and trophy caps even after 38 seconds (never matches lv1 vs lv4)', () => {
    vi.useFakeTimers();
    const onBotMatched = vi.fn();
    const onPvpMatched = vi.fn();
    const mm = new MatchmakingService(
      { onBotMatched, onPvpMatched },
      { rng: () => 0.9, scanIntervalMs: 2_000 },
    );

    mm.enqueue({
      socketId: 's_newbie',
      dbUserId: 'u_newbie',
      userId: 'ext_newbie',
      username: 'تازه‌کار',
      trophies: 100,
      team: [
        { characterId: 'han_yoojin', level: 1 },
        { characterId: 'jin_taekyung', level: 1 },
        { characterId: 'ryu_hanbin', level: 1 },
      ],
      totalMatchesPlayed: 5,
    });

    mm.enqueue({
      socketId: 's_veteran',
      dbUserId: 'u_veteran',
      userId: 'ext_veteran',
      username: 'کهنه‌کار',
      trophies: 250,
      team: [
        { characterId: 'han_yoojin', level: 4 },
        { characterId: 'jin_taekyung', level: 4 },
        { characterId: 'ryu_hanbin', level: 4 },
      ],
      totalMatchesPlayed: 30,
    });

    // حتی بعد از ۴۰ ثانیه، لول ۱ نباید با لول ۴ مچ شود
    vi.advanceTimersByTime(40_000);
    expect(onPvpMatched).not.toHaveBeenCalled();

    // باید منتظر فالبک ربات هم‌سطح بماند
    expect(mm.getQueueSize()).toBe(2);
    mm.dispose();
  });

  it('uses Math.max(waitA, waitB) so a long-waiting player matches a newly joined player within expanded window', () => {
    vi.useFakeTimers();
    const onBotMatched = vi.fn();
    const onPvpMatched = vi.fn();
    const mm = new MatchmakingService(
      { onBotMatched, onPvpMatched },
      { rng: () => 0.9, scanIntervalMs: 2_000 },
    );

    mm.enqueue({
      socketId: 's_waiter',
      dbUserId: 'u_waiter',
      userId: 'ext_waiter',
      username: 'منتظر',
      trophies: 800,
      team: [
        { characterId: 'han_yoojin', level: 5 },
        { characterId: 'jin_taekyung', level: 5 },
        { characterId: 'ryu_hanbin', level: 5 },
      ],
      totalMatchesPlayed: 20,
    });

    // بازیکن منتظر ۴۰ ثانیه صبر کرده است
    vi.advanceTimersByTime(40_000);
    expect(onBotMatched).not.toHaveBeenCalled();

    // بازیکن جدید با اختلاف کاپ ۲۰۰ و لول ۲ وارد می‌شود -> با Math.max(40, 0) باید مچ شوند!
    mm.enqueue({
      socketId: 's_new_join',
      dbUserId: 'u_new_join',
      userId: 'ext_new_join',
      username: 'تازه‌وارد_صف',
      trophies: 600,
      team: [
        { characterId: 'han_yoojin', level: 3 },
        { characterId: 'jin_taekyung', level: 3 },
        { characterId: 'ryu_hanbin', level: 3 },
      ],
      totalMatchesPlayed: 15,
    });

    expect(onPvpMatched).toHaveBeenCalledTimes(1);
    expect(mm.getQueueSize()).toBe(0);
    mm.dispose();
  });

  it('matches non-newbie players within late cap (levelDiff <= 2.0, trophyDiff <= 450) at 38s', () => {
    vi.useFakeTimers();
    const onBotMatched = vi.fn();
    const onPvpMatched = vi.fn();
    const mm = new MatchmakingService(
      { onBotMatched, onPvpMatched },
      { rng: () => 0.9, scanIntervalMs: 2_000 },
    );

    mm.enqueue({
      socketId: 's1',
      dbUserId: 'u1',
      userId: 'ext1',
      username: 'بازیکن۱',
      trophies: 500,
      team: [
        { characterId: 'han_yoojin', level: 4 },
        { characterId: 'jin_taekyung', level: 4 },
        { characterId: 'ryu_hanbin', level: 4 },
      ],
      totalMatchesPlayed: 20,
    });

    mm.enqueue({
      socketId: 's2',
      dbUserId: 'u2',
      userId: 'ext2',
      username: 'بازیکن۲',
      trophies: 900,
      team: [
        { characterId: 'han_yoojin', level: 6 },
        { characterId: 'jin_taekyung', level: 6 },
        { characterId: 'ryu_hanbin', level: 6 },
      ],
      totalMatchesPlayed: 30,
    });

    // اختلاف کاپ 400 -> در بازه 0..38 نباید مچ شوند
    vi.advanceTimersByTime(36_000);
    expect(onPvpMatched).not.toHaveBeenCalled();

    // در ثانیه 38، اختلاف کاپ 400 <= 450 و اختلاف لول 2.0 <= 2.0 -> مچ می‌شوند
    vi.advanceTimersByTime(2_000);
    expect(onPvpMatched).toHaveBeenCalledTimes(1);
    expect(onBotMatched).not.toHaveBeenCalled();
    mm.dispose();
  });

  it('falls back to a natural-named bot after random 50-72s window with no opponent', () => {
    vi.useFakeTimers();
    const onBotMatched = vi.fn();
    const onPvpMatched = vi.fn();
    const mm = new MatchmakingService({ onBotMatched, onPvpMatched }, { rng: () => 0.5 });

    const { botFallbackDelayMs } = mm.enqueue({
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

    expect(botFallbackDelayMs).toBeGreaterThanOrEqual(50_000);
    expect(botFallbackDelayMs).toBeLessThanOrEqual(72_000);
    expect(mm.getQueueSize()).toBe(1);

    vi.advanceTimersByTime(botFallbackDelayMs - 100);
    expect(onBotMatched).not.toHaveBeenCalled();

    vi.advanceTimersByTime(150);
    expect(onBotMatched).toHaveBeenCalledTimes(1);
    expect(NATURAL_BOT_NAMES).toContain(onBotMatched.mock.calls[0]?.[1]?.username);
    expect(mm.getQueueSize()).toBe(0);
    mm.dispose();
  });

  it('prevents rematching the same ranked PvP pair within 30 minutes', () => {
    let now = 1_000_000;
    const onPvpMatched = vi.fn();
    const mm = new MatchmakingService(
      { onPvpMatched, onBotMatched: vi.fn() },
      { botFallbackMs: 60_000, now: () => now },
    );

    const team = [
      { characterId: 'han_yoojin', level: 3 },
      { characterId: 'jin_taekyung', level: 3 },
      { characterId: 'ryu_hanbin', level: 3 },
    ];

    mm.enqueue({ socketId: 's1', dbUserId: 'u1', userId: 'e1', username: 'A', trophies: 500, team, totalMatchesPlayed: 5 });
    mm.enqueue({ socketId: 's2', dbUserId: 'u2', userId: 'e2', username: 'B', trophies: 500, team, totalMatchesPlayed: 5 });
    expect(onPvpMatched).toHaveBeenCalledTimes(1);

    // ۵ دقیقه بعد نباید دوباره به هم مچ شوند
    now += 5 * 60_000;
    mm.enqueue({ socketId: 's3', dbUserId: 'u1', userId: 'e1', username: 'A', trophies: 500, team, totalMatchesPlayed: 6 });
    mm.enqueue({ socketId: 's4', dbUserId: 'u2', userId: 'e2', username: 'B', trophies: 500, team, totalMatchesPlayed: 6 });
    expect(onPvpMatched).toHaveBeenCalledTimes(1);
    expect(mm.getQueueSize()).toBe(2);

    mm.cancel('s3');
    mm.cancel('s4');

    // بعد از ۳۰ دقیقه دوباره می‌توانند مچ شوند
    now += PVP_REMATCH_COOLDOWN_MS;
    mm.enqueue({ socketId: 's5', dbUserId: 'u1', userId: 'e1', username: 'A', trophies: 500, team, totalMatchesPlayed: 7 });
    mm.enqueue({ socketId: 's6', dbUserId: 'u2', userId: 'e2', username: 'B', trophies: 500, team, totalMatchesPlayed: 7 });
    expect(onPvpMatched).toHaveBeenCalledTimes(2);
    mm.dispose();
  });

  it('blocks same-IP ranked PvP matching only in production unless ALLOW_SAME_IP_PVP is true', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevAllow = process.env.ALLOW_SAME_IP_PVP;
    const team = [
      { characterId: 'han_yoojin', level: 3 },
      { characterId: 'jin_taekyung', level: 3 },
      { characterId: 'ryu_hanbin', level: 3 },
    ];

    try {
      process.env.NODE_ENV = 'production';
      delete process.env.ALLOW_SAME_IP_PVP;

      const onPvpMatched = vi.fn();
      const mm = new MatchmakingService({ onPvpMatched, onBotMatched: vi.fn() }, { botFallbackMs: 60_000 });
      mm.enqueue({ socketId: 's1', dbUserId: 'u1', userId: 'e1', username: 'A', trophies: 500, team, totalMatchesPlayed: 5, clientIp: '1.2.3.4' });
      mm.enqueue({ socketId: 's2', dbUserId: 'u2', userId: 'e2', username: 'B', trophies: 500, team, totalMatchesPlayed: 5, clientIp: '1.2.3.4' });
      expect(onPvpMatched).toHaveBeenCalledTimes(0);

      // IP متفاوت مچ می‌شود
      mm.enqueue({ socketId: 's3', dbUserId: 'u3', userId: 'e3', username: 'C', trophies: 500, team, totalMatchesPlayed: 5, clientIp: '5.6.7.8' });
      expect(onPvpMatched).toHaveBeenCalledTimes(1);
      mm.dispose();
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevAllow === undefined) {
        delete process.env.ALLOW_SAME_IP_PVP;
      } else {
        process.env.ALLOW_SAME_IP_PVP = prevAllow;
      }
    }
  });

  it('scales buildTournamentBot difficulty by currentWins', () => {
    expect(buildTournamentBot(500, () => 0.5, undefined, 0).difficulty).toBe('intermediate');
    expect(buildTournamentBot(500, () => 0.5, undefined, 3).difficulty).toBe('skilled');
    expect(buildTournamentBot(500, () => 0.5, undefined, 5).difficulty).toBe('master');
  });

  it('removes previous queue entry via cancelByUserId when same user queues from a second tab', () => {
    vi.useFakeTimers();
    const onBotMatched = vi.fn();
    const mm = new MatchmakingService({ onPvpMatched: vi.fn(), onBotMatched }, { botFallbackMs: 10_000 });
    const team = [
      { characterId: 'han_yoojin', level: 3 },
      { characterId: 'jin_taekyung', level: 3 },
      { characterId: 'ryu_hanbin', level: 3 },
    ];

    mm.enqueue({
      socketId: 'tab_1',
      dbUserId: 'same_user',
      userId: 'ext_same',
      username: 'Player',
      trophies: 500,
      team,
      totalMatchesPlayed: 5,
    });
    expect(mm.getQueueSize()).toBe(1);

    mm.enqueue({
      socketId: 'tab_2',
      dbUserId: 'same_user',
      userId: 'ext_same',
      username: 'Player',
      trophies: 500,
      team,
      totalMatchesPlayed: 5,
    });
    expect(mm.getQueueSize()).toBe(1);
    expect(mm.getEntry('tab_1')).toBeUndefined();
    expect(mm.getEntry('tab_2')).toBeDefined();

    vi.advanceTimersByTime(10_500);
    expect(onBotMatched).toHaveBeenCalledTimes(1);
    expect(onBotMatched.mock.calls[0]?.[0]?.socketId).toBe('tab_2');
    mm.dispose();

    const onTournBotMatched = vi.fn();
    const tm = new TournamentMatchmakingService(
      { onPvpMatched: vi.fn(), onBotMatched: onTournBotMatched },
      { botFallbackMs: 10_000 },
    );
    tm.enqueue({
      socketId: 't_tab_1',
      dbUserId: 'same_user',
      userId: 'ext_same',
      username: 'Player',
      trophies: 500,
      team,
      currentWins: 0,
    });
    tm.enqueue({
      socketId: 't_tab_2',
      dbUserId: 'same_user',
      userId: 'ext_same',
      username: 'Player',
      trophies: 500,
      team,
      currentWins: 3,
    });
    expect(tm.getQueueSize()).toBe(1);

    vi.advanceTimersByTime(10_500);
    expect(onTournBotMatched).toHaveBeenCalledTimes(1);
    expect(onTournBotMatched.mock.calls[0]?.[0]?.socketId).toBe('t_tab_2');
    expect(onTournBotMatched.mock.calls[0]?.[1]?.difficulty).toBe('skilled');
    tm.dispose();
  });
});
