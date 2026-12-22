import {
  DEFAULT_EQUIPPED_FRAME_ID,
  DEFAULT_EQUIPPED_STICKER_IDS,
  DM_HISTORY_LIMIT,
  DM_MESSAGE_MAX_LEN,
  DM_STORAGE_LIMIT,
  STICKER_BY_ID,
  getLeagueForTrophies,
  type AdminDmConversationSummaryDTO,
  type AdminDmMessageDTO,
  type ChatReportContextMessageDTO,
  type DirectMessageDTO,
  type DirectMessageType,
  type DmConversationDTO,
  type DmReadReceiptPayload,
  type DmSendPayload,
  type UserPresenceStatus,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';
import { sanitizeDisplayText } from '../utils/textSanitizer.js';
import type { FriendService } from './FriendService.js';

export class DmError extends Error {
  public readonly code: string;
  public readonly messageFa: string;

  constructor(code: string, messageFa: string) {
    super(messageFa);
    this.name = 'DmError';
    this.code = code;
    this.messageFa = messageFa;
  }
}

export function buildDmPairKey(userAId: string, userBId: string): string {
  return userAId < userBId ? `${userAId}:${userBId}` : `${userBId}:${userAId}`;
}

function toDirectMessageDTO(row: {
  id: string;
  pairKey: string;
  senderId: string;
  receiverId: string;
  type: string;
  content: string;
  stickerId: string | null;
  readAt: Date | null;
  createdAt: Date;
}): DirectMessageDTO {
  return {
    id: row.id,
    pairKey: row.pairKey,
    senderId: row.senderId,
    receiverId: row.receiverId,
    type: (row.type === 'STICKER' ? 'STICKER' : 'TEXT') as DirectMessageType,
    content: row.content,
    stickerId: row.stickerId ?? null,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export class DirectMessageService {
  private readonly prisma: PrismaClient;
  private readonly friendService: FriendService;
  private readonly nowFn: () => number;

  constructor(
    prisma: PrismaClient,
    friendService: FriendService,
    options?: { now?: () => number },
  ) {
    this.prisma = prisma;
    this.friendService = friendService;
    this.nowFn = options?.now ?? (() => Date.now());
  }

  private async pruneConversation(pairKey: string): Promise<void> {
    const extras = await this.prisma.directMessage.findMany({
      where: { pairKey },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: DM_STORAGE_LIMIT,
      select: { id: true },
    });
    if (extras.length === 0) return;
    await this.prisma.directMessage.deleteMany({
      where: { id: { in: extras.map((e) => e.id) } },
    });
  }

  public async getConversations(
    userId: string,
    presenceMap?: ReadonlyMap<string, UserPresenceStatus>,
    onlineUserIds: ReadonlySet<string> = new Set(),
  ): Promise<DmConversationDTO[]> {
    const friendIds = await this.friendService.getAcceptedFriendIds(userId);
    if (friendIds.length === 0) return [];

    const pairKeys = friendIds.map((fid) => buildDmPairKey(userId, fid));

    const [friends, unreadGroups, recentMessages] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: friendIds } },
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
          clanMembership: {
            select: {
              clan: { select: { tag: true } },
            },
          },
        },
      }),
      this.prisma.directMessage.groupBy({
        by: ['pairKey'],
        where: {
          pairKey: { in: pairKeys },
          receiverId: userId,
          readAt: null,
        },
        _count: { id: true },
      }),
      this.prisma.directMessage.findMany({
        where: { pairKey: { in: pairKeys } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        distinct: ['pairKey'],
      }),
    ]);

    const unreadByPair = new Map<string, number>();
    for (const grp of unreadGroups) {
      unreadByPair.set(grp.pairKey, grp._count.id);
    }

    const lastMsgByPair = new Map<string, DirectMessageDTO>();
    for (const msg of recentMessages) {
      lastMsgByPair.set(msg.pairKey, toDirectMessageDTO(msg));
    }

    const conversations: DmConversationDTO[] = friends.map((f) => {
      const pairKey = buildDmPairKey(userId, f.id);
      const presenceStatus: UserPresenceStatus =
        presenceMap?.get(f.id) ?? (onlineUserIds.has(f.id) ? 'online' : 'offline');

      return {
        pairKey,
        friend: {
          userId: f.id,
          username: f.username,
          playerTag: f.playerTag,
          trophies: f.trophies,
          league: getLeagueForTrophies(f.trophies),
          avatarFrameId: f.equippedFrameId ?? DEFAULT_EQUIPPED_FRAME_ID,
          avatarHeroId: f.avatarHeroId ?? null,
          collectorAvatarId: f.collectorAvatarId ?? null,
          fallbackHeroId: f.deck?.[0]?.characterId ?? null,
          clanTag: f.clanMembership?.clan?.tag ?? null,
          presenceStatus,
        },
        lastMessage: lastMsgByPair.get(pairKey) ?? null,
        unreadCount: unreadByPair.get(pairKey) ?? 0,
      };
    });

    conversations.sort((a, b) => {
      const ta = a.lastMessage ? Date.parse(a.lastMessage.createdAt) : 0;
      const tb = b.lastMessage ? Date.parse(b.lastMessage.createdAt) : 0;
      if (tb !== ta) return tb - ta;
      const oa = a.friend.presenceStatus !== 'offline' ? 1 : 0;
      const ob = b.friend.presenceStatus !== 'offline' ? 1 : 0;
      if (ob !== oa) return ob - oa;
      return a.friend.username.localeCompare(b.friend.username, 'fa');
    });

    return conversations;
  }

  public async getMessages(
    userId: string,
    friendUserId: string,
    limit = DM_HISTORY_LIMIT,
  ): Promise<DirectMessageDTO[]> {
    const friends = await this.friendService.areFriends(userId, friendUserId);
    if (!friends) {
      throw new DmError('FRIEND_NOT_FRIENDS', 'برای پیام خصوصی ابتدا باید با این بازیکن دوست باشید.');
    }

    const pairKey = buildDmPairKey(userId, friendUserId);
    const safeLimit = Math.max(1, Math.min(DM_STORAGE_LIMIT, Math.floor(limit)));
    const rows = await this.prisma.directMessage.findMany({
      where: { pairKey },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: safeLimit,
    });
    return rows.reverse().map(toDirectMessageDTO);
  }

  public async listConversationsForAdmin(options: {
    query?: string;
    userId?: string;
    limit?: number;
  } = {}): Promise<AdminDmConversationSummaryDTO[]> {
    const safeLimit = Math.max(1, Math.min(50, Math.floor(options.limit ?? 50)));
    const targetUserId = options.userId?.trim() || undefined;
    const query = options.query?.trim() || undefined;

    let matchingUserIds: string[] | undefined;
    if (query) {
      const matchedUsers = await this.prisma.user.findMany({
        where: {
          OR: [
            { username: { contains: query, mode: 'insensitive' } },
            { id: query },
          ],
        },
        select: { id: true },
        take: 50,
      });
      matchingUserIds = matchedUsers.map((u) => u.id);
      if (matchingUserIds.length === 0) return [];
    }

    const filters: Array<Record<string, unknown>> = [];
    if (targetUserId) {
      filters.push({
        OR: [{ senderId: targetUserId }, { receiverId: targetUserId }],
      });
    }
    if (matchingUserIds) {
      filters.push({
        OR: [
          { senderId: { in: matchingUserIds } },
          { receiverId: { in: matchingUserIds } },
        ],
      });
    }
    const whereClause =
      filters.length === 0 ? undefined : filters.length === 1 ? filters[0] : { AND: filters };

    const latestMessages = await this.prisma.directMessage.findMany({
      where: whereClause,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      distinct: ['pairKey'],
      take: safeLimit,
    });

    if (latestMessages.length === 0) return [];

    const pairKeys = latestMessages.map((m) => m.pairKey);
    const userIdSet = new Set<string>();
    for (const m of latestMessages) {
      userIdSet.add(m.senderId);
      userIdSet.add(m.receiverId);
    }

    const [users, countGroups] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: [...userIdSet] } },
        select: {
          id: true,
          username: true,
          trophies: true,
          isBanned: true,
          chatMutedUntil: true,
        },
      }),
      this.prisma.directMessage.groupBy({
        by: ['pairKey'],
        where: { pairKey: { in: pairKeys } },
        _count: { id: true },
      }),
    ]);

    const userMap = new Map(
      users.map((u) => [
        u.id,
        {
          id: u.id,
          username: u.username,
          trophies: u.trophies,
          isBanned: u.isBanned,
          chatMutedUntil: u.chatMutedUntil ? u.chatMutedUntil.toISOString() : null,
        },
      ]),
    );
    const countMap = new Map(countGroups.map((g) => [g.pairKey, g._count.id]));

    const result: AdminDmConversationSummaryDTO[] = [];
    for (const msg of latestMessages) {
      const [idA, idB] = msg.pairKey.split(':');
      const fallbackA = {
        id: idA ?? msg.senderId,
        username: 'بازیکن حذف‌شده',
        trophies: 0,
        isBanned: false,
        chatMutedUntil: null,
      };
      const fallbackB = {
        id: idB ?? msg.receiverId,
        username: 'بازیکن حذف‌شده',
        trophies: 0,
        isBanned: false,
        chatMutedUntil: null,
      };
      result.push({
        pairKey: msg.pairKey,
        userA: userMap.get(idA ?? msg.senderId) ?? fallbackA,
        userB: userMap.get(idB ?? msg.receiverId) ?? fallbackB,
        lastMessage: {
          id: msg.id,
          senderId: msg.senderId,
          content: msg.content,
          type: msg.type,
          stickerId: msg.stickerId ?? null,
          createdAt: msg.createdAt.toISOString(),
        },
        totalMessages: countMap.get(msg.pairKey) ?? 1,
      });
    }

    return result;
  }

  public async getMessagesForAdmin(
    pairKey: string,
    limit = DM_STORAGE_LIMIT,
  ): Promise<AdminDmMessageDTO[]> {
    const safeLimit = Math.max(1, Math.min(DM_STORAGE_LIMIT, Math.floor(limit)));
    const rows = await this.prisma.directMessage.findMany({
      where: { pairKey },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: safeLimit,
      include: {
        sender: { select: { username: true } },
      },
    });
    return rows.reverse().map((row) => ({
      id: row.id,
      pairKey: row.pairKey,
      senderId: row.senderId,
      senderUsername: row.sender?.username ?? 'بازیکن',
      receiverId: row.receiverId,
      type: (row.type === 'STICKER' ? 'STICKER' : 'TEXT') as DirectMessageType,
      content: row.content,
      stickerId: row.stickerId ?? null,
      readAt: row.readAt ? row.readAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  public async deleteMessageByAdmin(messageId: string): Promise<{
    messageId: string;
    pairKey: string;
    senderId: string;
    receiverId: string;
  }> {
    const existing = await this.prisma.directMessage.findUnique({
      where: { id: messageId },
      select: { id: true, pairKey: true, senderId: true, receiverId: true },
    });
    if (!existing) {
      throw new DmError('DM_MESSAGE_NOT_FOUND', 'پیام مورد نظر یافت نشد.');
    }
    await this.prisma.directMessage.delete({ where: { id: messageId } });
    return {
      messageId: existing.id,
      pairKey: existing.pairKey,
      senderId: existing.senderId,
      receiverId: existing.receiverId,
    };
  }

  public async sendMessage(
    senderId: string,
    receiverId: string,
    payload: Omit<DmSendPayload, 'receiverId'>,
  ): Promise<DirectMessageDTO> {
    if (!receiverId || senderId === receiverId) {
      throw new DmError('FRIEND_NOT_FRIENDS', 'گیرنده پیام نامعتبر است.');
    }

    const friends = await this.friendService.areFriends(senderId, receiverId);
    if (!friends) {
      throw new DmError('FRIEND_NOT_FRIENDS', 'برای ارسال پیام خصوصی ابتدا باید با این بازیکن دوست باشید.');
    }

    const nowMs = this.nowFn();
    const sender = await this.prisma.user.findUnique({
      where: { id: senderId },
      select: {
        id: true,
        chatMutedUntil: true,
        cosmetics: {
          where: { category: 'sticker' },
          select: { cosmeticId: true },
        },
      },
    });
    if (!sender) {
      throw new DmError('UNAUTHORIZED', 'کاربر یافت نشد.');
    }

    if (sender.chatMutedUntil && sender.chatMutedUntil.getTime() > nowMs) {
      throw new DmError('CHAT_MUTED', 'حساب شما در چت سکوت شده است.');
    }

    const pairKey = buildDmPairKey(senderId, receiverId);
    const stickerId = payload.stickerId?.trim() || undefined;

    if (stickerId) {
      const stickerDef = STICKER_BY_ID.get(stickerId);
      if (!stickerDef) {
        throw new DmError('INVALID_STICKER', 'استیکر انتخاب‌شده معتبر نیست.');
      }

      const unlocked = new Set<string>(DEFAULT_EQUIPPED_STICKER_IDS);
      for (const c of sender.cosmetics) {
        unlocked.add(c.cosmeticId);
      }
      if (!unlocked.has(stickerId)) {
        throw new DmError('STICKER_LOCKED', 'این استیکر هنوز برای شما آزاد نشده است.');
      }

      const created = await this.prisma.directMessage.create({
        data: {
          pairKey,
          senderId,
          receiverId,
          type: 'STICKER',
          content: stickerDef.labelFa,
          stickerId,
          createdAt: new Date(nowMs),
        },
      });

      void this.pruneConversation(pairKey).catch((err) => {
        console.error('[DirectMessageService] pruneConversation failed:', err);
      });

      return toDirectMessageDTO(created);
    }

    // چت خصوصی دوستان عمداً از ProfanityFilter معاف است؛ فقط sanitizeDisplayText اعمال می‌شود.
    const rawTrimmed = (payload.content ?? '').trim();
    if (rawTrimmed.length > DM_MESSAGE_MAX_LEN) {
      throw new DmError('DM_TOO_LONG', `حداکثر طول پیام ${DM_MESSAGE_MAX_LEN} کاراکتر است.`);
    }
    const content = sanitizeDisplayText(rawTrimmed, DM_MESSAGE_MAX_LEN);
    if (content.length < 1) {
      throw new DmError('DM_EMPTY', 'متن پیام نمی‌تواند خالی باشد.');
    }

    const created = await this.prisma.directMessage.create({
      data: {
        pairKey,
        senderId,
        receiverId,
        type: 'TEXT',
        content,
        stickerId: null,
        createdAt: new Date(nowMs),
      },
    });

    void this.pruneConversation(pairKey).catch((err) => {
      console.error('[DirectMessageService] pruneConversation failed:', err);
    });

    return toDirectMessageDTO(created);
  }

  public async markAsRead(userId: string, friendUserId: string): Promise<DmReadReceiptPayload> {
    const pairKey = buildDmPairKey(userId, friendUserId);
    const now = new Date(this.nowFn());

    const result = await this.prisma.directMessage.updateMany({
      where: {
        pairKey,
        senderId: friendUserId,
        receiverId: userId,
        readAt: null,
      },
      data: {
        readAt: now,
      },
    });

    return {
      friendUserId: userId,
      pairKey,
      readAt: now.toISOString(),
      updatedCount: result.count,
    };
  }

  public async getUnreadTotal(userId: string): Promise<number> {
    const friendIds = await this.friendService.getAcceptedFriendIds(userId);
    if (friendIds.length === 0) return 0;
    const pairKeys = friendIds.map((fid) => buildDmPairKey(userId, fid));
    return this.prisma.directMessage.count({
      where: {
        pairKey: { in: pairKeys },
        receiverId: userId,
        readAt: null,
      },
    });
  }

  public async getContextMessagesAround(
    pairKey: string,
    messageId: string,
    radius = 5,
  ): Promise<{ reportedContent: string; contextMessages: ChatReportContextMessageDTO[] }> {
    const rows = await this.prisma.directMessage.findMany({
      where: { pairKey },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: {
        sender: { select: { username: true } },
      },
    });

    const idx = rows.findIndex((r) => r.id === messageId);
    if (idx === -1) {
      return { reportedContent: '', contextMessages: [] };
    }

    const start = Math.max(0, idx - radius);
    const end = Math.min(rows.length, idx + radius + 1);
    const slice = rows.slice(start, end);

    return {
      reportedContent: rows[idx]!.content,
      contextMessages: slice.map((r) => ({
        id: r.id,
        senderId: r.senderId,
        senderName: r.sender?.username ?? 'بازیکن',
        content: r.content,
        createdAt: r.createdAt.toISOString(),
        isReported: r.id === messageId,
      })),
    };
  }
}
