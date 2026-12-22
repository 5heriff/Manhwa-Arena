import { useEffect, useState } from 'react';
import { FRIENDLY_DUEL_TOURNAMENT_LEVEL, type UserPresenceStatus } from '@manhwa-arena/shared';
import { emitFriendChallengeCancel, emitFriendChallengeSend } from '../../hooks/useSocket';
import { useChatDrawerStore } from '../../store/chatDrawerStore';
import { useDmStore } from '../../store/dmStore';
import { useFriendStore } from '../../store/friendStore';
import { openPlayerProfile } from '../../store/profileInspectStore';
import { getCharacterPortraitUrl } from '../../utils/assets';
import { soundManager } from '../../utils/soundManager';
import { AvatarFrame, GameButton, GameIcon, GamePanel, LeagueBadge, SmoothImage } from '../game-ui';

type FriendsTab = 'friends' | 'requests' | 'add';

interface FriendsModalProps {
  onClose: () => void;
}

const PRESENCE_META: Record<
  UserPresenceStatus,
  { dotClass: string; textClass: string; labelFa: string }
> = {
  online: {
    dotClass: 'bg-emerald-400',
    textClass: 'text-emerald-300',
    labelFa: 'آنلاین',
  },
  in_match: {
    dotClass: 'bg-amber-400',
    textClass: 'text-amber-300',
    labelFa: 'در حال نبرد',
  },
  offline: {
    dotClass: 'bg-neutral-500',
    textClass: 'text-neutral-400',
    labelFa: 'آفلاین',
  },
};

function getPresenceStatus(user: { isOnline: boolean; presenceStatus?: UserPresenceStatus }): UserPresenceStatus {
  if (user.presenceStatus) return user.presenceStatus;
  return user.isOnline ? 'online' : 'offline';
}

function renderPlayerAvatar(
  user: {
    username: string;
    avatarFrameId: string;
    collectorAvatarId?: string | null;
    avatarHeroId?: string | null;
    fallbackHeroId?: string | null;
  },
  sizeClass: string,
  iconSizeClass: string,
) {
  const heroId = user.avatarHeroId || user.fallbackHeroId || null;
  return (
    <AvatarFrame
      frameId={user.avatarFrameId}
      collectorAvatarId={user.collectorAvatarId}
      sizeClass={sizeClass}
    >
      {heroId ? (
        <SmoothImage
          src={getCharacterPortraitUrl(heroId)}
          alt={user.username}
          className="h-full w-full object-cover object-top"
          fallback={
            <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#4c1d95,_#160b2c)] flex items-center justify-center">
              <span className="text-[11px] font-black text-amber-200">
                {user.username.slice(0, 1)}
              </span>
            </div>
          }
        />
      ) : (
        <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#4c1d95,_#160b2c)] flex items-center justify-center">
          <GameIcon name="crown" className={iconSizeClass} />
        </div>
      )}
    </AvatarFrame>
  );
}

export function FriendsModal({ onClose }: FriendsModalProps) {
  const [tab, setTab] = useState<FriendsTab>('friends');
  const [query, setQuery] = useState('');

  const friends = useFriendStore((s) => s.friends);
  const incoming = useFriendStore((s) => s.incoming);
  const outgoing = useFriendStore((s) => s.outgoing);
  const incomingCount = useFriendStore((s) => s.incomingCount);
  const searchResults = useFriendStore((s) => s.searchResults);
  const isLoading = useFriendStore((s) => s.isLoading);
  const isSearching = useFriendStore((s) => s.isSearching);
  const isBusy = useFriendStore((s) => s.isBusy);
  const outgoingChallenge = useFriendStore((s) => s.outgoingChallenge);

  const fetchFriends = useFriendStore((s) => s.fetchFriends);
  const searchUsers = useFriendStore((s) => s.searchUsers);
  const clearSearch = useFriendStore((s) => s.clearSearch);
  const sendRequest = useFriendStore((s) => s.sendRequest);
  const acceptRequest = useFriendStore((s) => s.acceptRequest);
  const declineRequest = useFriendStore((s) => s.declineRequest);
  const cancelRequest = useFriendStore((s) => s.cancelRequest);
  const removeFriend = useFriendStore((s) => s.removeFriend);

  useEffect(() => {
    void fetchFriends();
    return () => {
      clearSearch();
    };
  }, [fetchFriends, clearSearch]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    soundManager.playSfx('ui_click');
    void searchUsers(query);
  };

  const handleChallenge = async (targetUserId: string) => {
    soundManager.playSfx('ui_click');
    await emitFriendChallengeSend(targetUserId);
  };

  const handleCancelOutgoingChallenge = async () => {
    if (!outgoingChallenge) return;
    soundManager.playSfx('ui_click');
    await emitFriendChallengeCancel(outgoingChallenge.challengeId);
  };

  return (
    <div
      className="absolute inset-0 z-50 bg-[#06040d]/85 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <GamePanel
        variant="obsidian"
        chamfer="lg"
        className="w-full h-full max-w-[920px] max-h-[520px] flex flex-col"
        contentClassName="flex flex-col h-full min-h-0 p-3.5 gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* سرصفحه مودال */}
        <div className="shrink-0 flex items-center justify-between pb-2.5 border-b border-amber-500/25">
          <div className="flex items-center gap-2">
            <GameIcon name="users" className="h-5 w-5" />
            <h2 className="text-sm font-black text-amber-200 game-title-stroke">
              دوستان و نبرد دوستانه
            </h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-violet-900/60 border border-violet-400/40 text-violet-200">
              لول برابر {FRIENDLY_DUEL_TOURNAMENT_LEVEL}
            </span>
          </div>
          <GameButton
            variant="crimson"
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onClose();
            }}
          >
            <GameIcon name="close" className="h-3.5 w-3.5" />
            <span>بستن</span>
          </GameButton>
        </div>

        {/* نوار وضعیت چالش ارسالی در حال انتظار */}
        {outgoingChallenge && (
          <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-violet-950/75 border border-violet-400/50 text-xs">
            <div className="flex items-center gap-2 text-violet-100 font-bold">
              <GameIcon name="swords" className="h-4 w-4 text-amber-300" />
              <span>
                در انتظار پاسخ <strong className="text-amber-200">{outgoingChallenge.target.username}</strong> برای نبرد دوستانه...
              </span>
            </div>
            <GameButton
              variant="stone"
              size="xs"
              onClick={() => void handleCancelOutgoingChallenge()}
            >
              <GameIcon name="close" className="h-3.5 w-3.5" />
              <span>لغو</span>
            </GameButton>
          </div>
        )}

        {/* تب‌ها */}
        <div className="shrink-0 flex items-center gap-2">
          <GameButton
            variant={tab === 'friends' ? 'gold' : 'stone'}
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              setTab('friends');
            }}
          >
            <GameIcon name="users" className="h-3.5 w-3.5" />
            <span>دوستان من ({friends.length.toLocaleString('fa-IR')})</span>
          </GameButton>

          <GameButton
            variant={tab === 'requests' ? 'gold' : 'stone'}
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              setTab('requests');
            }}
            className="relative"
          >
            <GameIcon name="scroll" className="h-3.5 w-3.5" />
            <span>درخواست‌ها</span>
            {incomingCount > 0 && (
              <span className="mr-1 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-black leading-tight">
                {incomingCount.toLocaleString('fa-IR')}
              </span>
            )}
          </GameButton>

          <GameButton
            variant={tab === 'add' ? 'gold' : 'stone'}
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              setTab('add');
            }}
          >
            <GameIcon name="search" className="h-3.5 w-3.5" />
            <span>افزودن دوست</span>
          </GameButton>
        </div>

        {/* بدنه اسکرول‌پذیر */}
        <div className="flex-1 min-h-0 overflow-y-auto scroll-contain pl-1 space-y-2">
          {tab === 'friends' && (
            <>
              {isLoading && friends.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-amber-100/70 font-bold">
                  در حال بارگذاری لیست دوستان...
                </div>
              ) : friends.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-center py-8">
                  <GameIcon name="users" className="h-10 w-10 opacity-45" />
                  <p className="text-xs font-bold text-neutral-300">
                    هنوز دوستی اضافه نکرده‌اید.
                  </p>
                  <GameButton
                    variant="arcane"
                    size="xs"
                    onClick={() => {
                      soundManager.playSfx('ui_click');
                      setTab('add');
                    }}
                  >
                    <GameIcon name="search" className="h-3.5 w-3.5" />
                    <span>جستجوی بازیکن</span>
                  </GameButton>
                </div>
              ) : (
                friends.map((friend) => {
                  const status = getPresenceStatus(friend);
                  const presence = PRESENCE_META[status];
                  const canChallenge = status === 'online' && !outgoingChallenge;
                  return (
                  <div
                    key={friend.userId}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-black/45 border border-amber-500/20"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playSfx('ui_click');
                        openPlayerProfile(friend.userId);
                      }}
                      className="flex items-center gap-2.5 min-w-0 cursor-pointer group text-right focus:outline-none"
                      title="مشاهده پروفایل"
                    >
                      <div className="relative shrink-0 transition-transform group-hover:scale-105">
                        {renderPlayerAvatar(friend, 'h-10 w-10', 'h-5 w-5')}
                        <span
                          className={[
                            'absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#090910]',
                            presence.dotClass,
                          ].join(' ')}
                          title={presence.labelFa}
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-black text-amber-50 group-hover:text-amber-300 truncate max-w-[160px] transition-colors">
                            {friend.username}
                          </span>
                          {friend.clanTag && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-600/60 text-amber-200">
                              [{friend.clanTag}]
                            </span>
                          )}
                          <LeagueBadge trophies={friend.trophies} compact />
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[10px] font-bold text-neutral-300">
                          <span className="flex items-center gap-0.5 text-amber-300 game-num">
                            <GameIcon name="trophy" className="h-3 w-3" />
                            {friend.trophies.toLocaleString('fa-IR')}
                          </span>
                          <span className={presence.textClass}>
                            {presence.labelFa}
                          </span>
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <GameButton
                        variant="arcane"
                        size="xs"
                        title="پیام خصوصی"
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          useDmStore.getState().setActiveFriendId(friend.userId);
                          useChatDrawerStore.getState().openToTab('friends');
                          onClose();
                        }}
                      >
                        <GameIcon name="chat" className="h-3.5 w-3.5" />
                        <span>پیام</span>
                      </GameButton>
                      <GameButton
                        variant={status === 'online' ? 'emerald' : 'stone'}
                        size="xs"
                        disabled={!canChallenge}
                        title={
                          status === 'in_match'
                            ? 'دوست شما در حال نبرد است'
                            : status === 'offline'
                              ? 'دوست شما آفلاین است'
                              : 'شروع نبرد دوستانه'
                        }
                        onClick={() => void handleChallenge(friend.userId)}
                      >
                        <GameIcon name="swords" className="h-3.5 w-3.5" />
                        <span>نبرد دوستانه</span>
                      </GameButton>
                      <GameButton
                        variant="crimson"
                        size="xs"
                        disabled={isBusy}
                        title="حذف دوست"
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          void removeFriend(friend.userId);
                        }}
                      >
                        <GameIcon name="close" className="h-3.5 w-3.5" />
                        <span>حذف</span>
                      </GameButton>
                    </div>
                  </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'requests' && (
            <div className="space-y-3">
              {/* درخواست‌های ورودی */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-black text-amber-300 flex items-center gap-1.5">
                  <GameIcon name="arrow_down" className="h-3.5 w-3.5" />
                  <span>درخواست‌های ورودی ({incoming.length.toLocaleString('fa-IR')})</span>
                </div>
                {incoming.length === 0 ? (
                  <div className="text-[11px] font-bold text-neutral-400 bg-black/30 rounded-lg px-3 py-2.5 border border-white/5">
                    درخواست ورودی جدیدی ندارید.
                  </div>
                ) : (
                  incoming.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/45 border border-amber-500/20"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          openPlayerProfile(req.userId);
                        }}
                        className="flex items-center gap-2 min-w-0 cursor-pointer group text-right focus:outline-none"
                        title="مشاهده پروفایل"
                      >
                        {renderPlayerAvatar(req, 'h-9 w-9', 'h-4 w-4')}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black text-amber-50 group-hover:text-amber-300 truncate max-w-[160px]">
                              {req.username}
                            </span>
                            <LeagueBadge trophies={req.trophies} compact />
                          </div>
                          <div className="text-[10px] font-bold text-amber-300 flex items-center gap-1 game-num">
                            <GameIcon name="trophy" className="h-3 w-3" />
                            {req.trophies.toLocaleString('fa-IR')}
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <GameButton
                          variant="emerald"
                          size="xs"
                          disabled={isBusy}
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            void acceptRequest(req.id);
                          }}
                        >
                          <GameIcon name="check" className="h-3.5 w-3.5" />
                          <span>پذیرش</span>
                        </GameButton>
                        <GameButton
                          variant="crimson"
                          size="xs"
                          disabled={isBusy}
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            void declineRequest(req.id);
                          }}
                        >
                          <GameIcon name="ban" className="h-3.5 w-3.5" />
                          <span>رد</span>
                        </GameButton>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* درخواست‌های خروجی */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-black text-violet-300 flex items-center gap-1.5">
                  <GameIcon name="arrow_up" className="h-3.5 w-3.5" />
                  <span>درخواست‌های ارسالی ({outgoing.length.toLocaleString('fa-IR')})</span>
                </div>
                {outgoing.length === 0 ? (
                  <div className="text-[11px] font-bold text-neutral-400 bg-black/30 rounded-lg px-3 py-2.5 border border-white/5">
                    درخواست ارسالی در انتظاری ندارید.
                  </div>
                ) : (
                  outgoing.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/45 border border-violet-500/20"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {renderPlayerAvatar(req, 'h-9 w-9', 'h-4 w-4')}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black text-amber-50 truncate max-w-[160px]">
                              {req.username}
                            </span>
                            <LeagueBadge trophies={req.trophies} compact />
                          </div>
                          <div className="text-[10px] font-bold text-neutral-400">در انتظار پاسخ</div>
                        </div>
                      </div>
                      <GameButton
                        variant="stone"
                        size="xs"
                        disabled={isBusy}
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          void cancelRequest(req.id);
                        }}
                      >
                        <GameIcon name="close" className="h-3.5 w-3.5" />
                        <span>لغو</span>
                      </GameButton>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'add' && (
            <div className="space-y-3">
              <form onSubmit={handleSearch} className="flex items-center gap-2">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="جستجو با نام کاربری یا تگ بازیکن..."
                  className="flex-1 bg-black/60 border border-amber-500/35 rounded-lg px-3 py-2 text-xs font-bold text-amber-50 placeholder:text-neutral-500 focus:outline-none focus:border-amber-400"
                />
                <GameButton variant="gold" size="sm" type="submit" disabled={isSearching}>
                  <GameIcon name="search" className="h-4 w-4" />
                  <span>{isSearching ? 'در حال جستجو...' : 'جستجو'}</span>
                </GameButton>
              </form>

              <div className="space-y-2">
                {searchResults.length === 0 ? (
                  <div className="text-xs font-bold text-neutral-400 text-center py-6">
                    برای یافتن دوستان، نام کاربری آن‌ها را جستجو کنید (حداکثر ۱۰ نتیجه).
                  </div>
                ) : (
                  searchResults.map((user) => (
                    <div
                      key={user.userId}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-black/45 border border-amber-500/20"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          openPlayerProfile(user.userId);
                        }}
                        className="flex items-center gap-2.5 min-w-0 cursor-pointer group text-right focus:outline-none"
                        title="مشاهده پروفایل"
                      >
                        <div className="relative shrink-0 transition-transform group-hover:scale-105">
                          {renderPlayerAvatar(user, 'h-9 w-9', 'h-4 w-4')}
                          <span
                            className={[
                              'absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#090910]',
                              PRESENCE_META[getPresenceStatus(user)].dotClass,
                            ].join(' ')}
                            title={PRESENCE_META[getPresenceStatus(user)].labelFa}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-black text-amber-50 group-hover:text-amber-300 truncate max-w-[160px] transition-colors">
                              {user.username}
                            </span>
                            {user.playerTag && (
                              <span dir="ltr" className="text-[9px] font-mono font-bold text-amber-200/75">
                                #{user.playerTag}
                              </span>
                            )}
                            {user.clanTag && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-600/60 text-amber-200">
                                [{user.clanTag}]
                              </span>
                            )}
                            <LeagueBadge trophies={user.trophies} compact />
                          </div>
                          <div className="text-[10px] font-bold text-amber-300 flex items-center gap-1 game-num">
                            <GameIcon name="trophy" className="h-3 w-3" />
                            {user.trophies.toLocaleString('fa-IR')}
                          </div>
                        </div>
                      </button>

                      <div className="shrink-0">
                        {user.relation === 'friend' && (
                          <span className="text-[10px] font-black px-2 py-1 rounded bg-emerald-950/70 border border-emerald-400/40 text-emerald-300">
                            دوست شما
                          </span>
                        )}
                        {user.relation === 'outgoing_pending' && (
                          <span className="text-[10px] font-black px-2 py-1 rounded bg-violet-950/70 border border-violet-400/40 text-violet-200">
                            درخواست ارسال شد
                          </span>
                        )}
                        {user.relation === 'incoming_pending' && user.friendshipId && (
                          <GameButton
                            variant="emerald"
                            size="xs"
                            disabled={isBusy}
                            onClick={() => {
                              soundManager.playSfx('ui_click');
                              void acceptRequest(user.friendshipId!);
                            }}
                          >
                            <GameIcon name="check" className="h-3.5 w-3.5" />
                            <span>پذیرش درخواست</span>
                          </GameButton>
                        )}
                        {user.relation === 'none' && (
                          <GameButton
                            variant="arcane"
                            size="xs"
                            disabled={isBusy}
                            onClick={() => {
                              soundManager.playSfx('ui_click');
                              void sendRequest(user.userId);
                            }}
                          >
                            <GameIcon name="plus" className="h-3.5 w-3.5" />
                            <span>ارسال درخواست</span>
                          </GameButton>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </GamePanel>
    </div>
  );
}
