import {
  CHARACTERS,
  CHARACTERS_CATALOG,
  MATCHMAKING_BOT_FALLBACK_MS,
  MATCHMAKING_NEW_PLAYER_BOT_THRESHOLD,
  TEAM_SIZE,
  type TeamMemberSelection,
} from '@manhwa-arena/shared';
import type { RedisService } from './redis.js';

export const PERSIAN_BOT_NAMES: readonly string[] = [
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

export interface MatchmakingPlayerEntry {
  socketId: string;
  dbUserId: string;
  userId: string;
  username: string;
  trophies: number;
  team: TeamMemberSelection[];
  teamLevelSum: number;
  rating: number;
  totalMatchesPlayed: number;
  joinedAt: number;
}

export interface GeneratedBotOpponent {
  username: string;
  trophies: number;
  team: TeamMemberSelection[];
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

export function pickPersianBotName(rng: () => number = Math.random): string {
  const idx = Math.floor(rng() * PERSIAN_BOT_NAMES.length);
  return PERSIAN_BOT_NAMES[idx] ?? 'آرش کماندار';
}

/**
 * ساخت تیم ربات هم‌سطح با تیم بازیکن بر اساس کاتالوگ characters.json
 */
export function buildLevelMatchedBot(
  playerTrophies: number,
  playerTeam: TeamMemberSelection[],
  rng: () => number = Math.random,
): GeneratedBotOpponent {
  const avgPlayerLevel =
    playerTeam.length > 0
      ? Math.round(playerTeam.reduce((sum, m) => sum + m.level, 0) / playerTeam.length)
      : 1;

  // فقط کاراکترهایی انتخاب می‌شوند که startLevel آن‌ها از میانگین لول بازیکن بالاتر نباشد
  // (مثلاً برای تیم لول ۱، فقط کاراکترهای معمولی لول ۱ انتخاب می‌شوند تا ربات OP نشود)
  const eligible = CHARACTERS.filter(
    (c) => CHARACTERS_CATALOG.rarities[c.rarity].startLevel <= avgPlayerLevel,
  );
  const pool =
    eligible.length >= TEAM_SIZE
      ? eligible
      : CHARACTERS.filter((c) => c.rarity === 'common');

  const shuffled = [...pool].sort(() => rng() - 0.5);
  const picked = shuffled.slice(0, TEAM_SIZE);

  const team: TeamMemberSelection[] = picked.map((def) => {
    const rarity = CHARACTERS_CATALOG.rarities[def.rarity];
    const jitter = avgPlayerLevel <= 1 ? 0 : Math.floor(rng() * 3) - 1; // برای لول ۱ بدون نوسان، برای بقیه -1..+1
    const desiredLevel = Math.max(1, avgPlayerLevel + jitter);
    const clampedLevel = Math.max(1, Math.min(rarity.maxLevel, desiredLevel));
    return {
      characterId: def.id,
      level: clampedLevel,
    };
  });

  const trophyJitter = Math.floor(rng() * 61) - 30;
  return {
    username: pickPersianBotName(rng),
    trophies: Math.max(0, playerTrophies + trophyJitter),
    team,
  };
}

export class MatchmakingService {
  private readonly queue = new Map<string, MatchmakingPlayerEntry>();
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly callbacks: MatchmakingCallbacks;
  private readonly redis?: RedisService;
  private readonly botFallbackMs: number;
  private readonly newPlayerThreshold: number;

  constructor(
    callbacks: MatchmakingCallbacks,
    options?: {
      redis?: RedisService;
      botFallbackMs?: number;
      newPlayerThreshold?: number;
    },
  ) {
    this.callbacks = callbacks;
    this.redis = options?.redis;
    this.botFallbackMs = options?.botFallbackMs ?? MATCHMAKING_BOT_FALLBACK_MS;
    this.newPlayerThreshold = options?.newPlayerThreshold ?? MATCHMAKING_NEW_PLAYER_BOT_THRESHOLD;
  }

  public enqueue(entry: Omit<MatchmakingPlayerEntry, 'teamLevelSum' | 'rating' | 'joinedAt'>): {
    immediateBot: boolean;
  } {
    this.cancel(entry.socketId);

    const teamLevelSum = entry.team.reduce((sum, m) => sum + m.level, 0);
    const rating = computeMatchmakingRating(entry.trophies, teamLevelSum);
    const fullEntry: MatchmakingPlayerEntry = {
      ...entry,
      teamLevelSum,
      rating,
      joinedAt: Date.now(),
    };

    // اگر کاربر کمتر از ۳ بازی انجام داده باشد، بلافاصله ربات هم‌سطح با اسم فارسی ساخته می‌شود
    if (fullEntry.totalMatchesPlayed < this.newPlayerThreshold) {
      const bot = buildLevelMatchedBot(fullEntry.trophies, fullEntry.team);
      this.callbacks.onBotMatched(fullEntry, bot);
      return { immediateBot: true };
    }

    // جستجوی بهترین حریف واقعی در صف بر اساس نزدیک‌ترین امتیاز (۷۰٪ کاپ + ۳۰٪ مجموع لول تیم)
    const opponent = this.findBestOpponent(fullEntry);
    if (opponent) {
      this.removeFromQueue(opponent.socketId);
      void this.syncRedisSnapshot();
      this.callbacks.onPvpMatched(opponent, fullEntry);
      return { immediateBot: false };
    }

    this.queue.set(fullEntry.socketId, fullEntry);
    void this.syncRedisSnapshot();

    // اگر بعد از ۱۰ ثانیه حریف واقعی پیدا نشد، ربات هم‌سطح با اسم فارسی ساخته می‌شود
    const timer = setTimeout(() => {
      const stillWaiting = this.queue.get(fullEntry.socketId);
      if (!stillWaiting) return;

      this.removeFromQueue(fullEntry.socketId);
      void this.syncRedisSnapshot();

      const bot = buildLevelMatchedBot(stillWaiting.trophies, stillWaiting.team);
      this.callbacks.onBotMatched(stillWaiting, bot);
    }, this.botFallbackMs);

    this.timers.set(fullEntry.socketId, timer);
    return { immediateBot: false };
  }

  public cancel(socketId: string): boolean {
    const existed = this.removeFromQueue(socketId);
    if (existed) {
      void this.syncRedisSnapshot();
    }
    return existed;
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
  }

  private findBestOpponent(candidate: MatchmakingPlayerEntry): MatchmakingPlayerEntry | null {
    const now = Date.now();
    let best: MatchmakingPlayerEntry | null = null;
    let bestDiff = Infinity;

    for (const other of this.queue.values()) {
      if (other.socketId === candidate.socketId || other.dbUserId === candidate.dbUserId) {
        continue;
      }

      const waitSec = Math.max(0, (now - other.joinedAt) / 1000);
      // بازه مجاز با گذر زمان گسترش می‌یابد تا انتظار طولانی نشود
      const maxAllowedDiff = 120 + waitSec * 35;
      const diff = Math.abs(other.rating - candidate.rating);

      if (diff <= maxAllowedDiff && diff < bestDiff) {
        best = other;
        bestDiff = diff;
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
    return this.queue.delete(socketId);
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
