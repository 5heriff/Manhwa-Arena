import {
  DEFAULT_EQUIPPED_FRAME_ID,
  FRIEND_SEARCH_MAX_RESULTS,
  getLeagueForTrophies,
  type FriendDTO,
  type FriendRelation,
  type FriendRequestDTO,
  type FriendSearchResultDTO,
  type FriendsListResponseDTO,
  type FriendshipStatus,
  type UserPresenceStatus,
} from '@manhwa-arena/shared';
import type { PrismaClient } from '@prisma/client';

interface UserSummaryRow {
  id: string;
  username: string;
  playerTag?: string;
  trophies: number;
  equippedFrameId: string;
  collectorAvatarId?: string | null;
  avatarHeroId?: string | null;
  deck?: Array<{ characterId: string }>;
  clanMembership: {
    clan: {
      tag: string;
    };
  } | null;
}

const USER_SUMMARY_SELECT = {
  id: true,
  username: true,
  playerTag: true,
  trophies: true,
  equippedFrameId: true,
  collectorAvatarId: true,
  avatarHeroId: true,
  deck: {
    orderBy: { slotIndex: 'asc' },
    take: 1,
    select: { characterId: true },
  },
  clanMembership: {
    select: {
      clan: {
        select: {
          tag: true,
        },
      },
    },
  },
} as const;

export function toFriendDTO(
  user: UserSummaryRow,
  onlineUserIds: ReadonlySet<string>,
  presenceMap?: ReadonlyMap<string, UserPresenceStatus>,
): FriendDTO {
  const presenceStatus: UserPresenceStatus =
    presenceMap?.get(user.id) ?? (onlineUserIds.has(user.id) ? 'online' : 'offline');
  return {
    userId: user.id,
    username: user.username,
    ...(user.playerTag ? { playerTag: user.playerTag } : {}),
    trophies: user.trophies,
    league: getLeagueForTrophies(user.trophies),
    avatarFrameId: user.equippedFrameId ?? DEFAULT_EQUIPPED_FRAME_ID,
    collectorAvatarId: user.collectorAvatarId ?? null,
    avatarHeroId: user.avatarHeroId ?? null,
    fallbackHeroId: user.deck?.[0]?.characterId ?? null,
    clanTag: user.clanMembership?.clan?.tag ?? null,
    isOnline: presenceStatus !== 'offline',
    presenceStatus,
  };
}

export interface SendFriendRequestResult {
  friendshipId: string;
  status: FriendshipStatus;
  autoAccepted: boolean;
  targetUserId: string;
}

export class FriendService {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  public async getFriendDTO(
    userId: string,
    onlineUserIds: ReadonlySet<string> = new Set(),
    presenceMap?: ReadonlyMap<string, UserPresenceStatus>,
  ): Promise<FriendDTO | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_SUMMARY_SELECT,
    });
    if (!user) return null;
    return toFriendDTO(user, onlineUserIds, presenceMap);
  }

  public async getAcceptedFriendIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      select: {
        requesterId: true,
        addresseeId: true,
      },
    });
    return rows.map((row) => (row.requesterId === userId ? row.addresseeId : row.requesterId));
  }

  public async areFriends(userAId: string, userBId: string): Promise<boolean> {
    if (!userAId || !userBId || userAId === userBId) return false;
    const row = await this.prisma.friendship.findFirst({
      where: {
        status: 'ACCEPTED',
        OR: [
          { requesterId: userAId, addresseeId: userBId },
          { requesterId: userBId, addresseeId: userAId },
        ],
      },
      select: { id: true },
    });
    return Boolean(row);
  }

  public async searchUsers(
    currentUserId: string,
    rawQuery: string,
    onlineUserIds: ReadonlySet<string> = new Set(),
    presenceMap?: ReadonlyMap<string, UserPresenceStatus>,
  ): Promise<FriendSearchResultDTO[]> {
    const query = rawQuery.trim();
    if (!query) return [];

    // پشتیبانی از فرمت‌های `نام#TAG` و `#TAG` و نام کاربری عادی
    let tagCandidate: string | null = null;
    let usernameFilter: string | null = null;

    const hashIdx = query.indexOf('#');
    if (hashIdx !== -1) {
      const namePart = query.slice(0, hashIdx).trim();
      const tagPart = query.slice(hashIdx + 1).replace(/[^0-9a-zA-Z]/g, '').toUpperCase();
      if (tagPart) tagCandidate = tagPart;
      if (namePart) usernameFilter = namePart;
    } else {
      const upper = query.toUpperCase();
      if (/^[0-9A-Z]{2,8}$/.test(upper)) {
        tagCandidate = upper;
      }
    }

    const whereClause =
      hashIdx !== -1 && tagCandidate
        ? {
            id: { not: currentUserId },
            playerTag: { equals: tagCandidate },
            ...(usernameFilter
              ? { username: { contains: usernameFilter, mode: 'insensitive' as const } }
              : {}),
          }
        : {
            id: { not: currentUserId },
            OR: [
              {
                username: {
                  contains: query,
                  mode: 'insensitive' as const,
                },
              },
              ...(tagCandidate
                ? [
                    {
                      playerTag: {
                        equals: tagCandidate,
                      },
                    },
                  ]
                : []),
            ],
          };

    const users = await this.prisma.user.findMany({
      where: whereClause,
      select: USER_SUMMARY_SELECT,
      take: FRIEND_SEARCH_MAX_RESULTS,
      orderBy: { trophies: 'desc' },
    });

    if (users.length === 0) return [];

    const targetIds = users.map((u) => u.id);
    const relations = await this.prisma.friendship.findMany({
      where: {
        OR: [
          { requesterId: currentUserId, addresseeId: { in: targetIds } },
          { addresseeId: currentUserId, requesterId: { in: targetIds } },
        ],
      },
      select: {
        id: true,
        requesterId: true,
        addresseeId: true,
        status: true,
      },
    });

    const relationMap = new Map<string, { relation: FriendRelation; friendshipId: string }>();
    for (const rel of relations) {
      const otherId = rel.requesterId === currentUserId ? rel.addresseeId : rel.requesterId;
      if (rel.status === 'ACCEPTED') {
        relationMap.set(otherId, { relation: 'friend', friendshipId: rel.id });
      } else if (rel.requesterId === currentUserId) {
        relationMap.set(otherId, { relation: 'outgoing_pending', friendshipId: rel.id });
      } else {
        relationMap.set(otherId, { relation: 'incoming_pending', friendshipId: rel.id });
      }
    }

    return users.map((u) => {
      const relInfo = relationMap.get(u.id);
      return {
        ...toFriendDTO(u, onlineUserIds, presenceMap),
        relation: relInfo?.relation ?? 'none',
        friendshipId: relInfo?.friendshipId,
      };
    });
  }

  public async sendRequest(
    requesterId: string,
    targetUserId: string,
  ): Promise<SendFriendRequestResult> {
    if (!targetUserId || typeof targetUserId !== 'string') {
      throw new Error('USER_NOT_FOUND');
    }
    if (requesterId === targetUserId) {
      throw new Error('FRIEND_CANNOT_ADD_SELF');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    });
    if (!target) {
      throw new Error('USER_NOT_FOUND');
    }

    const existing = await this.prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId, addresseeId: targetUserId },
          { requesterId: targetUserId, addresseeId: requesterId },
        ],
      },
    });

    if (existing) {
      if (existing.status === 'ACCEPTED') {
        throw new Error('ALREADY_FRIENDS');
      }
      if (existing.requesterId === requesterId) {
        throw new Error('FRIEND_REQUEST_ALREADY_SENT');
      }
      // طرف مقابل قبلاً درخواست داده است -> پذیرش خودکار
      const accepted = await this.prisma.friendship.update({
        where: { id: existing.id },
        data: { status: 'ACCEPTED' },
      });
      return {
        friendshipId: accepted.id,
        status: 'ACCEPTED',
        autoAccepted: true,
        targetUserId,
      };
    }

    const created = await this.prisma.friendship.create({
      data: {
        requesterId,
        addresseeId: targetUserId,
        status: 'PENDING',
      },
    });

    return {
      friendshipId: created.id,
      status: 'PENDING',
      autoAccepted: false,
      targetUserId,
    };
  }

  public async acceptRequest(
    userId: string,
    requestId: string,
  ): Promise<{ friendshipId: string; requesterId: string; addresseeId: string }> {
    const existing = await this.prisma.friendship.findUnique({
      where: { id: requestId },
    });
    if (!existing) {
      throw new Error('FRIEND_REQUEST_NOT_FOUND');
    }
    if (existing.addresseeId !== userId) {
      throw new Error('FRIEND_PERMISSION_DENIED');
    }
    if (existing.status !== 'PENDING') {
      throw new Error('FRIEND_REQUEST_NOT_PENDING');
    }

    const updated = await this.prisma.friendship.update({
      where: { id: requestId },
      data: { status: 'ACCEPTED' },
    });
    return {
      friendshipId: updated.id,
      requesterId: existing.requesterId,
      addresseeId: existing.addresseeId,
    };
  }

  public async declineRequest(
    userId: string,
    requestId: string,
  ): Promise<{ requesterId: string; addresseeId: string }> {
    const existing = await this.prisma.friendship.findUnique({
      where: { id: requestId },
    });
    if (!existing) {
      throw new Error('FRIEND_REQUEST_NOT_FOUND');
    }
    if (existing.addresseeId !== userId) {
      throw new Error('FRIEND_PERMISSION_DENIED');
    }
    if (existing.status !== 'PENDING') {
      throw new Error('FRIEND_REQUEST_NOT_PENDING');
    }

    await this.prisma.friendship.delete({ where: { id: requestId } });
    return {
      requesterId: existing.requesterId,
      addresseeId: existing.addresseeId,
    };
  }

  public async cancelRequest(
    userId: string,
    requestId: string,
  ): Promise<{ requesterId: string; addresseeId: string }> {
    const existing = await this.prisma.friendship.findUnique({
      where: { id: requestId },
    });
    if (!existing) {
      throw new Error('FRIEND_REQUEST_NOT_FOUND');
    }
    if (existing.requesterId !== userId) {
      throw new Error('FRIEND_PERMISSION_DENIED');
    }
    if (existing.status !== 'PENDING') {
      throw new Error('FRIEND_REQUEST_NOT_PENDING');
    }

    await this.prisma.friendship.delete({ where: { id: requestId } });
    return {
      requesterId: existing.requesterId,
      addresseeId: existing.addresseeId,
    };
  }

  public async removeFriend(userId: string, friendUserId: string): Promise<void> {
    const existing = await this.prisma.friendship.findFirst({
      where: {
        status: 'ACCEPTED',
        OR: [
          { requesterId: userId, addresseeId: friendUserId },
          { requesterId: friendUserId, addresseeId: userId },
        ],
      },
      select: { id: true },
    });
    if (!existing) {
      throw new Error('FRIENDSHIP_NOT_FOUND');
    }

    await this.prisma.friendship.delete({ where: { id: existing.id } });
  }

  public async getFriendsList(
    userId: string,
    onlineUserIds: ReadonlySet<string> = new Set(),
    presenceMap?: ReadonlyMap<string, UserPresenceStatus>,
  ): Promise<FriendsListResponseDTO> {
    const rows = await this.prisma.friendship.findMany({
      where: {
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      include: {
        requester: { select: USER_SUMMARY_SELECT },
        addressee: { select: USER_SUMMARY_SELECT },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const friends: FriendDTO[] = [];
    const incoming: FriendRequestDTO[] = [];
    const outgoing: FriendRequestDTO[] = [];

    for (const row of rows) {
      const isRequester = row.requesterId === userId;
      const otherUser = isRequester ? row.addressee : row.requester;
      const dto = toFriendDTO(otherUser, onlineUserIds, presenceMap);

      if (row.status === 'ACCEPTED') {
        friends.push(dto);
      } else if (isRequester) {
        outgoing.push({
          id: row.id,
          ...dto,
          status: 'PENDING',
          direction: 'outgoing',
          createdAt: row.createdAt.toISOString(),
        });
      } else {
        incoming.push({
          id: row.id,
          ...dto,
          status: 'PENDING',
          direction: 'incoming',
          createdAt: row.createdAt.toISOString(),
        });
      }
    }

    // دوستان آنلاین/در حال نبرد بالاتر از آفلاین نمایش داده شوند، سپس بر اساس کاپ
    const rankOrder: Record<UserPresenceStatus, number> = {
      online: 0,
      in_match: 1,
      offline: 2,
    };
    friends.sort((a, b) => {
      if (a.presenceStatus !== b.presenceStatus) {
        return rankOrder[a.presenceStatus] - rankOrder[b.presenceStatus];
      }
      return b.trophies - a.trophies;
    });

    return {
      friends,
      incoming,
      outgoing,
      incomingCount: incoming.length,
    };
  }
}
