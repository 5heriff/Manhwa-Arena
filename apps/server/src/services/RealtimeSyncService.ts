import type {
  ClanSyncReason,
  FriendsSyncReason,
  ServerToClientEvents,
  UserPresenceStatus,
} from '@manhwa-arena/shared';
import type { Server } from 'socket.io';
import type { FriendService } from './FriendService.js';

export type RealtimeEmitter = Pick<Server<any, ServerToClientEvents, any, any>, 'to'>;

export function getUserRoomName(userId: string): string {
  return `user:${userId}`;
}

export interface RealtimeSyncServiceOptions {
  io?: RealtimeEmitter;
  friendService?: Pick<FriendService, 'getAcceptedFriendIds'>;
}

export class RealtimeSyncService {
  private io?: RealtimeEmitter;
  private friendService?: Pick<FriendService, 'getAcceptedFriendIds'>;
  private readonly userSockets = new Map<string, Set<string>>();
  private readonly inMatchUsers = new Set<string>();

  constructor(options: RealtimeSyncServiceOptions = {}) {
    this.io = options.io;
    this.friendService = options.friendService;
  }

  public setIO(io: RealtimeEmitter): void {
    this.io = io;
  }

  public setFriendService(friendService: Pick<FriendService, 'getAcceptedFriendIds'>): void {
    this.friendService = friendService;
  }

  public isOnline(userId: string): boolean {
    const sockets = this.userSockets.get(userId);
    return Boolean(sockets && sockets.size > 0);
  }

  public getOnlineUserIds(): Set<string> {
    return new Set(this.userSockets.keys());
  }

  public getPresenceStatus(userId: string): UserPresenceStatus {
    if (!this.isOnline(userId)) {
      return 'offline';
    }
    return this.inMatchUsers.has(userId) ? 'in_match' : 'online';
  }

  public getPresenceMap(): Map<string, UserPresenceStatus> {
    const map = new Map<string, UserPresenceStatus>();
    for (const userId of this.userSockets.keys()) {
      map.set(userId, this.inMatchUsers.has(userId) ? 'in_match' : 'online');
    }
    return map;
  }

  public async registerSocket(userId: string, socketId: string): Promise<void> {
    let sockets = this.userSockets.get(userId);
    const wasOffline = !sockets || sockets.size === 0;
    if (!sockets) {
      sockets = new Set<string>();
      this.userSockets.set(userId, sockets);
    }
    sockets.add(socketId);

    if (wasOffline) {
      await this.notifyFriendsPresence(userId, this.getPresenceStatus(userId));
    }
  }

  public async unregisterSocket(userId: string, socketId: string): Promise<void> {
    const sockets = this.userSockets.get(userId);
    if (!sockets) return;

    sockets.delete(socketId);
    if (sockets.size === 0) {
      this.userSockets.delete(userId);
      this.inMatchUsers.delete(userId);
      await this.notifyFriendsPresence(userId, 'offline');
    }
  }

  public async setUserInMatch(userId: string, inMatch: boolean): Promise<void> {
    const prevStatus = this.getPresenceStatus(userId);
    if (inMatch) {
      this.inMatchUsers.add(userId);
    } else {
      this.inMatchUsers.delete(userId);
    }
    const nextStatus = this.getPresenceStatus(userId);

    if (prevStatus !== nextStatus && nextStatus !== 'offline') {
      await this.notifyFriendsPresence(userId, nextStatus);
    }
  }

  public emitToUser<E extends keyof ServerToClientEvents>(
    userId: string,
    event: E,
    ...args: Parameters<ServerToClientEvents[E]>
  ): void {
    if (!this.io || !userId) return;
    this.io.to(getUserRoomName(userId)).emit(event, ...args);
  }

  public async notifyFriendsPresence(userId: string, status: UserPresenceStatus): Promise<void> {
    if (!this.friendService || !this.io) return;
    try {
      const friendIds = await this.friendService.getAcceptedFriendIds(userId);
      for (const friendId of friendIds) {
        if (this.isOnline(friendId)) {
          this.emitToUser(friendId, 'friend:presence', { userId, status });
        }
      }
    } catch (err) {
      console.error('[RealtimeSync] notifyFriendsPresence failed:', err);
    }
  }

  public notifyFriendsSync(
    userIds: ReadonlyArray<string>,
    reason: FriendsSyncReason,
    actorUsername?: string,
  ): void {
    const uniqueIds = new Set(userIds.filter(Boolean));
    for (const userId of uniqueIds) {
      this.emitToUser(userId, 'friends:sync', {
        reason,
        ...(actorUsername ? { actorUsername } : {}),
      });
    }
  }

  public notifyProfileSync(userId: string, reason: string): void {
    this.emitToUser(userId, 'profile:sync', { reason });
  }

  public notifyClanSync(userId: string, reason: ClanSyncReason): void {
    this.emitToUser(userId, 'clan:sync', { reason });
  }

  public notifyQuestsSync(userId: string, reason: string): void {
    this.emitToUser(userId, 'quests:sync', { reason });
  }
}
