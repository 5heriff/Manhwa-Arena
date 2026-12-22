import { randomUUID } from 'node:crypto';
import {
  DEFAULT_BANNER_ID,
  DEFAULT_CHAT_STYLE_ID,
  DEFAULT_EQUIPPED_FRAME_ID,
  DEFAULT_EQUIPPED_STICKER_IDS,
  DEFAULT_TITLE_ID,
  GLOBAL_CHAT_ADMIN_HISTORY_LIMIT,
  GLOBAL_CHAT_AUTO_MUTE_MS,
  GLOBAL_CHAT_HISTORY_LIMIT,
  GLOBAL_CHAT_MESSAGE_MAX_LEN,
  GLOBAL_CHAT_RATE_LIMIT_MS,
  GLOBAL_CHAT_RECRUIT_COOLDOWN_MS,
  GLOBAL_CHAT_ROOM_CAPACITY,
  GLOBAL_CHAT_SPAM_STRIKE_LIMIT,
  GLOBAL_CHAT_SPAM_WINDOW_MS,
  STICKER_BY_ID,
  getLeagueForTrophies,
  type AutoModChannel,
  type AutoModLogDTO,
  type ChatReportContextMessageDTO,
  type GlobalChatJoinedPayload,
  type GlobalChatMessageDTO,
  type GlobalChatRecruitClanDTO,
  type GlobalChatReportPayload,
  type GlobalChatRoomInfoDTO,
  type GlobalChatSendPayload,
  type GlobalChatSenderDTO,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import { defaultProfanityFilter } from '../utils/ProfanityFilter.js';
import { normalizeForModeration, sanitizeDisplayText } from '../utils/textSanitizer.js';
import { isUserAdmin } from './AdminService.js';

export class ChatError extends Error {
  public readonly code: string;
  public readonly messageFa: string;
  public readonly mutedUntil?: string;
  public readonly remainingSec?: number;

  constructor(
    code: string,
    messageFa: string,
    extra?: { mutedUntil?: string; remainingSec?: number },
  ) {
    super(messageFa);
    this.name = 'ChatError';
    this.code = code;
    this.messageFa = messageFa;
    this.mutedUntil = extra?.mutedUntil;
    this.remainingSec = extra?.remainingSec;
  }
}

interface GlobalChatRoom {
  roomId: string;
  index: number;
  members: Set<string>;
  messages: GlobalChatMessageDTO[];
  shadowMessages: GlobalChatMessageDTO[];
  frozen: boolean;
  slowModeSec: number;
}

interface UserSpamState {
  lastSentAt: number;
  lastNormalizedText: string | null;
  strikes: number[];
}

interface ChatReportRecord {
  id: string;
  reporterUserId: string;
  reportedUserId: string;
  messageId: string;
  reason: string;
  createdAt: string;
}

const MAX_REPORTS_BUFFER = 500;
const MAX_ACTIVE_REPORTS_PER_USER = 10;
const AUTO_MOD_LOG_LIMIT = 200;
const SHADOW_HISTORY_LIMIT = 50;
const SPAM_STATE_STALE_MS = 10 * 60_000;
const ALLOWED_SLOW_MODES = new Set([0, 10, 30, 60]);

const LINK_PATTERN = /(https?:\/\/|www\.|t\.me\/|telegram\.me\/|discord\.gg\/|discord\.com\/invite)/i;

function toPersianDigits(num: number): string {
  const digits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(num).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

function formatRemainingFa(remainingSec: number): string {
  const sec = Math.max(1, Math.ceil(remainingSec));
  if (sec >= 60) {
    const mins = Math.ceil(sec / 60);
    return `${toPersianDigits(mins)} دقیقه`;
  }
  return `${toPersianDigits(sec)} ثانیه`;
}

function normalizeForDupCheck(text: string): string {
  return normalizeForModeration(text).spaced;
}

export function containsBlockedWord(text: string): boolean {
  return defaultProfanityFilter.isProfane(text);
}

function makeRoomId(index: number): string {
  return `global:${index}`;
}

function parseRoomIndex(roomId: string): number | null {
  const match = /^global:([1-9]\d*)$/.exec(roomId);
  if (!match) return null;
  const idx = Number(match[1]);
  return Number.isSafeInteger(idx) && idx > 0 ? idx : null;
}

export class GlobalChatService {
  private readonly prisma: PrismaClient;
  private readonly rooms = new Map<string, GlobalChatRoom>();
  private readonly userRoom = new Map<string, string>();
  private readonly spamStates = new Map<string, UserSpamState>();
  private readonly reports: ChatReportRecord[] = [];
  private readonly autoModLogs: AutoModLogDTO[] = [];
  private onAutoModLogged?: (log: AutoModLogDTO) => void;
  private readonly roomCapacity: number;
  private readonly historyLimit: number;
  private readonly adminHistoryLimit: number;
  private readonly nowFn: () => number;

  constructor(
    prisma: PrismaClient,
    options?: {
      roomCapacity?: number;
      historyLimit?: number;
      adminHistoryLimit?: number;
      now?: () => number;
    },
  ) {
    this.prisma = prisma;
    this.roomCapacity = options?.roomCapacity ?? GLOBAL_CHAT_ROOM_CAPACITY;
    this.historyLimit = options?.historyLimit ?? GLOBAL_CHAT_HISTORY_LIMIT;
    this.adminHistoryLimit = options?.adminHistoryLimit ?? GLOBAL_CHAT_ADMIN_HISTORY_LIMIT;
    this.nowFn = options?.now ?? (() => Date.now());
    this.ensureRoom(1);
  }

  public setOnAutoModLogged(cb: (log: AutoModLogDTO) => void): void {
    this.onAutoModLogged = cb;
  }

  public recordAutoModLog(entry: {
    userId: string;
    username: string;
    channel: AutoModChannel;
    roomId: string;
    rawContent: string;
    reason: string;
  }): AutoModLogDTO {
    const log: AutoModLogDTO = {
      id: `am_${randomUUID().slice(0, 12)}`,
      userId: entry.userId,
      username: entry.username || 'بازیکن',
      channel: entry.channel,
      roomId: entry.roomId,
      rawContent: sanitizeDisplayText(entry.rawContent, 300),
      reason: entry.reason,
      createdAt: new Date(this.nowFn()).toISOString(),
    };
    this.autoModLogs.push(log);
    if (this.autoModLogs.length > AUTO_MOD_LOG_LIMIT) {
      this.autoModLogs.splice(0, this.autoModLogs.length - AUTO_MOD_LOG_LIMIT);
    }
    this.onAutoModLogged?.(log);
    return log;
  }

  public getAutoModLogs(): AutoModLogDTO[] {
    return [...this.autoModLogs].reverse();
  }

  private ensureRoom(index: number): GlobalChatRoom {
    const roomId = makeRoomId(index);
    let room = this.rooms.get(roomId);
    if (!room) {
      room = {
        roomId,
        index,
        members: new Set<string>(),
        messages: [],
        shadowMessages: [],
        frozen: false,
        slowModeSec: 0,
      };
      this.rooms.set(roomId, room);
    }
    return room;
  }

  private getSortedRooms(): GlobalChatRoom[] {
    return [...this.rooms.values()].sort((a, b) => a.index - b.index);
  }

  public getRoomInfos(): GlobalChatRoomInfoDTO[] {
    return this.getSortedRooms().map((room) => ({
      roomId: room.roomId,
      labelFa: `اتاق ${toPersianDigits(room.index)}`,
      onlineCount: room.members.size,
      capacity: this.roomCapacity,
      frozen: room.frozen,
      slowModeSec: room.slowModeSec,
    }));
  }

  public getUserRoomId(userId: string): string | null {
    return this.userRoom.get(userId) ?? null;
  }

  public getRoomMemberCount(roomId: string): number {
    return this.rooms.get(roomId)?.members.size ?? 0;
  }

  public getRoomMessages(roomId: string): GlobalChatMessageDTO[] {
    const msgs = (this.rooms.get(roomId)?.messages ?? []).filter((m) => !m.shadowMuted);
    return msgs.slice(-this.historyLimit);
  }

  public getRoomMessagesForAdmin(roomId: string): GlobalChatMessageDTO[] {
    const room = this.rooms.get(roomId);
    if (!room) return [];
    const merged = [...room.messages, ...room.shadowMessages].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
    return merged.slice(-this.adminHistoryLimit);
  }

  public findMessageById(roomId: string | null, messageId: string): GlobalChatMessageDTO | null {
    const candidateRooms =
      roomId && this.rooms.has(roomId) ? [this.rooms.get(roomId)!] : this.getSortedRooms();
    for (const room of candidateRooms) {
      const normal = room.messages.find((m) => m.id === messageId);
      if (normal) return normal;
      const shadow = room.shadowMessages.find((m) => m.id === messageId);
      if (shadow) return shadow;
    }
    return null;
  }

  public getContextMessagesAround(
    roomId: string | null,
    messageId: string,
    radius = 5,
  ): { reportedContent: string; contextMessages: ChatReportContextMessageDTO[]; roomId: string | null } {
    const candidateRooms = roomId && this.rooms.has(roomId)
      ? [this.rooms.get(roomId)!]
      : this.getSortedRooms();

    for (const room of candidateRooms) {
      const merged = [...room.messages, ...room.shadowMessages].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt),
      );
      const idx = merged.findIndex((m) => m.id === messageId);
      if (idx === -1) continue;
      const start = Math.max(0, idx - radius);
      const end = Math.min(merged.length, idx + radius + 1);
      const slice = merged.slice(start, end);
      return {
        roomId: room.roomId,
        reportedContent: merged[idx]!.content,
        contextMessages: slice.map((m) => ({
          id: m.id,
          senderId: m.sender.userId,
          senderName: m.sender.username,
          content: m.content,
          createdAt: m.createdAt,
          isReported: m.id === messageId,
        })),
      };
    }

    return { roomId, reportedContent: '', contextMessages: [] };
  }

  public freezeRoom(roomId: string, frozen: boolean): GlobalChatRoomInfoDTO {
    const idx = parseRoomIndex(roomId);
    if (!idx) throw new ChatError('INVALID_ROOM', 'شناسه اتاق نامعتبر است.');
    const room = this.rooms.get(roomId) ?? this.ensureRoom(idx);
    room.frozen = Boolean(frozen);
    return {
      roomId: room.roomId,
      labelFa: `اتاق ${toPersianDigits(room.index)}`,
      onlineCount: room.members.size,
      capacity: this.roomCapacity,
      frozen: room.frozen,
      slowModeSec: room.slowModeSec,
    };
  }

  public setRoomSlowMode(roomId: string, seconds: number): GlobalChatRoomInfoDTO {
    const idx = parseRoomIndex(roomId);
    if (!idx) throw new ChatError('INVALID_ROOM', 'شناسه اتاق نامعتبر است.');
    const safeSec = ALLOWED_SLOW_MODES.has(seconds) ? seconds : 0;
    const room = this.rooms.get(roomId) ?? this.ensureRoom(idx);
    room.slowModeSec = safeSec;
    return {
      roomId: room.roomId,
      labelFa: `اتاق ${toPersianDigits(room.index)}`,
      onlineCount: room.members.size,
      capacity: this.roomCapacity,
      frozen: room.frozen,
      slowModeSec: room.slowModeSec,
    };
  }

  public deleteMessage(
    roomId: string,
    messageId: string,
  ): { deleted: boolean; roomId: string; messageId: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { deleted: false, roomId, messageId };
    const idx = room.messages.findIndex((m) => m.id === messageId);
    if (idx !== -1) {
      room.messages.splice(idx, 1);
      return { deleted: true, roomId, messageId };
    }
    const shadowIdx = room.shadowMessages.findIndex((m) => m.id === messageId);
    if (shadowIdx !== -1) {
      room.shadowMessages.splice(shadowIdx, 1);
      return { deleted: true, roomId, messageId };
    }
    return { deleted: false, roomId, messageId };
  }

  public async sendStaffMessage(
    adminUserId: string,
    roomId: string,
    rawContent: string,
  ): Promise<GlobalChatMessageDTO> {
    const idx = parseRoomIndex(roomId);
    if (!idx) throw new ChatError('INVALID_ROOM', 'شناسه اتاق نامعتبر است.');
    const room = this.rooms.get(roomId) ?? this.ensureRoom(idx);

    const content = sanitizeDisplayText((rawContent ?? '').trim(), GLOBAL_CHAT_MESSAGE_MAX_LEN);
    if (!content) {
      throw new ChatError('CHAT_EMPTY', 'متن پیام مدیریت نمی‌تواند خالی باشد.');
    }

    const { sender } = await this.loadSenderDTO(adminUserId, this.nowFn(), { skipMuteCheck: true });
    const message: GlobalChatMessageDTO = {
      id: `gc_staff_${randomUUID().slice(0, 10)}`,
      roomId: room.roomId,
      type: 'STAFF',
      isStaff: true,
      sender,
      content,
      createdAt: new Date(this.nowFn()).toISOString(),
    };
    this.pushMessageToRoom(room, message);
    return message;
  }

  private pushMessageToRoom(room: GlobalChatRoom, message: GlobalChatMessageDTO): void {
    // پیام‌های سکوت‌مخفی در بافر جداگانه نگهداری می‌شوند تا تاریخچه عادی اتاق تخریب نشود
    if (message.shadowMuted) {
      room.shadowMessages.push(message);
      if (room.shadowMessages.length > SHADOW_HISTORY_LIMIT) {
        room.shadowMessages.splice(0, room.shadowMessages.length - SHADOW_HISTORY_LIMIT);
      }
      return;
    }
    room.messages.push(message);
    if (room.messages.length > this.adminHistoryLimit) {
      room.messages.splice(0, room.messages.length - this.adminHistoryLimit);
    }
  }

  public pruneSpamStates(nowMs = this.nowFn()): void {
    for (const [uid, state] of this.spamStates) {
      const aliveStrikes = state.strikes.filter((t) => nowMs - t < GLOBAL_CHAT_SPAM_WINDOW_MS);
      state.strikes = aliveStrikes;
      if (
        aliveStrikes.length === 0 &&
        nowMs - state.lastSentAt > SPAM_STATE_STALE_MS
      ) {
        this.spamStates.delete(uid);
      }
    }
  }

  private removeUserFromAllRooms(userId: string): void {
    for (const room of this.rooms.values()) {
      room.members.delete(userId);
    }
  }

  public joinRoom(userId: string): GlobalChatJoinedPayload {
    const existingRoomId = this.userRoom.get(userId);
    if (existingRoomId) {
      const existing = this.rooms.get(existingRoomId);
      if (existing) {
        this.removeUserFromAllRooms(userId);
        existing.members.add(userId);
        return {
          roomId: existing.roomId,
          rooms: this.getRoomInfos(),
          messages: this.getRoomMessages(existing.roomId),
        };
      }
    }

    let targetRoom: GlobalChatRoom | undefined;
    for (const room of this.getSortedRooms()) {
      if (room.members.size < this.roomCapacity) {
        targetRoom = room;
        break;
      }
    }
    if (!targetRoom) {
      const maxIndex = this.getSortedRooms().reduce((max, r) => Math.max(max, r.index), 0);
      targetRoom = this.ensureRoom(maxIndex + 1);
    }

    this.removeUserFromAllRooms(userId);
    targetRoom.members.add(userId);
    this.userRoom.set(userId, targetRoom.roomId);

    return {
      roomId: targetRoom.roomId,
      rooms: this.getRoomInfos(),
      messages: this.getRoomMessages(targetRoom.roomId),
    };
  }

  public switchRoom(userId: string, targetRoomId: string): GlobalChatJoinedPayload {
    const idx = parseRoomIndex(targetRoomId);
    if (!idx) {
      throw new ChatError('INVALID_ROOM', 'شناسه اتاق نامعتبر است.');
    }

    const currentRoomId = this.userRoom.get(userId);
    if (currentRoomId === targetRoomId) {
      const current = this.ensureRoom(idx);
      this.removeUserFromAllRooms(userId);
      current.members.add(userId);
      return {
        roomId: current.roomId,
        rooms: this.getRoomInfos(),
        messages: this.getRoomMessages(current.roomId),
      };
    }

    const target = this.rooms.get(targetRoomId);
    if (!target) {
      throw new ChatError('ROOM_NOT_FOUND', 'اتاق انتخاب‌شده یافت نشد.');
    }

    if (target.members.size >= this.roomCapacity) {
      throw new ChatError('ROOM_FULL', 'ظرفیت این اتاق تکمیل شده است.');
    }

    this.removeUserFromAllRooms(userId);
    target.members.add(userId);
    this.userRoom.set(userId, target.roomId);

    return {
      roomId: target.roomId,
      rooms: this.getRoomInfos(),
      messages: this.getRoomMessages(target.roomId),
    };
  }

  public leaveRoom(userId: string): string | null {
    const currentRoomId = this.userRoom.get(userId);
    this.removeUserFromAllRooms(userId);
    if (!currentRoomId) return null;
    this.userRoom.delete(userId);
    return currentRoomId;
  }

  private async registerSpamStrike(userId: string, nowMs: number): Promise<boolean> {
    let state = this.spamStates.get(userId);
    if (!state) {
      state = { lastSentAt: 0, lastNormalizedText: null, strikes: [] };
      this.spamStates.set(userId, state);
    }

    state.strikes = state.strikes.filter((t) => nowMs - t < GLOBAL_CHAT_SPAM_WINDOW_MS);
    state.strikes.push(nowMs);

    if (state.strikes.length >= GLOBAL_CHAT_SPAM_STRIKE_LIMIT) {
      state.strikes = [];
      const muteUntil = new Date(nowMs + GLOBAL_CHAT_AUTO_MUTE_MS);
      try {
        await this.prisma.user.update({
          where: { id: userId },
          data: { chatMutedUntil: muteUntil },
        });
      } catch (err) {
        console.error('[GlobalChatService] Failed to persist chatMutedUntil:', err);
      }
      return true;
    }
    return false;
  }

  private async loadSenderDTO(
    userId: string,
    nowMs = this.nowFn(),
    options?: { skipMuteCheck?: boolean },
  ): Promise<{
    sender: GlobalChatSenderDTO;
    unlockedStickers: Set<string>;
    clanId: string | null;
    clanRole: string | null;
    shadowMuted: boolean;
    isAdmin: boolean;
  }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        playerTag: true,
        trophies: true,
        equippedFrameId: true,
        avatarHeroId: true,
        collectorAvatarId: true,
        deck: {
          orderBy: { slotIndex: 'asc' },
          take: 1,
          select: { characterId: true },
        },
        titleId: true,
        chatStyleId: true,
        isAdmin: true,
        chatMutedUntil: true,
        shadowMutedUntil: true,
        cosmetics: {
          where: { category: 'sticker' },
          select: { cosmeticId: true },
        },
        clanMembership: {
          select: {
            clanId: true,
            role: true,
            clan: {
              select: {
                tag: true,
                badgeId: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new ChatError('UNAUTHORIZED', 'کاربر یافت نشد.');
    }

    if (!options?.skipMuteCheck && user.chatMutedUntil && user.chatMutedUntil.getTime() > nowMs) {
      const remainingSec = Math.ceil((user.chatMutedUntil.getTime() - nowMs) / 1000);
      throw new ChatError(
        'CHAT_MUTED',
        `حساب شما تا ${formatRemainingFa(remainingSec)} دیگر در چت سکوت شده است.`,
        {
          mutedUntil: user.chatMutedUntil.toISOString(),
          remainingSec,
        },
      );
    }

    const shadowMuted = Boolean(
      !options?.skipMuteCheck &&
        user.shadowMutedUntil &&
        user.shadowMutedUntil.getTime() > nowMs,
    );

    const unlockedStickers = new Set<string>(DEFAULT_EQUIPPED_STICKER_IDS);
    for (const c of user.cosmetics) {
      unlockedStickers.add(c.cosmeticId);
    }

    const sender: GlobalChatSenderDTO = {
      userId: user.id,
      username: user.username,
      playerTag: user.playerTag,
      trophies: user.trophies,
      league: getLeagueForTrophies(user.trophies),
      avatarFrameId: user.equippedFrameId ?? DEFAULT_EQUIPPED_FRAME_ID,
      avatarHeroId: user.avatarHeroId ?? null,
      collectorAvatarId: user.collectorAvatarId ?? null,
      fallbackHeroId: user.deck?.[0]?.characterId ?? null,
      titleId: user.titleId ?? DEFAULT_TITLE_ID,
      chatStyleId: user.chatStyleId ?? DEFAULT_CHAT_STYLE_ID,
      clanTag: user.clanMembership?.clan?.tag ?? null,
      clanBadgeId: user.clanMembership?.clan?.badgeId ?? null,
    };

    // Preserve default banner reference check implicitly via shared types
    void DEFAULT_BANNER_ID;

    return {
      sender,
      unlockedStickers,
      clanId: user.clanMembership?.clanId ?? null,
      clanRole: user.clanMembership?.role ?? null,
      shadowMuted,
      isAdmin: isUserAdmin(user),
    };
  }

  public async sendMessage(
    userId: string,
    payload: GlobalChatSendPayload,
  ): Promise<GlobalChatMessageDTO> {
    const nowMs = this.nowFn();
    if (this.spamStates.size > 100) {
      this.pruneSpamStates(nowMs);
    }
    const roomId = this.userRoom.get(userId);
    if (!roomId || !this.rooms.has(roomId)) {
      this.joinRoom(userId);
    }
    const activeRoom = this.rooms.get(this.userRoom.get(userId)!)!;

    const { sender, unlockedStickers, shadowMuted, isAdmin } = await this.loadSenderDTO(
      userId,
      nowMs,
    );

    if (activeRoom.frozen && !isAdmin) {
      throw new ChatError('ROOM_FROZEN', 'این اتاق موقتاً توسط مدیریت قفل شده است.');
    }

    let state = this.spamStates.get(userId);
    if (!state) {
      state = { lastSentAt: 0, lastNormalizedText: null, strikes: [] };
      this.spamStates.set(userId, state);
    }

    const effectiveCooldownMs =
      activeRoom.slowModeSec > 0 ? activeRoom.slowModeSec * 1000 : GLOBAL_CHAT_RATE_LIMIT_MS;

    // بررسی محدودیت نرخ ارسال (پیش‌فرض ۱ پیام هر ۳ ثانیه یا Slow Mode اتاق)
    if (!isAdmin && state.lastSentAt > 0 && nowMs - state.lastSentAt < effectiveCooldownMs) {
      const autoMuted = await this.registerSpamStrike(userId, nowMs);
      if (autoMuted) {
        const muteUntil = new Date(nowMs + GLOBAL_CHAT_AUTO_MUTE_MS);
        throw new ChatError(
          'CHAT_AUTO_MUTED',
          'به دلیل ارسال پیام‌های پی‌درپی، حساب شما به مدت ۵ دقیقه سکوت شد.',
          {
            mutedUntil: muteUntil.toISOString(),
            remainingSec: Math.ceil(GLOBAL_CHAT_AUTO_MUTE_MS / 1000),
          },
        );
      }
      const waitSec = Math.ceil((effectiveCooldownMs - (nowMs - state.lastSentAt)) / 1000);
      throw new ChatError(
        'CHAT_RATE_LIMITED',
        `لطفاً ${toPersianDigits(waitSec)} ثانیه قبل از ارسال پیام بعدی صبر کنید.`,
      );
    }

    const stickerId = payload.stickerId?.trim() || undefined;
    const rawTrimmed = (payload.content ?? '').trim();

    if (stickerId) {
      if (!STICKER_BY_ID.has(stickerId)) {
        throw new ChatError('INVALID_STICKER', 'استیکر انتخاب‌شده معتبر نیست.');
      }
      if (!unlockedStickers.has(stickerId)) {
        throw new ChatError('STICKER_LOCKED', 'این استیکر هنوز برای شما آزاد نشده است.');
      }

      const stickerDef = STICKER_BY_ID.get(stickerId);
      const message: GlobalChatMessageDTO = {
        id: `gc_${randomUUID().slice(0, 12)}`,
        roomId: activeRoom.roomId,
        type: 'STICKER',
        sender,
        content: stickerDef?.labelFa ?? '',
        stickerId,
        ...(shadowMuted ? { shadowMuted: true } : {}),
        createdAt: new Date(nowMs).toISOString(),
      };

      state.lastSentAt = nowMs;
      state.lastNormalizedText = `sticker:${stickerId}`;
      this.pushMessageToRoom(activeRoom, message);
      return message;
    }

    const sanitizedContent = sanitizeDisplayText(rawTrimmed, GLOBAL_CHAT_MESSAGE_MAX_LEN);
    if (sanitizedContent.length < 1) {
      throw new ChatError('CHAT_EMPTY', 'متن پیام نمی‌تواند خالی باشد.');
    }

    if (rawTrimmed.length > GLOBAL_CHAT_MESSAGE_MAX_LEN) {
      throw new ChatError(
        'CHAT_TOO_LONG',
        `حداکثر طول پیام ${toPersianDigits(GLOBAL_CHAT_MESSAGE_MAX_LEN)} کاراکتر است.`,
      );
    }

    const modNorm = normalizeForModeration(rawTrimmed);
    if (LINK_PATTERN.test(modNorm.spaced) || LINK_PATTERN.test(modNorm.compact)) {
      const autoMuted = await this.registerSpamStrike(userId, nowMs);
      if (autoMuted) {
        const muteUntil = new Date(nowMs + GLOBAL_CHAT_AUTO_MUTE_MS);
        throw new ChatError(
          'CHAT_AUTO_MUTED',
          'به دلیل تکرار تخلف در چت، حساب شما به مدت ۵ دقیقه سکوت شد.',
          {
            mutedUntil: muteUntil.toISOString(),
            remainingSec: Math.ceil(GLOBAL_CHAT_AUTO_MUTE_MS / 1000),
          },
        );
      }
      throw new ChatError('CHAT_LINK_FORBIDDEN', 'ارسال لینک در چت جهانی مجاز نیست.');
    }

    const profanityCheck = defaultProfanityFilter.check(rawTrimmed);
    if (profanityCheck.isProfane) {
      this.recordAutoModLog({
        userId,
        username: sender.username,
        channel: 'GLOBAL',
        roomId: activeRoom.roomId,
        rawContent: rawTrimmed,
        reason: profanityCheck.reason ?? 'profanity',
      });
      const autoMuted = await this.registerSpamStrike(userId, nowMs);
      if (autoMuted) {
        const muteUntil = new Date(nowMs + GLOBAL_CHAT_AUTO_MUTE_MS);
        throw new ChatError(
          'CHAT_AUTO_MUTED',
          'به دلیل تکرار استفاده از کلمات نامناسب، حساب شما به مدت ۵ دقیقه سکوت شد.',
          {
            mutedUntil: muteUntil.toISOString(),
            remainingSec: Math.ceil(GLOBAL_CHAT_AUTO_MUTE_MS / 1000),
          },
        );
      }
      throw new ChatError('CHAT_PROFANITY', 'پیام شما شامل کلمات نامناسب است.');
    }

    const normalized = normalizeForDupCheck(sanitizedContent);
    if (state.lastNormalizedText && state.lastNormalizedText === normalized) {
      const autoMuted = await this.registerSpamStrike(userId, nowMs);
      if (autoMuted) {
        const muteUntil = new Date(nowMs + GLOBAL_CHAT_AUTO_MUTE_MS);
        throw new ChatError(
          'CHAT_AUTO_MUTED',
          'به دلیل ارسال پیام‌های تکراری، حساب شما به مدت ۵ دقیقه سکوت شد.',
          {
            mutedUntil: muteUntil.toISOString(),
            remainingSec: Math.ceil(GLOBAL_CHAT_AUTO_MUTE_MS / 1000),
          },
        );
      }
      throw new ChatError('CHAT_DUPLICATE', 'ارسال ۲ پیام تکراری پشت‌سرهم مجاز نیست.');
    }

    const message: GlobalChatMessageDTO = {
      id: `gc_${randomUUID().slice(0, 12)}`,
      roomId: activeRoom.roomId,
      type: 'TEXT',
      sender,
      content: sanitizedContent,
      ...(shadowMuted ? { shadowMuted: true } : {}),
      createdAt: new Date(nowMs).toISOString(),
    };

    state.lastSentAt = nowMs;
    state.lastNormalizedText = normalized;
    this.pushMessageToRoom(activeRoom, message);
    return message;
  }

  public async sendRecruitClan(userId: string): Promise<{
    message: GlobalChatMessageDTO;
    lastRecruitAt: string;
  }> {
    const nowMs = this.nowFn();
    const now = new Date(nowMs);
    const roomId = this.userRoom.get(userId);
    if (!roomId || !this.rooms.has(roomId)) {
      this.joinRoom(userId);
    }
    const activeRoom = this.rooms.get(this.userRoom.get(userId)!)!;

    const { sender, clanId, clanRole, shadowMuted, isAdmin } = await this.loadSenderDTO(userId, nowMs);
    if (activeRoom.frozen && !isAdmin) {
      throw new ChatError('ROOM_FROZEN', 'این اتاق موقتاً توسط مدیریت قفل شده است.');
    }
    if (!clanId) {
      throw new ChatError('NOT_IN_CLAN', 'شما عضو هیچ کلنی نیستید.');
    }
    if (clanRole !== 'LEADER' && clanRole !== 'CO_LEADER') {
      throw new ChatError(
        'CLAN_RECRUIT_FORBIDDEN',
        'فقط رهبر یا معاون کلن می‌تواند کارت جذب عضو ارسال کند.',
      );
    }

    const cutoff = new Date(nowMs - GLOBAL_CHAT_RECRUIT_COOLDOWN_MS);
    const claim = await this.prisma.clan.updateMany({
      where: {
        id: clanId,
        OR: [{ lastRecruitAt: null }, { lastRecruitAt: { lte: cutoff } }],
      },
      data: { lastRecruitAt: now },
    });

    if (claim.count !== 1) {
      const existing = await this.prisma.clan.findUnique({
        where: { id: clanId },
        select: { lastRecruitAt: true },
      });
      const remainingSec = existing?.lastRecruitAt
        ? Math.max(
            1,
            Math.ceil(
              (existing.lastRecruitAt.getTime() + GLOBAL_CHAT_RECRUIT_COOLDOWN_MS - nowMs) / 1000,
            ),
          )
        : Math.ceil(GLOBAL_CHAT_RECRUIT_COOLDOWN_MS / 1000);
      throw new ChatError(
        'CLAN_RECRUIT_COOLDOWN',
        `کارت جذب عضو هر ۱۵ دقیقه یک‌بار قابل ارسال است (${formatRemainingFa(remainingSec)} باقی‌مانده).`,
        { remainingSec },
      );
    }

    const clan = await this.prisma.clan.findUniqueOrThrow({
      where: { id: clanId },
      include: {
        _count: { select: { members: true } },
      },
    });

    const recruitClan: GlobalChatRecruitClanDTO = {
      clanId: clan.id,
      name: clan.name,
      tag: clan.tag,
      badgeId: clan.badgeId,
      memberCount: clan._count.members,
      maxMembers: clan.maxMembers,
      minTrophies: clan.minTrophies,
      isOpen: clan.isOpen,
    };

    const message: GlobalChatMessageDTO = {
      id: `gc_${randomUUID().slice(0, 12)}`,
      roomId: activeRoom.roomId,
      type: 'CLAN_RECRUIT',
      sender,
      content: `دعوت به پیوستن به کلن ${clan.name}`,
      recruitClan,
      ...(shadowMuted ? { shadowMuted: true } : {}),
      createdAt: now.toISOString(),
    };

    this.pushMessageToRoom(activeRoom, message);
    return {
      message,
      lastRecruitAt: now.toISOString(),
    };
  }

  public reportMessage(reporterUserId: string, payload: GlobalChatReportPayload): { reported: boolean } {
    const messageId = (payload.messageId ?? '').trim();
    if (!messageId) {
      return { reported: false };
    }

    // جلوگیری از گزارش تکراری یک پیام توسط یک کاربر
    const alreadyReported = this.reports.some(
      (r) => r.reporterUserId === reporterUserId && r.messageId === messageId,
    );
    if (alreadyReported) {
      return { reported: false };
    }

    // محدودیت حداکثر ۱۰ گزارش فعال از هر reporterUserId (قدیمی‌ترین گزارش خودش جایگزین شود نه دیگران)
    const ownIndices: number[] = [];
    for (let i = 0; i < this.reports.length; i += 1) {
      if (this.reports[i]!.reporterUserId === reporterUserId) {
        ownIndices.push(i);
      }
    }
    if (ownIndices.length >= MAX_ACTIVE_REPORTS_PER_USER) {
      this.reports.splice(ownIndices[0]!, 1);
    }

    const record: ChatReportRecord = {
      id: `rep_${randomUUID().slice(0, 10)}`,
      reporterUserId,
      reportedUserId: payload.reportedUserId,
      messageId,
      reason: sanitizeDisplayText(payload.reason ?? 'گزارش از چت جهانی', 200) || 'گزارش از چت جهانی',
      createdAt: new Date(this.nowFn()).toISOString(),
    };
    this.reports.push(record);
    if (this.reports.length > MAX_REPORTS_BUFFER) {
      this.reports.splice(0, this.reports.length - MAX_REPORTS_BUFFER);
    }
    return { reported: true };
  }

  public getReports(): readonly ChatReportRecord[] {
    return this.reports;
  }
}
