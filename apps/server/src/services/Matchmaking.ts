import {
  CHARACTERS,
  CHARACTERS_CATALOG,
  TEAM_SIZE,
  TOURNAMENT_BOT_FALLBACK_MS,
  TOURNAMENT_MATCHMAKING_WIN_TOLERANCE,
  TOURNAMENT_STANDARD_LEVEL,
  type TeamMemberSelection,
} from '@manhwa-arena/shared';
import {
  resolveBotDifficulty,
  type BotDifficulty,
} from '../engine/BotAI.js';
import {
  NATURAL_BOT_NAMES,
  pickNaturalBotName,
} from './botNames.js';
import type { RedisService } from './redis.js';

export { NATURAL_BOT_NAMES, pickNaturalBotName };

export const MATCHMAKING_SCAN_INTERVAL_MS = 2_000;
export const MATCHMAKING_WINDOW_TIGHT_SEC = 18;
export const MATCHMAKING_WINDOW_MEDIUM_SEC = 38;
export const MATCHMAKING_TROPHY_DIFF_TIGHT = 120;
export const MATCHMAKING_LEVEL_DIFF_TIGHT = 1.5;
export const MATCHMAKING_TROPHY_DIFF_MEDIUM = 280;
export const MATCHMAKING_LEVEL_DIFF_MEDIUM = 2.5;
export const MATCHMAKING_NEWBIE_LEVEL_THRESHOLD = 2.0;
export const MATCHMAKING_NEWBIE_MAX_LEVEL_DIFF = 1.2;
export const MATCHMAKING_NEWBIE_MAX_TROPHY_DIFF = 200;
export const MATCHMAKING_LATE_MAX_LEVEL_DIFF = 2.5;
export const MATCHMAKING_LATE_MAX_TROPHY_DIFF = 450;

export const BOT_FALLBACK_MIN_MS = 50_000;
export const BOT_FALLBACK_MAX_MS = 72_000;
export const FIRST_MATCH_BOT_FALLBACK_MIN_MS = 8_000;
export const FIRST_MATCH_BOT_FALLBACK_MAX_MS = 14_000;
export const PVP_REMATCH_COOLDOWN_MS = 30 * 60_000;

export interface MatchmakingPlayerEntry {
  socketId: string;
  dbUserId: string;
  userId: string;
  username: string;
  trophies: number;
  team: TeamMemberSelection[];
  avgTeamLevel: number;
  effectiveTeamLevel: number;
  teamLevelSum: number;
  rating: number;
  totalMatchesPlayed: number;
  recentLossStreak?: number;
  recentWinStreak?: number;
  clientIp?: string;
  botFallbackDelayMs: number;
  joinedAt: number;
}

export interface GeneratedBotOpponent {
  username: string;
  trophies: number;
  team: TeamMemberSelection[];
  avatarHeroId: string;
  frameId: string;
  bannerId: string;
  /** صرفاً داخلی سرور — هرگز به کلاینت ارسال نشود */
  difficulty: BotDifficulty;
}

export interface MatchmakingCallbacks {
  onPvpMatched: (p1: MatchmakingPlayerEntry, p2: MatchmakingPlayerEntry) => void;
  onBotMatched: (player: MatchmakingPlayerEntry, bot: GeneratedBotOpponent) => void;
}

/**
 * فرمول امتیاز صف PvP:
 * ۷۰٪ کاپ + ۳۰٪ مجموع لول تیم
 */
export function computeMatchmakingRating(trophies: number, teamLevelSum: number): number {
  return Number((trophies * 0.7 + teamLevelSum * 0.3).toFixed(2));
}

export function computeAvgTeamLevel(team: readonly TeamMemberSelection[]): number {
  if (team.length === 0) return 1;
  return team.reduce((sum, m) => sum + m.level, 0) / team.length;
}

/**
 * سطح مؤثر تیم برای جلوگیری از سندبگینگ (مثلاً ترکیب [7, 1, 1]):
 * max(avg, max - 1) گرد شده به عدد صحیح با حداقل ۱.
 */
export function computeEffectiveTeamLevel(team: readonly TeamMemberSelection[]): number {
  if (team.length === 0) return 1;
  const avg = computeAvgTeamLevel(team);
  const max = Math.max(...team.map((m) => m.level));
  return Math.max(1, Math.round(Math.max(avg, max - 1)));
}

/**
 * کف قدرت ربات بر اساس ۵ لیگ کاپ بازی (هم‌تراز با سقف maxLevel کاتالوگ characters.json).
 */
export function resolveLeagueBotFloorLevel(trophies: number): number {
  if (trophies >= 2000) return 8; // پادشاه سایه‌ها
  if (trophies >= 1000) return 6; // رنک S — استاد
  if (trophies >= 500) return 4;  // رنک A — طلا
  if (trophies >= 200) return 2;  // رنک C — نقره
  return 1;                       // رنک E — برنز
}

/**
 * محاسبه زمان fallback تصادفی برای ورود ربات:
 * - اولین نبرد اکانت (totalMatchesPlayed === 0): تصادفی بین 8 تا 14 ثانیه
 * - حالت عادی (totalMatchesPlayed >= 1): تصادفی یکنواخت بین 50 تا 72 ثانیه
 */
export function computeBotFallbackDelayMs(
  totalMatchesPlayed: number,
  rng: () => number = Math.random,
): number {
  const clampedRng = Math.max(0, Math.min(0.999999, rng()));
  if (totalMatchesPlayed === 0) {
    return Math.round(
      FIRST_MATCH_BOT_FALLBACK_MIN_MS +
        clampedRng * (FIRST_MATCH_BOT_FALLBACK_MAX_MS - FIRST_MATCH_BOT_FALLBACK_MIN_MS),
    );
  }
  return Math.round(
    BOT_FALLBACK_MIN_MS + clampedRng * (BOT_FALLBACK_MAX_MS - BOT_FALLBACK_MIN_MS),
  );
}

function pickFromList<T>(items: readonly T[], rng: () => number, fallback: T): T {
  if (items.length === 0) return fallback;
  const idx = Math.min(items.length - 1, Math.max(0, Math.floor(rng() * items.length)));
  return items[idx] ?? fallback;
}

function pickBotCosmeticsByTrophies(
  trophies: number,
  team: readonly TeamMemberSelection[],
  rng: () => number,
): { avatarHeroId: string; frameId: string; bannerId: string } {
  const avatarHeroId =
    pickFromList(
      team.map((m) => m.characterId),
      rng,
      team[0]?.characterId ?? 'han_yoojin',
    );

  let framePool: readonly string[];
  let bannerPool: readonly string[];

  if (trophies >= 1400) {
    framePool = ['frame_dragon_flame', 'frame_azure_lantern', 'frame_shadow_monarch_gold'];
    bannerPool = ['banner_murim_storm', 'banner_shadow_throne'];
  } else if (trophies >= 700) {
    framePool = ['frame_shadow_purple', 'frame_plum_blossom', 'frame_dragon_flame', 'frame_azure_lantern'];
    bannerPool = ['banner_red_gate', 'banner_seoul_night', 'banner_murim_storm'];
  } else if (trophies >= 250) {
    framePool = ['frame_default', 'frame_shadow_purple', 'frame_plum_blossom'];
    bannerPool = ['banner_default', 'banner_red_gate', 'banner_seoul_night'];
  } else {
    framePool = ['frame_default'];
    bannerPool = ['banner_default'];
  }

  return {
    avatarHeroId,
    frameId: pickFromList(framePool, rng, 'frame_default'),
    bannerId: pickFromList(bannerPool, rng, 'banner_default'),
  };
}

function pickBalancedBotCharacters(
  pool: readonly (typeof CHARACTERS)[number][],
  rng: () => number,
  options?: { allowHealer?: boolean; preferSynergy?: boolean; requireHighRarity?: boolean },
): (typeof CHARACTERS)[number][] {
  const nonHealers =
    options?.allowHealer === false ? pool.filter((c) => c.role !== 'healer') : pool;
  const effectivePool = nonHealers.length >= TEAM_SIZE ? nonHealers : pool;
  const shuffled = [...effectivePool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  const picked: (typeof CHARACTERS)[number][] = [];
  const isSustain = (role: string) => role === 'healer' || role === 'support';
  const isDamage = (role: string) => role === 'dps' || role === 'bruiser';
  const isHighRarity = (c: (typeof CHARACTERS)[number]) =>
    c.rarity === 'epic' || c.rarity === 'legendary';

  let sustainCount = 0;

  const tryPick = (candidate: (typeof CHARACTERS)[number] | undefined): void => {
    if (!candidate) return;
    if (picked.length >= TEAM_SIZE) return;
    if (picked.some((p) => p.id === candidate.id)) return;
    picked.push(candidate);
    if (isSustain(candidate.role)) sustainCount += 1;
  };

  // چیدمان سینرژی‌دار: انتخاب ۲ قهرمان هم‌جناح (ترجیحاً شامل ۱ دمیج‌دیلر)
  if (options?.preferSynergy) {
    const byFaction = new Map<string, (typeof CHARACTERS)[number][]>();
    for (const candidate of shuffled) {
      const list = byFaction.get(candidate.faction) ?? [];
      list.push(candidate);
      byFaction.set(candidate.faction, list);
    }
    const eligibleFactions = [...byFaction.entries()].filter(([, list]) => list.length >= 2);
    if (eligibleFactions.length > 0) {
      const chosenMembers = pickFromList(eligibleFactions, rng, eligibleFactions[0]!)[1];
      const firstInFaction =
        (options.requireHighRarity
          ? chosenMembers.find((c) => isHighRarity(c) && isDamage(c.role))
          : undefined) ??
        chosenMembers.find((c) => isDamage(c.role)) ??
        (options.requireHighRarity ? chosenMembers.find(isHighRarity) : undefined) ??
        chosenMembers[0];
      tryPick(firstInFaction);

      const remainingInFaction = chosenMembers.filter(
        (c) => !picked.some((p) => p.id === c.id) && !(isSustain(c.role) && sustainCount >= 1),
      );
      const secondInFaction =
        (!picked.some((p) => isDamage(p.role))
          ? remainingInFaction.find((c) => isDamage(c.role))
          : undefined) ??
        (options.requireHighRarity && !picked.some(isHighRarity)
          ? remainingInFaction.find(isHighRarity)
          : undefined) ??
        remainingInFaction[0];
      tryPick(secondInFaction);
    }
  }

  // تضمین حداقل ۱ قهرمان epic/legendary در لیگ‌های بالا (اگر در استخر موجود باشد)
  if (
    options?.requireHighRarity &&
    picked.length < TEAM_SIZE &&
    !picked.some(isHighRarity)
  ) {
    const highCandidates = shuffled.filter(
      (c) =>
        isHighRarity(c) &&
        !picked.some((p) => p.id === c.id) &&
        !(isSustain(c.role) && sustainCount >= 1),
    );
    const chosenHigh =
      (!picked.some((p) => isDamage(p.role))
        ? highCandidates.find((c) => isDamage(c.role))
        : undefined) ?? highCandidates[0];
    tryPick(chosenHigh);
  }

  // اول حداقل ۱ قهرمان دمیج‌زن (dps/bruiser) انتخاب کن
  if (picked.length < TEAM_SIZE && !picked.some((p) => isDamage(p.role))) {
    const firstDamage = shuffled.find(
      (c) =>
        isDamage(c.role) &&
        !picked.some((p) => p.id === c.id) &&
        !(isSustain(c.role) && sustainCount >= 1),
    );
    tryPick(firstDamage);
  }

  // بقیه اعضا با رعایت سقف ۱ هیلر/ساپورت
  for (const candidate of shuffled) {
    if (picked.length >= TEAM_SIZE) break;
    if (picked.some((p) => p.id === candidate.id)) continue;
    if (isSustain(candidate.role) && sustainCount >= 1) continue;
    tryPick(candidate);
  }

  // اگر به هر دلیلی استخر کوچک بود و ۳ نفر پر نشد، باقیمانده را تکمیل کن
  if (picked.length < TEAM_SIZE) {
    for (const candidate of shuffled) {
      if (picked.length >= TEAM_SIZE) break;
      if (picked.some((p) => p.id === candidate.id)) continue;
      picked.push(candidate);
    }
  }

  return picked;
}

export interface BuildBotOptions {
  difficulty?: BotDifficulty;
  recentLossStreak?: number;
  recentWinStreak?: number;
  excludeUsername?: string;
}

/**
 * ساخت تیم ربات با کف قدرت لیگ و فرمول ضدسندبگینگ بر اساس کاتالوگ characters.json.
 */
export function buildLevelMatchedBot(
  playerTrophies: number,
  playerTeam: TeamMemberSelection[],
  rng: () => number = Math.random,
  options?: BuildBotOptions,
): GeneratedBotOpponent {
  const effectivePlayerLevel = computeEffectiveTeamLevel(playerTeam);
  const leagueFloor = resolveLeagueBotFloorLevel(playerTrophies);
  const baseTargetLevel = Math.max(effectivePlayerLevel, leagueFloor);
  const recentLossStreak = options?.recentLossStreak ?? 0;
  const recentWinStreak = options?.recentWinStreak ?? 0;
  const difficulty =
    options?.difficulty ??
    resolveBotDifficulty(playerTrophies, recentLossStreak, recentWinStreak);

  // تعیین استخر قهرمانان ربات بر اساس baseTargetLevel (نه avg خام)
  const eligible = CHARACTERS.filter(
    (c) => CHARACTERS_CATALOG.rarities[c.rarity].startLevel <= baseTargetLevel,
  );
  const pool =
    eligible.length >= TEAM_SIZE
      ? eligible
      : CHARACTERS.filter((c) => c.rarity === 'common');

  const preferSynergy =
    difficulty === 'master' ? true : difficulty === 'skilled' ? rng() < 0.6 : false;

  const picked = pickBalancedBotCharacters(pool, rng, {
    allowHealer: difficulty !== 'novice',
    preferSynergy,
    requireHighRarity: leagueFloor >= 6,
  });

  const minAllowedLevel = Math.max(leagueFloor, baseTargetLevel - 1);

  const team: TeamMemberSelection[] = picked.map((def) => {
    const rarity = CHARACTERS_CATALOG.rarities[def.rarity];
    let desiredLevel = baseTargetLevel;

    if (baseTargetLevel <= 1) {
      desiredLevel = 1;
    } else if (difficulty === 'novice') {
      // شانس بیشتر روی پله پایین‌تر (ولی هرگز زیر کف لیگ نیاید)
      desiredLevel = rng() < 0.85 ? minAllowedLevel : baseTargetLevel;
    } else if (difficulty === 'intermediate') {
      // ترکیب ۵۰/۵۰ بین پله پایین‌تر و baseTargetLevel (هرگز زیر کف لیگ نیاید)
      desiredLevel = rng() < 0.5 ? minAllowedLevel : baseTargetLevel;
    } else if (difficulty === 'skilled') {
      desiredLevel = baseTargetLevel;
    } else {
      // master: برابر baseTargetLevel، و با نوار برد ۳+ برابر baseTargetLevel + 1
      desiredLevel = recentWinStreak >= 3 ? baseTargetLevel + 1 : baseTargetLevel;
    }

    const clampedLevel = Math.max(1, Math.min(rarity.maxLevel, desiredLevel));
    return {
      characterId: def.id,
      level: clampedLevel,
    };
  });

  const trophyJitter = Math.floor(rng() * 61) - 30;
  const botTrophies = Math.max(0, playerTrophies + trophyJitter);
  const cosmetics = pickBotCosmeticsByTrophies(botTrophies, team, rng);

  return {
    username: pickNaturalBotName(rng, options?.excludeUsername),
    trophies: botTrophies,
    team,
    avatarHeroId: cosmetics.avatarHeroId,
    frameId: cosmetics.frameId,
    bannerId: cosmetics.bannerId,
    difficulty,
  };
}

function makePvpPairKey(u1: string, u2: string): string {
  return u1 < u2 ? `${u1}:${u2}` : `${u2}:${u1}`;
}

export class MatchmakingService {
  private readonly queue = new Map<string, MatchmakingPlayerEntry>();
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly recentPvpPairs = new Map<string, number>();
  private readonly callbacks: MatchmakingCallbacks;
  private readonly redis?: RedisService;
  private readonly rng: () => number;
  private readonly nowFn: () => number;
  private readonly scanIntervalMs: number;
  private readonly fixedBotFallbackMs?: number;
  private scanTimer?: NodeJS.Timeout;

  constructor(
    callbacks: MatchmakingCallbacks,
    options?: {
      redis?: RedisService;
      botFallbackMs?: number;
      scanIntervalMs?: number;
      rng?: () => number;
      now?: () => number;
    },
  ) {
    this.callbacks = callbacks;
    this.redis = options?.redis;
    this.fixedBotFallbackMs = options?.botFallbackMs;
    this.scanIntervalMs = options?.scanIntervalMs ?? MATCHMAKING_SCAN_INTERVAL_MS;
    this.rng = options?.rng ?? Math.random;
    this.nowFn = options?.now ?? (() => Date.now());
  }

  public recordPvpPair(u1: string, u2: string, now = this.nowFn()): void {
    this.cleanupExpiredPairs(now);
    this.recentPvpPairs.set(makePvpPairKey(u1, u2), now);
  }

  public hasRecentPvpPair(u1: string, u2: string, now = this.nowFn()): boolean {
    const key = makePvpPairKey(u1, u2);
    const lastMatchedAt = this.recentPvpPairs.get(key);
    if (lastMatchedAt === undefined) return false;
    if (now - lastMatchedAt >= PVP_REMATCH_COOLDOWN_MS) {
      this.recentPvpPairs.delete(key);
      return false;
    }
    return true;
  }

  private cleanupExpiredPairs(now: number): void {
    for (const [key, ts] of this.recentPvpPairs) {
      if (now - ts >= PVP_REMATCH_COOLDOWN_MS) {
        this.recentPvpPairs.delete(key);
      }
    }
  }

  public enqueue(
    entry: Omit<
      MatchmakingPlayerEntry,
      'avgTeamLevel' | 'effectiveTeamLevel' | 'teamLevelSum' | 'rating' | 'botFallbackDelayMs' | 'joinedAt'
    >,
  ): {
    immediateBot: boolean;
    botFallbackDelayMs: number;
  } {
    this.cancelByUserId(entry.dbUserId);
    this.cancel(entry.socketId);

    const teamLevelSum = entry.team.reduce((sum, m) => sum + m.level, 0);
    const avgTeamLevel = computeAvgTeamLevel(entry.team);
    const effectiveTeamLevel = computeEffectiveTeamLevel(entry.team);
    const rating = computeMatchmakingRating(entry.trophies, teamLevelSum);
    const botFallbackDelayMs =
      this.fixedBotFallbackMs !== undefined
        ? this.fixedBotFallbackMs
        : computeBotFallbackDelayMs(entry.totalMatchesPlayed, this.rng);

    const fullEntry: MatchmakingPlayerEntry = {
      ...entry,
      avgTeamLevel,
      effectiveTeamLevel,
      teamLevelSum,
      rating,
      botFallbackDelayMs,
      joinedAt: this.nowFn(),
    };

    // اولویت مطلق با پیدا کردن بازیکن واقعی در صف است
    const opponent = this.findBestOpponent(fullEntry);
    if (opponent) {
      this.removeFromQueue(opponent.socketId);
      this.recordPvpPair(opponent.dbUserId, fullEntry.dbUserId);
      void this.syncRedisSnapshot();
      this.callbacks.onPvpMatched(opponent, fullEntry);
      return { immediateBot: false, botFallbackDelayMs };
    }

    this.queue.set(fullEntry.socketId, fullEntry);
    void this.syncRedisSnapshot();
    this.ensureScanLoop();

    // فالبک تصادفی به ربات در صورت نبودن بازیکن واقعی پس از پایان تایمر
    const timer = setTimeout(() => {
      const stillWaiting = this.queue.get(fullEntry.socketId);
      if (!stillWaiting) return;

      // پیش از ورود ربات، یک‌بار دیگر صف را برای بازیکن واقعی بررسی کن
      const lastChanceOpponent = this.findBestOpponent(stillWaiting);
      if (lastChanceOpponent) {
        this.removeFromQueue(stillWaiting.socketId);
        this.removeFromQueue(lastChanceOpponent.socketId);
        this.recordPvpPair(lastChanceOpponent.dbUserId, stillWaiting.dbUserId);
        void this.syncRedisSnapshot();
        this.callbacks.onPvpMatched(lastChanceOpponent, stillWaiting);
        return;
      }

      this.removeFromQueue(stillWaiting.socketId);
      void this.syncRedisSnapshot();

      const difficulty: BotDifficulty =
        stillWaiting.totalMatchesPlayed === 0
          ? 'novice'
          : resolveBotDifficulty(
              stillWaiting.trophies,
              stillWaiting.recentLossStreak ?? 0,
              stillWaiting.recentWinStreak ?? 0,
            );

      const bot = buildLevelMatchedBot(stillWaiting.trophies, stillWaiting.team, this.rng, {
        difficulty,
        recentLossStreak: stillWaiting.recentLossStreak ?? 0,
        recentWinStreak: stillWaiting.recentWinStreak ?? 0,
        excludeUsername: stillWaiting.username,
      });
      this.callbacks.onBotMatched(stillWaiting, bot);
    }, botFallbackDelayMs);

    this.timers.set(fullEntry.socketId, timer);
    return { immediateBot: false, botFallbackDelayMs };
  }

  public cancel(socketId: string): boolean {
    const existed = this.removeFromQueue(socketId);
    if (existed) {
      void this.syncRedisSnapshot();
    }
    return existed;
  }

  public cancelByUserId(dbUserId: string): boolean {
    let removed = false;
    for (const [socketId, entry] of [...this.queue.entries()]) {
      if (entry.dbUserId === dbUserId) {
        if (this.removeFromQueue(socketId)) {
          removed = true;
        }
      }
    }
    if (removed) {
      void this.syncRedisSnapshot();
    }
    return removed;
  }

  public getQueueSize(): number {
    return this.queue.size;
  }

  public getEntry(socketId: string): MatchmakingPlayerEntry | undefined {
    return this.queue.get(socketId);
  }

  public dispose(): void {
    if (this.scanTimer) {
      clearInterval(this.scanTimer);
      this.scanTimer = undefined;
    }
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.queue.clear();
  }

  /** اسکن دوره‌ای صف (هر ۲ ثانیه) با پنجره جستجوی بازشونده */
  private scanQueue(): void {
    if (this.queue.size < 2) {
      if (this.queue.size === 0 && this.scanTimer) {
        clearInterval(this.scanTimer);
        this.scanTimer = undefined;
      }
      return;
    }

    const entries = Array.from(this.queue.values()).sort((a, b) => a.joinedAt - b.joinedAt);
    const matched = new Set<string>();

    for (const candidate of entries) {
      if (matched.has(candidate.socketId)) continue;
      if (!this.queue.has(candidate.socketId)) continue;

      const opponent = this.findBestOpponent(candidate, matched);
      if (!opponent) continue;

      matched.add(candidate.socketId);
      matched.add(opponent.socketId);

      this.removeFromQueue(candidate.socketId);
      this.removeFromQueue(opponent.socketId);
      this.recordPvpPair(candidate.dbUserId, opponent.dbUserId);
      void this.syncRedisSnapshot();
      this.callbacks.onPvpMatched(candidate, opponent);
    }
  }

  private ensureScanLoop(): void {
    if (this.scanTimer) return;
    this.scanTimer = setInterval(() => {
      this.scanQueue();
    }, this.scanIntervalMs);
    this.scanTimer.unref?.();
  }

  private isCompatible(
    a: MatchmakingPlayerEntry,
    b: MatchmakingPlayerEntry,
    now: number,
  ): boolean {
    const waitA = Math.max(0, (now - a.joinedAt) / 1000);
    const waitB = Math.max(0, (now - b.joinedAt) / 1000);
    const waitSec = Math.max(waitA, waitB);

    const trophyDiff = Math.abs(a.trophies - b.trophies);
    const levelDiff = Math.abs(a.effectiveTeamLevel - b.effectiveTeamLevel);
    const isHighTrophyMatch = Math.max(a.trophies, b.trophies) >= 1000;
    const hasNewbie =
      (a.effectiveTeamLevel <= MATCHMAKING_NEWBIE_LEVEL_THRESHOLD && a.trophies < 300) ||
      (b.effectiveTeamLevel <= MATCHMAKING_NEWBIE_LEVEL_THRESHOLD && b.trophies < 300);

    // سقف سخت دائمی فقط برای تازه‌کارهای واقعی (میانگین لول <= 2.0 و کاپ < 300)
    if (
      hasNewbie &&
      (levelDiff > MATCHMAKING_NEWBIE_MAX_LEVEL_DIFF ||
        trophyDiff > MATCHMAKING_NEWBIE_MAX_TROPHY_DIFF)
    ) {
      return false;
    }

    // از ۳۸ ثانیه به بعد: سقف سخت اختلاف کاپ <= 450 (در زیر ۱۰۰۰ کاپ، اختلاف لول <= 2.5)
    if (waitSec >= MATCHMAKING_WINDOW_MEDIUM_SEC) {
      return (
        trophyDiff <= MATCHMAKING_LATE_MAX_TROPHY_DIFF &&
        (isHighTrophyMatch || levelDiff <= MATCHMAKING_LATE_MAX_LEVEL_DIFF)
      );
    }

    // ۱۸ تا ۳۸ ثانیه: اختلاف کاپ <= 280 (در زیر ۱۰۰۰ کاپ، اختلاف لول <= 2.5)
    if (waitSec >= MATCHMAKING_WINDOW_TIGHT_SEC) {
      return (
        trophyDiff <= MATCHMAKING_TROPHY_DIFF_MEDIUM &&
        (isHighTrophyMatch || levelDiff <= MATCHMAKING_LEVEL_DIFF_MEDIUM)
      );
    }

    // ۰ تا ۱۸ ثانیه: اختلاف کاپ <= 120 (در زیر ۱۰۰۰ کاپ، اختلاف میانگین لول تیم <= 1.5)
    return (
      trophyDiff <= MATCHMAKING_TROPHY_DIFF_TIGHT &&
      (isHighTrophyMatch || levelDiff <= MATCHMAKING_LEVEL_DIFF_TIGHT)
    );
  }

  private findBestOpponent(
    candidate: MatchmakingPlayerEntry,
    excludeSocketIds?: ReadonlySet<string>,
  ): MatchmakingPlayerEntry | null {
    const now = this.nowFn();
    const blockSameIp =
      process.env.NODE_ENV === 'production' && process.env.ALLOW_SAME_IP_PVP !== 'true';
    let best: MatchmakingPlayerEntry | null = null;
    let bestTrophyDiff = Infinity;

    for (const other of this.queue.values()) {
      if (other.socketId === candidate.socketId || other.dbUserId === candidate.dbUserId) {
        continue;
      }
      if (excludeSocketIds?.has(other.socketId)) {
        continue;
      }
      // ضد Win-Trading: جلوگیری از مچ شدن مجدد دو بازیکن ظرف ۳۰ دقیقه
      if (this.hasRecentPvpPair(candidate.dbUserId, other.dbUserId, now)) {
        continue;
      }
      // ضد Win-Trading در پروداکشن: جلوگیری از مچ شدن دو اکانت با IP یکسان
      if (
        blockSameIp &&
        candidate.clientIp &&
        other.clientIp &&
        candidate.clientIp === other.clientIp
      ) {
        continue;
      }
      if (!this.isCompatible(candidate, other, now)) {
        continue;
      }

      const trophyDiff = Math.abs(other.trophies - candidate.trophies);
      if (trophyDiff < bestTrophyDiff) {
        best = other;
        bestTrophyDiff = trophyDiff;
      }
    }

    return best;
  }

  private removeFromQueue(socketId: string): boolean {
    const timer = this.timers.get(socketId);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(socketId);
    }
    const deleted = this.queue.delete(socketId);
    if (this.queue.size === 0 && this.scanTimer) {
      clearInterval(this.scanTimer);
      this.scanTimer = undefined;
    }
    return deleted;
  }

  private async syncRedisSnapshot(): Promise<void> {
    if (!this.redis) return;
    const snapshot = Array.from(this.queue.values()).map((e) => ({
      socketId: e.socketId,
      username: e.username,
      rating: e.rating,
      trophies: e.trophies,
      teamLevelSum: e.teamLevelSum,
      joinedAt: e.joinedAt,
    }));
    await this.redis.setQueueSnapshot(snapshot);
  }
}

export interface TournamentQueueEntry {
  socketId: string;
  dbUserId: string;
  userId: string;
  username: string;
  trophies: number;
  team: TeamMemberSelection[];
  currentWins: number;
  clientIp?: string;
  joinedAt: number;
}

export interface TournamentMatchmakingCallbacks {
  onPvpMatched: (p1: TournamentQueueEntry, p2: TournamentQueueEntry) => void;
  onBotMatched: (player: TournamentQueueEntry, bot: GeneratedBotOpponent) => void;
}

/** ساخت تیم ربات استاندارد لول ۵ برای صف تورنمنت */
export function buildTournamentBot(
  playerTrophies: number,
  rng: () => number = Math.random,
  excludeUsername?: string,
  currentWins = 0,
): GeneratedBotOpponent {
  const picked = pickBalancedBotCharacters(CHARACTERS, rng);
  const team: TeamMemberSelection[] = picked.map((def) => ({
    characterId: def.id,
    level: TOURNAMENT_STANDARD_LEVEL,
  }));
  const trophyJitter = Math.floor(rng() * 61) - 30;
  const botTrophies = Math.max(0, playerTrophies + trophyJitter);
  const cosmetics = pickBotCosmeticsByTrophies(botTrophies, team, rng);
  const difficulty: BotDifficulty =
    currentWins <= 1 ? 'intermediate' : currentWins >= 5 ? 'master' : 'skilled';
  return {
    username: pickNaturalBotName(rng, excludeUsername),
    trophies: botTrophies,
    team,
    avatarHeroId: cosmetics.avatarHeroId,
    frameId: cosmetics.frameId,
    bannerId: cosmetics.bannerId,
    difficulty,
  };
}

/** صف اختصاصی تورنمنت هفتگی (تطبیق برد ±۲ و فالبک ۱۵ ثانیه‌ای به ربات لول ۵) */
export class TournamentMatchmakingService {
  private readonly queue = new Map<string, TournamentQueueEntry>();
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly recentPvpPairs = new Map<string, number>();
  private readonly callbacks: TournamentMatchmakingCallbacks;
  private readonly botFallbackMs: number;
  private readonly winTolerance: number;
  private readonly nowFn: () => number;

  constructor(
    callbacks: TournamentMatchmakingCallbacks,
    options?: {
      botFallbackMs?: number;
      winTolerance?: number;
      now?: () => number;
    },
  ) {
    this.callbacks = callbacks;
    this.botFallbackMs = options?.botFallbackMs ?? TOURNAMENT_BOT_FALLBACK_MS;
    this.winTolerance = options?.winTolerance ?? TOURNAMENT_MATCHMAKING_WIN_TOLERANCE;
    this.nowFn = options?.now ?? (() => Date.now());
  }

  public recordPvpPair(u1: string, u2: string, now = this.nowFn()): void {
    for (const [key, ts] of this.recentPvpPairs) {
      if (now - ts >= PVP_REMATCH_COOLDOWN_MS) {
        this.recentPvpPairs.delete(key);
      }
    }
    this.recentPvpPairs.set(makePvpPairKey(u1, u2), now);
  }

  public hasRecentPvpPair(u1: string, u2: string, now = this.nowFn()): boolean {
    const key = makePvpPairKey(u1, u2);
    const lastMatchedAt = this.recentPvpPairs.get(key);
    if (lastMatchedAt === undefined) return false;
    if (now - lastMatchedAt >= PVP_REMATCH_COOLDOWN_MS) {
      this.recentPvpPairs.delete(key);
      return false;
    }
    return true;
  }

  public enqueue(entry: Omit<TournamentQueueEntry, 'joinedAt'>): void {
    this.cancelByUserId(entry.dbUserId);
    this.cancel(entry.socketId);

    const now = this.nowFn();
    const fullEntry: TournamentQueueEntry = {
      ...entry,
      joinedAt: now,
    };

    const opponent = this.findBestOpponent(fullEntry);
    if (opponent) {
      this.remove(opponent.socketId);
      this.recordPvpPair(opponent.dbUserId, fullEntry.dbUserId, now);
      this.callbacks.onPvpMatched(opponent, fullEntry);
      return;
    }

    this.queue.set(fullEntry.socketId, fullEntry);
    const timer = setTimeout(() => {
      const stillWaiting = this.queue.get(fullEntry.socketId);
      if (!stillWaiting) return;
      this.remove(fullEntry.socketId);
      const bot = buildTournamentBot(
        stillWaiting.trophies,
        Math.random,
        stillWaiting.username,
        stillWaiting.currentWins,
      );
      this.callbacks.onBotMatched(stillWaiting, bot);
    }, this.botFallbackMs);

    this.timers.set(fullEntry.socketId, timer);
  }

  public cancel(socketId: string): boolean {
    return this.remove(socketId);
  }

  public cancelByUserId(dbUserId: string): boolean {
    let removed = false;
    for (const [socketId, entry] of [...this.queue.entries()]) {
      if (entry.dbUserId === dbUserId) {
        if (this.remove(socketId)) {
          removed = true;
        }
      }
    }
    return removed;
  }

  public getQueueSize(): number {
    return this.queue.size;
  }

  public dispose(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.queue.clear();
    this.recentPvpPairs.clear();
  }

  private findBestOpponent(candidate: TournamentQueueEntry): TournamentQueueEntry | null {
    const now = this.nowFn();
    const blockSameIp =
      process.env.NODE_ENV === 'production' && process.env.ALLOW_SAME_IP_PVP !== 'true';
    let best: TournamentQueueEntry | null = null;
    let bestDiff = Infinity;

    for (const other of this.queue.values()) {
      if (other.socketId === candidate.socketId || other.dbUserId === candidate.dbUserId) {
        continue;
      }
      if (this.hasRecentPvpPair(candidate.dbUserId, other.dbUserId, now)) {
        continue;
      }
      if (
        blockSameIp &&
        candidate.clientIp &&
        other.clientIp &&
        candidate.clientIp === other.clientIp
      ) {
        continue;
      }
      const diff = Math.abs(other.currentWins - candidate.currentWins);
      if (diff <= this.winTolerance && diff < bestDiff) {
        best = other;
        bestDiff = diff;
      }
    }

    return best;
  }

  private remove(socketId: string): boolean {
    const timer = this.timers.get(socketId);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(socketId);
    }
    return this.queue.delete(socketId);
  }
}
