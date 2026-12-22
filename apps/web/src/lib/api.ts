import type {
  AdPlacement,
  AdminAuditLogDTO,
  AdminAntiAbuseRadarDTO,
  AdminBanUserPayload,
  AdminClanDetailsDTO,
  AdminClanSummaryDTO,
  AdminDmConversationSummaryDTO,
  AdminDmMessageDTO,
  AdminGrantItemPayload,
  AdminHealthDTO,
  AdminLiveMatchDTO,
  AdminMuteUserPayload,
  AdminPlayerDetailsDTO,
  AdminResolveReportPayload,
  AdminShadowMuteUserPayload,
  CreateGlobalGiftPayload,
  GlobalGiftDTO,
  AdminCreateCustomTournamentPayload,
  AdminFilterWordsDTO,
  AdminGlobalChatStateDTO,
  AdminGrantCurrencyPayload,
  AdminOverviewDTO,
  AdminUserSummaryDTO,
  AutoModLogDTO,
  ChatReportDTO,
  ClanMessageDTO,
  DirectMessageDTO,
  DmConversationDTO,
  GlobalChatMessageDTO,
  GlobalChatRoomInfoDTO,
  AdStatusDTO,
  AdWatchTokenDTO,
  ChestRewardDTO,
  ClanDetailDTO,
  ClanDonationStateDTO,
  ClanInviteDTO,
  ClanInviteStatus,
  ClanProfileDTO,
  ClanRole,
  ClanSummaryDTO,
  UpdateClanSettingsInput,
  CosmeticsStateDTO,
  MyClanResponseDTO,
  DailyOfferDTO,
  DailyOffersResponseDTO,
  DailyQuestDTO,
  DailyQuestsResponseDTO,
  FriendSearchResultDTO,
  FriendsListResponseDTO,
  FriendshipStatus,
  LeaderboardDTO,
  LeagueId,
  LeagueStatusDTO,
  PublicPlayerProfileDTO,
  RetentionBadgesDTO,
  SeasonPassClaimResultDTO,
  SeasonPassProgressDTO,
  SeasonPassTrack,
  ShopItemDTO,
  SystemConfigDTO,
  SystemStatusDTO,
  TournamentDTO,
  TournamentEntryDTO,
  TournamentLeaderboardDTO,
  TournamentStateResponseDTO,
  UpdateProfilePayload,
  UpdateSystemConfigPayload,
  UserProfileDTO,
} from '@manhwa-arena/shared';

export const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? '';

interface ApiErrorShape {
  ok: false;
  error?: string;
  messageFa?: string;
  suggestions?: string[];
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly suggestions?: string[];

  constructor(message: string, status: number, code?: string, suggestions?: string[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.suggestions = suggestions;
  }
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(`${SERVER_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  if (!text) {
    throw new Error(
      res.ok
        ? 'پاسخ خالی از سرور دریافت شد.'
        : `خطا در ارتباط با سرور (کد ${res.status})`,
    );
  }

  let data: T | ApiErrorShape;
  try {
    data = JSON.parse(text) as T | ApiErrorShape;
  } catch {
    throw new Error(
      res.ok
        ? 'پاسخ نامعتبر از سرور دریافت شد.'
        : `پاسخ نامعتبر از سرور (کد ${res.status})`,
    );
  }

  if (!res.ok) {
    const err = data as ApiErrorShape;
    throw new ApiError(
      err.messageFa ?? err.error ?? 'خطا در ارتباط با سرور',
      res.status,
      err.error,
      Array.isArray(err.suggestions) ? err.suggestions : undefined,
    );
  }
  return data as T;
}

export const api = {
  login: (username: string) =>
    request<{ ok: true; token: string; profile: UserProfileDTO }>('/api/auth/login', {
      method: 'POST',
      body: { username },
    }),

  getMe: (token: string) =>
    request<{ ok: true; profile: UserProfileDTO }>('/api/me', { token }),

  updateDeck: (token: string, characterIds: string[]) =>
    request<{ ok: true; profile: UserProfileDTO }>('/api/deck', {
      method: 'PUT',
      token,
      body: { characterIds },
    }),

  upgradeCharacter: (token: string, characterId: string) =>
    request<{ ok: true; profile: UserProfileDTO; newLevel: number }>(
      `/api/characters/${encodeURIComponent(characterId)}/upgrade`,
      {
        method: 'POST',
        token,
        body: {
          idempotencyKey: `upg_${characterId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        },
      },
    ),

  startChestUnlock: (token: string, slotIndex: number) =>
    request<{ ok: true; profile: UserProfileDTO }>(`/api/chests/${slotIndex}/start`, {
      method: 'POST',
      token,
    }),

  openChest: (token: string, slotIndex: number, instant = false) =>
    request<{ ok: true; reward: ChestRewardDTO; profile: UserProfileDTO }>(
      `/api/chests/${slotIndex}/open`,
      {
        method: 'POST',
        token,
        body: {
          instant,
          idempotencyKey: `open_${slotIndex}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        },
      },
    ),

  getShop: () =>
    request<{ ok: true; items: ShopItemDTO[] }>('/api/shop'),

  purchaseShopItem: (token: string, itemId: string, idempotencyKey: string) =>
    request<{
      ok: true;
      profile: UserProfileDTO;
      chestReward: ChestRewardDTO | null;
      transactionId: string;
      replayed: boolean;
    }>('/api/shop/purchase', {
      method: 'POST',
      token,
      body: { itemId, idempotencyKey },
    }),

  getRetentionBadges: (token: string) =>
    request<{ ok: true; badges: RetentionBadgesDTO }>('/api/retention/badges', { token }),

  getQuests: (token: string) =>
    request<{ ok: true } & DailyQuestsResponseDTO>('/api/quests', { token }),

  claimQuest: (token: string, questId: string) =>
    request<{
      ok: true;
      quest: DailyQuestDTO;
      goldEarned: number;
      passXpEarned: number;
      battlePassProgress: SeasonPassProgressDTO;
      quests: DailyQuestsResponseDTO;
      profile: UserProfileDTO;
    }>(`/api/quests/${encodeURIComponent(questId)}/claim`, {
      method: 'POST',
      token,
      body: {
        idempotencyKey: `quest_${questId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      },
    }),

  getBattlePass: (token: string) =>
    request<{ ok: true; progress: SeasonPassProgressDTO }>('/api/battle-pass', { token }),

  claimBattlePassTier: (token: string, tier: number, track: SeasonPassTrack) =>
    request<{
      ok: true;
      result: SeasonPassClaimResultDTO;
      profile: UserProfileDTO;
    }>('/api/battle-pass/claim', {
      method: 'POST',
      token,
      body: {
        tier,
        track,
        idempotencyKey: `bp_${track}_t${tier}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      },
    }),

  purchaseBattlePassPremium: (token: string) =>
    request<{
      ok: true;
      progress: SeasonPassProgressDTO;
      profile: UserProfileDTO;
      replayed: boolean;
    }>('/api/battle-pass/purchase-premium', {
      method: 'POST',
      token,
      body: {
        idempotencyKey: `bp_prem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      },
    }),

  getLeagues: (token: string) =>
    request<{ ok: true; status: LeagueStatusDTO }>('/api/leagues', { token }),

  claimLeagueReward: (token: string, leagueId: LeagueId) =>
    request<{
      ok: true;
      leagueId: LeagueId;
      goldEarned: number;
      crystalsEarned: number;
      chestReward: ChestRewardDTO | null;
      leagueStatus: LeagueStatusDTO;
      profile: UserProfileDTO;
    }>(`/api/leagues/${encodeURIComponent(leagueId)}/claim`, {
      method: 'POST',
      token,
      body: {
        idempotencyKey: `league_${leagueId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      },
    }),

  getLeaderboard: (token: string) =>
    request<{ ok: true; leaderboard: LeaderboardDTO }>('/api/leaderboard', { token }),

  getDailyOffers: (token: string) =>
    request<{ ok: true } & DailyOffersResponseDTO>('/api/shop/daily-offers', { token }),

  claimDailyOffer: (token: string, slotIndex: number) =>
    request<{
      ok: true;
      offer: DailyOfferDTO;
      dailyOffers: DailyOffersResponseDTO;
      profile: UserProfileDTO;
    }>(`/api/shop/daily-offers/${slotIndex}/claim`, {
      method: 'POST',
      token,
      body: {
        idempotencyKey: `offer_s${slotIndex}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      },
    }),

  getCosmetics: (token: string) =>
    request<{ ok: true; cosmetics: CosmeticsStateDTO }>('/api/cosmetics', { token }),

  purchaseCosmetic: (token: string, cosmeticId: string) =>
    request<{ ok: true; cosmetics: CosmeticsStateDTO; profile: UserProfileDTO }>(
      `/api/cosmetics/${encodeURIComponent(cosmeticId)}/purchase`,
      {
        method: 'POST',
        token,
        body: {
          idempotencyKey: `cosm_${cosmeticId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        },
      },
    ),

  equipFrame: (token: string, frameId: string) =>
    request<{ ok: true; cosmetics: CosmeticsStateDTO; profile: UserProfileDTO }>(
      '/api/cosmetics/equip-frame',
      { method: 'PUT', token, body: { frameId } },
    ),

  equipStickers: (token: string, stickerIds: string[]) =>
    request<{ ok: true; cosmetics: CosmeticsStateDTO; profile: UserProfileDTO }>(
      '/api/cosmetics/equip-stickers',
      { method: 'PUT', token, body: { stickerIds } },
    ),

  getAdStatus: (token: string) =>
    request<{ ok: true; status: AdStatusDTO }>('/api/ads/status', { token }),

  startAd: (token: string, placement: AdPlacement, chestSlotIndex?: number) =>
    request<{ ok: true; watch: AdWatchTokenDTO }>('/api/ads/start', {
      method: 'POST',
      token,
      body: { placement, chestSlotIndex },
    }),

  completeAd: (token: string, adToken: string) =>
    request<{
      ok: true;
      placement: AdPlacement;
      goldEarned: number;
      timeReducedSec: number;
      adStatus: AdStatusDTO;
      profile: UserProfileDTO;
    }>('/api/ads/complete', {
      method: 'POST',
      token,
      body: { token: adToken },
    }),

  searchClans: (token: string, q?: string) => {
    const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return request<{ ok: true; clans: ClanSummaryDTO[] }>(`/api/clans${qs}`, { token });
  },

  getClanTagSuggestions: (token: string, opts?: { tag?: string; name?: string }) => {
    const params = new URLSearchParams();
    if (opts?.tag?.trim()) params.set('tag', opts.tag.trim());
    if (opts?.name?.trim()) params.set('name', opts.name.trim());
    const qs = params.toString() ? `?${params.toString()}` : '';
    return request<{ ok: true; suggestions: string[] }>(`/api/clans/tag-suggestions${qs}`, {
      token,
    });
  },

  getMyClan: (token: string) =>
    request<{ ok: true } & MyClanResponseDTO>('/api/clans/me', { token }),

  getClanProfile: (token: string, clanId: string) =>
    request<{ ok: true; profile: ClanProfileDTO }>(
      `/api/clans/${encodeURIComponent(clanId)}/profile`,
      { token },
    ),

  updateClanSettings: (token: string, payload: UpdateClanSettingsInput) =>
    request<{ ok: true; clan: ClanDetailDTO }>('/api/clans/me/settings', {
      method: 'PATCH',
      token,
      body: payload,
    }),

  createClan: (
    token: string,
    payload: {
      name: string;
      tag: string;
      description?: string;
      badgeId: string;
      minTrophies: number;
      isOpen: boolean;
    },
  ) =>
    request<{
      ok: true;
      clan: ClanDetailDTO;
      donationState: ClanDonationStateDTO;
      profile: UserProfileDTO;
    }>('/api/clans', {
      method: 'POST',
      token,
      body: {
        ...payload,
        idempotencyKey: `clan_c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      },
    }),

  joinClan: (token: string, clanId: string) =>
    request<{
      ok: true;
      clan: ClanDetailDTO;
      donationState: ClanDonationStateDTO;
      profile: UserProfileDTO;
    }>(`/api/clans/${encodeURIComponent(clanId)}/join`, {
      method: 'POST',
      token,
    }),

  leaveClan: (token: string) =>
    request<{
      ok: true;
      clanDeleted: boolean;
      newLeaderUserId: string | null;
      profile: UserProfileDTO;
    }>('/api/clans/leave', {
      method: 'POST',
      token,
    }),

  updateClanMemberRole: (
    token: string,
    targetUserId: string,
    action: 'promote' | 'demote',
  ) =>
    request<{ ok: true; newRole: ClanRole; clan: ClanDetailDTO }>(
      `/api/clans/members/${encodeURIComponent(targetUserId)}/role`,
      {
        method: 'POST',
        token,
        body: { action },
      },
    ),

  kickClanMember: (token: string, targetUserId: string) =>
    request<{ ok: true; clan: ClanDetailDTO }>(
      `/api/clans/members/${encodeURIComponent(targetUserId)}/kick`,
      {
        method: 'POST',
        token,
      },
    ),

  getFriends: (token: string) =>
    request<{ ok: true } & FriendsListResponseDTO>('/api/friends', { token }),

  searchUsers: (token: string, q: string) =>
    request<{ ok: true; results: FriendSearchResultDTO[] }>(
      `/api/friends/search?q=${encodeURIComponent(q.trim())}`,
      { token },
    ),

  sendFriendRequest: (token: string, targetUserId: string) =>
    request<
      {
        ok: true;
        friendshipId: string;
        status: FriendshipStatus;
        autoAccepted: boolean;
        targetUserId: string;
      } & FriendsListResponseDTO
    >('/api/friends/requests', {
      method: 'POST',
      token,
      body: { targetUserId },
    }),

  acceptFriendRequest: (token: string, requestId: string) =>
    request<{ ok: true } & FriendsListResponseDTO>(
      `/api/friends/requests/${encodeURIComponent(requestId)}/accept`,
      {
        method: 'POST',
        token,
      },
    ),

  declineFriendRequest: (token: string, requestId: string) =>
    request<{ ok: true } & FriendsListResponseDTO>(
      `/api/friends/requests/${encodeURIComponent(requestId)}/decline`,
      {
        method: 'POST',
        token,
      },
    ),

  cancelFriendRequest: (token: string, requestId: string) =>
    request<{ ok: true } & FriendsListResponseDTO>(
      `/api/friends/requests/${encodeURIComponent(requestId)}`,
      {
        method: 'DELETE',
        token,
      },
    ),

  removeFriend: (token: string, friendUserId: string) =>
    request<{ ok: true } & FriendsListResponseDTO>(
      `/api/friends/${encodeURIComponent(friendUserId)}`,
      {
        method: 'DELETE',
        token,
      },
    ),

  getTournamentCurrent: (token: string) =>
    request<{ ok: true } & TournamentStateResponseDTO>('/api/tournament/current', { token }),

  enterTournament: (token: string) =>
    request<{
      ok: true;
      tournament: TournamentDTO;
      entry: TournamentEntryDTO;
      crystalsSpent: number;
      wasFree: boolean;
      profile: UserProfileDTO;
    }>('/api/tournament/enter', {
      method: 'POST',
      token,
      body: {
        idempotencyKey: `tourn_enter_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      },
    }),

  getTournamentLeaderboard: (token: string) =>
    request<{ ok: true; leaderboard: TournamentLeaderboardDTO }>('/api/tournament/leaderboard', {
      token,
    }),

  getSystemStatus: () =>
    request<{ ok: true; status: SystemStatusDTO }>('/api/system/status'),

  getAdminOverview: (token: string) =>
    request<{ ok: true; overview: AdminOverviewDTO }>('/api/admin/overview', { token }),

  getAdminConfig: (token: string) =>
    request<{ ok: true; config: SystemConfigDTO }>('/api/admin/config', { token }),

  updateAdminConfig: (token: string, patch: UpdateSystemConfigPayload) =>
    request<{ ok: true; config: SystemConfigDTO }>('/api/admin/config', {
      method: 'PATCH',
      token,
      body: patch,
    }),

  searchAdminUsers: (token: string, q?: string) => {
    const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return request<{ ok: true; users: AdminUserSummaryDTO[] }>(`/api/admin/users${qs}`, { token });
  },

  grantAdminCurrency: (token: string, userId: string, payload: AdminGrantCurrencyPayload) =>
    request<{
      ok: true;
      result: {
        userId: string;
        currency: 'gold' | 'crystals';
        amount: number;
        balanceAfter: number;
        transactionId: string;
      };
    }>(`/api/admin/users/${encodeURIComponent(userId)}/grant`, {
      method: 'POST',
      token,
      body: payload,
    }),

  banAdminUser: (token: string, userId: string, payload: AdminBanUserPayload) =>
    request<{ ok: true; user: AdminUserSummaryDTO }>(
      `/api/admin/users/${encodeURIComponent(userId)}/ban`,
      {
        method: 'POST',
        token,
        body: payload,
      },
    ),

  muteAdminUser: (token: string, userId: string, payload: AdminMuteUserPayload) =>
    request<{ ok: true; user: AdminUserSummaryDTO }>(
      `/api/admin/users/${encodeURIComponent(userId)}/mute`,
      {
        method: 'POST',
        token,
        body: payload,
      },
    ),

  createAdminCustomTournament: (token: string, payload: AdminCreateCustomTournamentPayload) =>
    request<{ ok: true; tournament: TournamentDTO }>('/api/admin/tournament/custom', {
      method: 'POST',
      token,
      body: payload,
    }),

  getAdminAuditLogs: (
    token: string,
    opts?: { action?: string; q?: string; limit?: number },
  ) => {
    const params = new URLSearchParams();
    if (opts?.action) params.set('action', opts.action);
    if (opts?.q) params.set('q', opts.q);
    if (opts?.limit) params.set('limit', String(opts.limit));
    const qs = params.toString();
    return request<{ ok: true; logs: AdminAuditLogDTO[] }>(
      `/api/admin/audit-logs${qs ? `?${qs}` : ''}`,
      { token },
    );
  },

  // ── سیستم پروفایل بازیکن و دعوت‌نامه‌های کلن ──

  getPublicProfile: (token: string, identifier: string) =>
    request<{ ok: true; profile: PublicPlayerProfileDTO }>(
      `/api/profile/${encodeURIComponent(identifier)}`,
      { token },
    ),

  updateOwnProfile: (token: string, payload: UpdateProfilePayload) =>
    request<{ ok: true; publicProfile: PublicPlayerProfileDTO; profile: UserProfileDTO }>(
      '/api/profile/me',
      {
        method: 'PATCH',
        token,
        body: payload,
      },
    ),

  sendClanInvite: (token: string, targetUserId: string) =>
    request<{ ok: true; invite: ClanInviteDTO }>(
      `/api/clans/invite/${encodeURIComponent(targetUserId)}`,
      {
        method: 'POST',
        token,
      },
    ),

  getMyClanInvites: (token: string) =>
    request<{ ok: true; invites: ClanInviteDTO[] }>('/api/clans/invites', { token }),

  respondClanInvite: (token: string, inviteId: string, accept: boolean) =>
    request<
      {
        ok: true;
        status: ClanInviteStatus;
        invites: ClanInviteDTO[];
        profile: UserProfileDTO;
      } & MyClanResponseDTO
    >(`/api/clans/invites/${encodeURIComponent(inviteId)}/respond`, {
      method: 'POST',
      token,
      body: { accept },
    }),

  // ── چت خصوصی با دوستان (DM) ──

  getDmConversations: (token: string) =>
    request<{ ok: true; conversations: DmConversationDTO[] }>('/api/dm/conversations', { token }),

  getDmMessages: (token: string, friendUserId: string, limit = 80) =>
    request<{ ok: true; messages: DirectMessageDTO[] }>(
      `/api/dm/${encodeURIComponent(friendUserId)}/messages?limit=${limit}`,
      { token },
    ),

  // ── مرکز مانیتورینگ و مدیریت چت ادمین ──

  shadowMuteAdminUser: (token: string, userId: string, payload: AdminShadowMuteUserPayload) =>
    request<{ ok: true; user: AdminUserSummaryDTO }>(
      `/api/admin/users/${encodeURIComponent(userId)}/shadow-mute`,
      {
        method: 'POST',
        token,
        body: payload,
      },
    ),

  getAdminGlobalChat: (token: string, roomId = 'global:1') =>
    request<{ ok: true } & AdminGlobalChatStateDTO>(
      `/api/admin/chat/global?roomId=${encodeURIComponent(roomId)}`,
      { token },
    ),

  deleteAdminGlobalMessage: (token: string, roomId: string, messageId: string) =>
    request<{ ok: true; deleted: boolean; roomId: string; messageId: string }>(
      `/api/admin/chat/global/${encodeURIComponent(roomId)}/${encodeURIComponent(messageId)}`,
      { method: 'DELETE', token },
    ),

  updateAdminGlobalRoomSettings: (
    token: string,
    roomId: string,
    payload: { frozen?: boolean; slowModeSec?: number },
  ) =>
    request<{ ok: true; room?: GlobalChatRoomInfoDTO; rooms: GlobalChatRoomInfoDTO[] }>(
      `/api/admin/chat/global/${encodeURIComponent(roomId)}/settings`,
      { method: 'POST', token, body: payload },
    ),

  sendAdminStaffMessage: (token: string, roomId: string, content: string) =>
    request<{ ok: true; message: GlobalChatMessageDTO }>(
      `/api/admin/chat/global/${encodeURIComponent(roomId)}/staff-message`,
      { method: 'POST', token, body: { content } },
    ),

  getAdminChatClans: (token: string, q = '') =>
    request<{ ok: true; clans: AdminClanSummaryDTO[] }>(
      `/api/admin/chat/clans?q=${encodeURIComponent(q.trim())}`,
      { token },
    ),

  getAdminClanMessages: (token: string, clanId: string) =>
    request<{ ok: true; clanId: string; messages: ClanMessageDTO[] }>(
      `/api/admin/chat/clans/${encodeURIComponent(clanId)}/messages`,
      { token },
    ),

  deleteAdminClanMessage: (token: string, clanId: string, messageId: string) =>
    request<{ ok: true; deleted: boolean; clanId: string | null; messageId: string }>(
      `/api/admin/chat/clans/${encodeURIComponent(clanId)}/${encodeURIComponent(messageId)}`,
      { method: 'DELETE', token },
    ),

  getAdminChatReports: (token: string, status: 'PENDING' | 'ALL' = 'PENDING') =>
    request<{ ok: true; reports: ChatReportDTO[] }>(
      `/api/admin/chat/reports?status=${status}`,
      { token },
    ),

  resolveAdminChatReport: (
    token: string,
    reportId: string,
    payload: AdminResolveReportPayload,
  ) =>
    request<{ ok: true; report: ChatReportDTO }>(
      `/api/admin/chat/reports/${encodeURIComponent(reportId)}/resolve`,
      { method: 'POST', token, body: payload },
    ),

  getAdminAutoModLogs: (token: string) =>
    request<{ ok: true; logs: AutoModLogDTO[] }>('/api/admin/chat/automod-logs', { token }),

  getAdminFilterWords: (token: string) =>
    request<{ ok: true } & AdminFilterWordsDTO>('/api/admin/chat/filter-words', { token }),

  updateAdminFilterWords: (token: string, payload: Partial<AdminFilterWordsDTO>) =>
    request<{ ok: true } & AdminFilterWordsDTO>('/api/admin/chat/filter-words', {
      method: 'PATCH',
      token,
      body: payload,
    }),

  // Phase 2: Admin DM Moderation
  getAdminDmConversations: (token: string, opts?: { q?: string; userId?: string }) => {
    const params = new URLSearchParams();
    if (opts?.q) params.set('q', opts.q);
    if (opts?.userId) params.set('userId', opts.userId);
    const qs = params.toString();
    return request<{ ok: true; conversations: AdminDmConversationSummaryDTO[] }>(
      `/api/admin/chat/dm/conversations${qs ? `?${qs}` : ''}`,
      { token },
    );
  },

  getAdminDmMessages: (token: string, pairKey: string) =>
    request<{ ok: true; messages: AdminDmMessageDTO[] }>(
      `/api/admin/chat/dm/${encodeURIComponent(pairKey)}/messages`,
      { token },
    ),

  deleteAdminDmMessage: (token: string, messageId: string) =>
    request<{ ok: true; messageId: string; pairKey: string }>(
      `/api/admin/chat/dm/messages/${encodeURIComponent(messageId)}`,
      { method: 'DELETE', token },
    ),

  // Phase 2: Player Inspector
  getAdminUserDetails: (token: string, userId: string) =>
    request<{ ok: true; details: AdminPlayerDetailsDTO }>(
      `/api/admin/users/${encodeURIComponent(userId)}/details`,
      { token },
    ),

  grantAdminUserItem: (token: string, userId: string, payload: AdminGrantItemPayload) =>
    request<{ ok: true; kind: string }>(
      `/api/admin/users/${encodeURIComponent(userId)}/grant-item`,
      { method: 'POST', token, body: payload },
    ),

  clearAdminUserBio: (token: string, userId: string) =>
    request<{ ok: true }>(`/api/admin/users/${encodeURIComponent(userId)}/clear-bio`, {
      method: 'POST',
      token,
    }),

  renameAdminUser: (token: string, userId: string, username: string, reason: string) =>
    request<{ ok: true; userId: string; username: string }>(
      `/api/admin/users/${encodeURIComponent(userId)}/rename`,
      { method: 'POST', token, body: { username, reason } },
    ),

  adjustAdminUserTrophies: (token: string, userId: string, delta: number, reason: string) =>
    request<{ ok: true; userId: string; trophies: number; delta: number }>(
      `/api/admin/users/${encodeURIComponent(userId)}/trophies`,
      { method: 'POST', token, body: { delta, reason } },
    ),

  clearAdminUserLeaverLockout: (token: string, userId: string) =>
    request<{ ok: true }>(
      `/api/admin/users/${encodeURIComponent(userId)}/clear-leaver-lockout`,
      { method: 'POST', token },
    ),

  warnAdminUser: (token: string, userId: string, messageFa: string) =>
    request<{ ok: true; warning: { messageFa: string; adminUsername: string; createdAt: string } }>(
      `/api/admin/users/${encodeURIComponent(userId)}/warn`,
      { method: 'POST', token, body: { messageFa } },
    ),

  // Phase 2: Live Matches & Anti-Abuse Radar
  getAdminLiveMatches: (token: string) =>
    request<{ ok: true; matches: AdminLiveMatchDTO[] }>('/api/admin/matches/live', { token }),

  forceEndAdminMatch: (token: string, matchId: string, reasonFa?: string) =>
    request<{ ok: true; matchId: string }>(
      `/api/admin/matches/${encodeURIComponent(matchId)}/force-end`,
      { method: 'POST', token, body: { reasonFa } },
    ),

  getAdminAntiAbuseRadar: (token: string) =>
    request<{ ok: true; radar: AdminAntiAbuseRadarDTO }>('/api/admin/anti-abuse/radar', { token }),

  // Phase 2: Clan Moderation
  getAdminClansDetailed: (token: string, q?: string) =>
    request<{ ok: true; clans: AdminClanDetailsDTO[] }>(
      `/api/admin/clans${q ? `?q=${encodeURIComponent(q)}` : ''}`,
      { token },
    ),

  getAdminClanDetails: (token: string, clanId: string) =>
    request<{ ok: true; clan: AdminClanDetailsDTO }>(
      `/api/admin/clans/${encodeURIComponent(clanId)}`,
      { token },
    ),

  updateAdminClan: (
    token: string,
    clanId: string,
    patch: { name?: string; tag?: string; description?: string; pinnedMessage?: string | null; reason?: string },
  ) =>
    request<{ ok: true; clan: AdminClanDetailsDTO }>(
      `/api/admin/clans/${encodeURIComponent(clanId)}`,
      { method: 'PATCH', token, body: patch },
    ),

  transferAdminClanLeader: (token: string, clanId: string, newLeaderUserId: string, reason: string) =>
    request<{ ok: true; clan: AdminClanDetailsDTO }>(
      `/api/admin/clans/${encodeURIComponent(clanId)}/transfer-leader`,
      { method: 'POST', token, body: { newLeaderUserId, reason } },
    ),

  disbandAdminClan: (token: string, clanId: string, reason: string) =>
    request<{ ok: true; disbanded: true; memberCount: number }>(
      `/api/admin/clans/${encodeURIComponent(clanId)}`,
      { method: 'DELETE', token, body: { reason } },
    ),

  // Phase 2: Global Gifts
  getAdminGifts: (token: string) =>
    request<{ ok: true; gifts: GlobalGiftDTO[] }>('/api/admin/gifts', { token }),

  createAdminGift: (token: string, payload: CreateGlobalGiftPayload) =>
    request<{ ok: true; gift: GlobalGiftDTO }>('/api/admin/gifts', {
      method: 'POST',
      token,
      body: payload,
    }),

  deleteAdminGift: (token: string, giftId: string) =>
    request<{ ok: true }>(`/api/admin/gifts/${encodeURIComponent(giftId)}`, {
      method: 'DELETE',
      token,
    }),

  getPendingGifts: (token: string) =>
    request<{ ok: true; gifts: GlobalGiftDTO[] }>('/api/gifts/pending', { token }),

  claimGift: (token: string, giftId: string) =>
    request<{ ok: true; giftId: string; gold: number; crystals: number; newGold: number; newCrystals: number }>(
      `/api/gifts/${encodeURIComponent(giftId)}/claim`,
      { method: 'POST', token },
    ),

  // Phase 2: Maintenance Schedule & Health
  scheduleAdminMaintenance: (token: string, delayMinutes: number | null, message?: string) =>
    request<{ ok: true; scheduledAt: string | null; messageFa: string }>(
      '/api/admin/maintenance/schedule',
      { method: 'POST', token, body: { delayMinutes, message } },
    ),

  getAdminHealth: (token: string) =>
    request<{ ok: true; health: AdminHealthDTO }>('/api/admin/health', { token }),
};
