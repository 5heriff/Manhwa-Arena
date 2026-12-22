import type { TournamentDTO } from './tournament.js';

export interface SystemConfigDTO {
  id: string;
  adsEnabled: boolean;
  adDailyCap: number;
  adCooldownSec: number;
  adGoldReward: number;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  maintenanceScheduledAt?: string | null;
  battlePassXpMultiplier?: number;
  pvpWinGoldMultiplier?: number;
  globalAnnouncement: string | null;
  customBlockedWords?: string[];
  customAllowedWords?: string[];
  updatedAt: string;
}

export interface SystemStatusDTO {
  adsEnabled: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  maintenanceScheduledAt?: string | null;
  battlePassXpMultiplier?: number;
  pvpWinGoldMultiplier?: number;
  globalAnnouncement: string | null;
}

export interface UpdateSystemConfigPayload {
  adsEnabled?: boolean;
  adDailyCap?: number;
  adCooldownSec?: number;
  adGoldReward?: number;
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
  battlePassXpMultiplier?: number;
  pvpWinGoldMultiplier?: number;
  globalAnnouncement?: string | null;
  customBlockedWords?: string[];
  customAllowedWords?: string[];
}

export interface AdminOverviewDTO {
  totalUsers: number;
  onlineUsers: number;
  activeMatches: number;
  totalClans: number;
  activeTournamentParticipants: number;
  totalGoldInCirculation: number;
  totalCrystalsInCirculation: number;
  activeTournament: TournamentDTO | null;
}

export interface AdminUserSummaryDTO {
  id: string;
  externalId: string;
  username: string;
  trophies: number;
  gold: number;
  crystals: number;
  clanId: string | null;
  clanName: string | null;
  clanTag: string | null;
  isAdmin: boolean;
  isBanned: boolean;
  banReason: string | null;
  chatMutedUntil: string | null;
  shadowMutedUntil?: string | null;
  createdAt: string;
}

export interface AdminMuteUserPayload {
  /** مدت سکوت به دقیقه (۰ یا null برای رفع سکوت) */
  durationMinutes: number | null;
}

export interface AdminShadowMuteUserPayload {
  /** مدت سکوت مخفی به دقیقه (۰ یا null برای رفع سکوت مخفی) */
  durationMinutes: number | null;
}

export interface AdminGrantCurrencyPayload {
  currency: 'gold' | 'crystals';
  /** مقدار مثبت برای اعطا، مقدار منفی برای کسر */
  amount: number;
  reason: string;
}

export interface AdminBanUserPayload {
  isBanned: boolean;
  banReason?: string | null;
}

export interface AdminCreateCustomTournamentPayload {
  title: string;
  description?: string;
  durationDays: number;
  maxWins: number;
  maxLosses?: number;
  reentryCrystalCost: number;
}

export interface AdminAuditLogDTO {
  id: string;
  adminUserId: string;
  adminUsername: string;
  action: string;
  targetId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface SystemAnnouncementSocketPayload {
  message: string | null;
  updatedAt: string;
}

export interface SystemKickedSocketPayload {
  reason: 'BANNED' | 'MAINTENANCE' | 'ADMIN';
  messageFa: string;
}

export interface SystemWarningSocketPayload {
  messageFa: string;
  adminUsername: string;
  createdAt: string;
}

export interface SystemMaintenanceCountdownPayload {
  scheduledAt: string | null;
  messageFa: string;
}

export interface SystemGiftAvailablePayload {
  giftId: string;
  title: string;
  gold: number;
  crystals: number;
}

// --- Phase 2: DM Moderation ---
export interface AdminDmUserBriefDTO {
  id: string;
  username: string;
  trophies: number;
  isBanned: boolean;
  chatMutedUntil: string | null;
}

export interface AdminDmConversationSummaryDTO {
  pairKey: string;
  userA: AdminDmUserBriefDTO;
  userB: AdminDmUserBriefDTO;
  lastMessage: {
    id: string;
    senderId: string;
    content: string;
    type: string;
    stickerId: string | null;
    createdAt: string;
  } | null;
  totalMessages: number;
}

export interface AdminDmMessageDTO {
  id: string;
  pairKey: string;
  senderId: string;
  senderUsername: string;
  receiverId: string;
  type: 'TEXT' | 'STICKER';
  content: string;
  stickerId: string | null;
  readAt: string | null;
  createdAt: string;
}

// --- Phase 2: Player Inspector ---
export interface AdminPlayerDetailsDTO {
  user: AdminUserSummaryDTO & {
    playerTag: string;
    bio: string | null;
    peakTrophies: number;
    totalMatchesPlayed: number;
    highestPveStage: number;
    clanRole: string | null;
  };
  characters: Array<{
    characterId: string;
    level: number;
    cards: number;
  }>;
  chestSlots: Array<{
    id: string;
    slotIndex: number;
    chestType: string;
    status: string;
    durationSec: number;
    unlockStartAt: string | null;
  }>;
  cosmetics: Array<{
    cosmeticId: string;
    category: string;
    unlockedAt: string;
  }>;
  recentMatches: Array<{
    id: string;
    matchId: string;
    mode: string;
    player1Id: string | null;
    player2Id: string | null;
    player1Name: string;
    player2Name: string;
    winnerSide: string;
    turns: number;
    p1TrophyDelta: number;
    p2TrophyDelta: number;
    createdAt: string;
  }>;
  leaverStatus: {
    strikeCount: number;
    locked: boolean;
    remainingSec: number;
    lockoutUntil: number | null;
  };
}

export type AdminGrantItemPayload =
  | { kind: 'character_cards'; characterId: string; amount: number; reason: string }
  | { kind: 'cosmetic'; cosmeticId: string; reason: string }
  | { kind: 'chest'; chestType: 'bronze' | 'silver' | 'gold' | 'legendary'; reason: string };

// --- Phase 2: Live Matches & Anti-Abuse Radar ---
export interface AdminLiveMatchDTO {
  matchId: string;
  mode: string;
  turn: number;
  startedAt: string;
  elapsedSec: number;
  p1: { dbUserId?: string; username: string; trophies: number };
  p2: { dbUserId?: string; username: string; trophies: number; isBot: boolean };
}

export interface AdminAntiAbuseRadarDTO {
  leaverOffenders: Array<{
    userId: string;
    username: string;
    strikeCount: number;
    locked: boolean;
    remainingSec: number;
    lockoutUntil: number | null;
  }>;
  earlySurrenders: Array<{
    userId: string;
    username: string;
    count: number;
  }>;
  rateLimitViolations: Array<{
    socketId: string;
    userId: string | null;
    username: string | null;
    eventName: string;
    errorCode: string;
    timestamp: string;
  }>;
}

// --- Phase 2: Clan Moderation ---
export interface AdminClanDetailsDTO {
  id: string;
  name: string;
  tag: string;
  description: string;
  badgeId: string;
  pinnedMessage: string | null;
  pinnedByUsername: string | null;
  memberCount: number;
  maxMembers: number;
  totalTrophies: number;
  leaderUsername: string | null;
  members?: Array<{
    userId: string;
    username: string;
    role: string;
    trophies: number;
    donationsThisWeek: number;
  }>;
}

// --- Phase 2: Global Gifts ---
export type GlobalGiftTargetScope = 'ALL' | 'ACTIVE_24H' | 'ACTIVE_7D';

export interface GlobalGiftDTO {
  id: string;
  title: string;
  message: string;
  gold: number;
  crystals: number;
  targetScope: GlobalGiftTargetScope;
  createdByAdminId: string;
  expiresAt: string;
  createdAt: string;
  claimCount?: number;
}

export interface CreateGlobalGiftPayload {
  title: string;
  message: string;
  gold: number;
  crystals: number;
  targetScope: GlobalGiftTargetScope;
  expiresInHours: number;
}

// --- Phase 2: Health & Growth ---
export interface AdminHealthDTO {
  memoryMb: {
    rss: number;
    heapUsed: number;
    heapTotal: number;
  };
  uptimeSec: number;
  socketConnections: number;
  activeMatches: number;
  redisStatus: 'connected' | 'disabled' | 'disconnected';
  dbLatencyMs: number;
  growth: {
    newUsersToday: number;
    activeUsers24h: number;
    matchesLast24h: number;
    totalDmMessages: number;
  };
}
