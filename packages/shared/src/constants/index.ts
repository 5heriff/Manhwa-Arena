export const TURN_DURATION_SECONDS = 18;
export const TURN_DURATION_MS = TURN_DURATION_SECONDS * 1000;
export const MAX_ENERGY = 6;
export const MAX_AURA = 100;
export const TEAM_SIZE = 3;
export const SUDDEN_DEATH_TURN = 20;

export const MAX_CHEST_SLOTS = 4;
export const CHEST_CYCLE_LENGTH = 50;
export const MATCHMAKING_BOT_FALLBACK_MS = 10_000;
export const MATCHMAKING_NEW_PLAYER_BOT_THRESHOLD = 3;

export const EMOTE_COOLDOWN_MS = 3_000;
export const EMOTE_DISPLAY_MS = 2_500;
export const RECONNECT_GRACE_MS = 60_000;

export const CHEST_DURATIONS_SEC = {
  silver: 2 * 60 * 60,     // 2 hours (7200s)
  gold: 6 * 60 * 60,       // 6 hours (21600s)
  epic: 12 * 60 * 60,      // 12 hours (43200s)
  legendary: 24 * 60 * 60, // 24 hours (86400s)
} as const;

export const CHEST_LABELS_FA = {
  silver: 'صندوقچه نقره‌ای',
  gold: 'صندوقچه طلایی',
  epic: 'صندوقچه حماسی',
  legendary: 'صندوقچه افسانه‌ای',
} as const;

export const MATCH_REWARDS = {
  winTrophies: 30,
  lossTrophies: -15,
  winGold: 65,
  lossGold: 15,
  practiceWinGold: 10,
} as const;

export const STAT_LABELS_FA = {
  hp: 'جان (HP)',
  atk: 'حمله (ATK)',
  def: 'دفاع (DEF)',
  critRate: 'شانس کریت',
} as const;

export const DEFAULT_USER_STARTING_GOLD = 500;
export const DEFAULT_USER_STARTING_CRYSTALS = 100;
export const DEFAULT_PVE_MAX_STAGE_UNLOCKED = 1;
export const PVE_TOTAL_STAGES = 5;
