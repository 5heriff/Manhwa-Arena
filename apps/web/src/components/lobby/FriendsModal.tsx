import { useEffect, useState } from 'react';
import { FRIENDLY_DUEL_TOURNAMENT_LEVEL, type UserPresenceStatus } from '@manhwa-arena/shared';
import { emitFriendChallengeCancel, emitFriendChallengeSend } from '../../hooks/useSocket';
import { useChatDrawerStore } from '../../store/chatDrawerStore';
import { useDmStore } from '../../store/dmStore';
import { useFriendStore } from '../../store/friendStore';
import { useGameStore } from '../../store/gameStore';
import { openPlayerProfile } from '../../store/profileInspectStore';
import { getCharacterPortraitUrl, getCharacterStandUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import {
  AvatarFrame,
  ConsolePageShell,
  GameButton,
  GameIcon,
  LeagueBadge,
  SmoothImage,
} from '../game-ui';

interface FriendsModalProps {
  onClose: () => void;
}

const PRESENCE_META: Record<
  UserPresenceStatus,
  { dotClass: string; textClass: string; labelFa: string }
> = {
  online: {
    dotClass: 'bg-[#10B981]',
    textClass: 'text-[#10B981]',
    labelFa: 'آنلاین',
  },
  in_match: {
    dotClass: 'bg-[#E6A83A]',
    textClass: 'text-[#E6A83A]',
    labelFa: 'در حال نبرد',
  },
  offline: {
    dotClass: 'bg-[#647087]',
    textClass: 'text-[#647087]',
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
            <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
              <span className="text-[11px] font-bold text-[#F1EFEA]">
                {user.username.slice(0, 1)}
              </span>
            </div>
          }
        />
      ) : (
        <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
          <GameIcon name="crown" className={`${iconSizeClass} text-[#E6A83A]`} />
        </div>
      )}
    </AvatarFrame>
  );
}

export function FriendsModal({ onClose }: FriendsModalProps) {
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

  const profile = useGameStore((s) => s.profile);
  const showToast = useGameStore((s) => s.showToast);
  const myTag = profile?.playerTag ? `#${profile.playerTag}` : '';
  const showcaseHeroId = profile?.showcaseHeroId || profile?.deck[0] || null;
  const onlineCount = friends.filter((f) => getPresenceStatus(f) === 'online').length;

  useEffect(() => {
    void fetchFriends();
    return () => {
      clearSearch();
    };
  }, [fetchFriends, clearSearch]);

  const handleCopyTag = async () => {
    if (!myTag) return;
    soundManager.playSfx('ui_click');
    try {
      await navigator.clipboard.writeText(myTag);
      showToast(`کد بازیکن ${myTag} کپی شد.`, 'success');
    } catch {
      showToast(`کد شما: ${myTag}`, 'info');
    }
  };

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
    <ConsolePageShell
      title="دوستان و نبرد دوستانه"
      ghostTitle="دوستان"
      icon={<GameIcon name="users" className="h-5 w-5 text-[#10B981]" />}
      mood="friends"
      subtitle={
        <span className="px-2 py-0.5 bg-[#0F1D2E] border border-[#38BDF8]/45 text-[10px] font-bold text-[#38BDF8]">
          سطح برابر {formatFaNumber(FRIENDLY_DUEL_TOURNAMENT_LEVEL)}
        </span>
      }
      onClose={onClose}
      contentClassName="p-4 gap-3"
    >
      {/* نوار چالش دوستانه ارسالی در حال انتظار */}
      {outgoingChallenge && (
        <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 py-2 bg-[#0F1D2E] border border-[#38BDF8]/55 text-xs">
          <div className="flex items-center gap-2 text-[#E0F2FE] font-bold">
            <GameIcon name="swords" className="h-4 w-4 text-[#E6A83A]" />
            <span>
              در انتظار پاسخ <strong className="text-[#FDE68A]">{outgoingChallenge.target.username}</strong> برای نبرد دوستانه...
            </span>
          </div>
          <GameButton
            variant="stone"
            size="xs"
            onClick={() => void handleCancelOutgoingChallenge()}
          >
            <GameIcon name="close" className="h-3 w-3" />
            <span>لغو</span>
          </GameButton>
        </div>
      )}

      {/* چیدمان ۲ ستونه پرمحتوا (بدون فضای خالی مشکی) */}
      <div className="flex-1 min-h-0 grid grid-cols-12 gap-3.5 overflow-hidden">
        {/* ستون راست: لیست هم‌رزمان + کارت ویترین دعوت و نبرد دوستانه */}
        <section className="col-span-12 md:col-span-7 min-h-0 flex flex-col gap-3 overflow-hidden">
          <div className="flex-1 min-h-0 flex flex-col game-card-surface border border-[#2B354B] overflow-hidden">
            <div
              className="shrink-0 px-3.5 py-2.5 border-b border-[#2B354B] flex items-center justify-between"
              style={{
                background:
                  'radial-gradient(ellipse 52% 160% at 88% 50%, rgba(16, 185, 129, 0.16) 0%, transparent 66%), rgba(12, 17, 26, 0.92)',
              }}
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[#F1EFEA]">
                <GameIcon name="users" className="h-4 w-4 text-[#10B981]" />
                <span>دوستان من</span>
                <span className="text-[10px] game-num px-1.5 py-0.5 bg-[#181E2B] border border-[#2B354B] text-[#CBD5E1]">
                  {formatFaNumber(friends.length)}
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-[#6EE7B7] game-num">
                <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                <span>آنلاین: {formatFaNumber(onlineCount)}</span>
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto scroll-contain p-2.5 space-y-2">
              {isLoading && friends.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-[#96A0B5]">
                  <div className="h-8 w-8 rounded-full border-2 border-[#262F42] border-t-[#10B981] animate-spin" />
                  <span className="text-xs font-bold">در حال بارگذاری لیست دوستان...</span>
                </div>
              ) : friends.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center gap-2 text-center px-4 py-6">
                  <GameIcon name="users" className="h-10 w-10 text-[#647087]" />
                  <p className="text-xs font-bold text-[#B4BECE]">
                    هنوز دوستی در لیست شما ثبت نشده است.
                  </p>
                  <p className="text-[10.5px] text-[#7D8AA2]">
                    از بخش جستجو در ستون چپ، هم‌رزمان خود را با نام کاربری یا کد بازیکن پیدا کنید.
                  </p>
                </div>
              ) : (
                friends.map((friend) => {
                  const status = getPresenceStatus(friend);
                  const presence = PRESENCE_META[status];
                  const canChallenge = status === 'online' && !outgoingChallenge;
                  const accentColor =
                    status === 'online'
                      ? '#10B981'
                      : status === 'in_match'
                        ? '#E6A83A'
                        : '#38445C';
                  const cardBg =
                    status === 'online'
                      ? 'radial-gradient(ellipse 52% 130% at 96% 50%, rgba(16, 185, 129, 0.16) 0%, transparent 66%), linear-gradient(180deg, rgba(18, 28, 32, 0.92) 0%, rgba(11, 15, 22, 0.96) 100%)'
                      : status === 'in_match'
                        ? 'radial-gradient(ellipse 52% 130% at 96% 50%, rgba(230, 168, 58, 0.16) 0%, transparent 66%), linear-gradient(180deg, rgba(28, 24, 19, 0.92) 0%, rgba(12, 15, 22, 0.96) 100%)'
                        : undefined;
                  return (
                    <div
                      key={friend.userId}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 game-card-surface border border-[#2B354B] border-r-[3px] hover:border-[#42506E] transition-colors"
                      style={{
                        borderRightColor: accentColor,
                        background: cardBg,
                      }}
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
                        <div className="relative shrink-0">
                          {renderPlayerAvatar(friend, 'h-10 w-10', 'h-5 w-5')}
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0D111A] ${presence.dotClass}`}
                            title={presence.labelFa}
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-[#F1EFEA] group-hover:text-[#FDE68A] truncate max-w-[140px] transition-colors">
                              {friend.username}
                            </span>
                            {friend.clanTag && (
                              <span
                                dir="ltr"
                                className="text-[9px] latin-code font-bold px-1 py-[1px] bg-[#181E2B] border border-[#38445C] text-[#96A0B5]"
                              >
                                [{friend.clanTag}]
                              </span>
                            )}
                            <LeagueBadge trophies={friend.trophies} compact />
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[10px]">
                            <span className="inline-flex items-center gap-1 text-[#FDE68A] game-num">
                              <GameIcon name="trophy" className="h-3 w-3 text-[#E6A83A]" />
                              {formatFaNumber(friend.trophies)}
                            </span>
                            <span className={`font-bold ${presence.textClass}`}>
                              {presence.labelFa}
                            </span>
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <GameButton
                          variant="arcane"
                          size="xs"
                          title="چت خصوصی"
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            useDmStore.getState().setActiveFriendId(friend.userId);
                            useChatDrawerStore.getState().openToTab('friends');
                            onClose();
                          }}
                        >
                          <GameIcon name="chat" className="h-3.5 w-3.5" />
                          <span>چت</span>
                        </GameButton>
                        <GameButton
                          variant={canChallenge ? 'gold' : 'stone'}
                          size="xs"
                          disabled={!canChallenge}
                          title={
                            status === 'in_match'
                              ? 'دوست شما در حال نبرد است'
                              : status === 'offline'
                                ? 'دوست شما آفلاین است'
                                : 'دعوت به نبرد دوستانه'
                          }
                          onClick={() => void handleChallenge(friend.userId)}
                        >
                          <GameIcon name="swords" className="h-3.5 w-3.5" />
                          <span>نبرد</span>
                        </GameButton>
                        <GameButton
                          variant="stone"
                          size="xs"
                          disabled={isBusy}
                          title="مشاهده پروفایل"
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            openPlayerProfile(friend.userId);
                          }}
                        >
                          <span>پروفایل</span>
                        </GameButton>
                        <button
                          type="button"
                          disabled={isBusy}
                          title="حذف دوست"
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            void removeFriend(friend.userId);
                          }}
                          className="h-[26px] w-[26px] flex items-center justify-center bg-[#181E2B] border border-[#262F42] text-[#96A0B5] hover:border-[#E11D48] hover:text-[#E11D48] cursor-pointer disabled:opacity-45 transition-colors"
                        >
                          <GameIcon name="trash" className="h-3.5 w-3.5 text-current" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* کارت ویترین «دعوت و نبرد دوستانه» با کد اختصاصی بازیکن و واترمارک قهرمان محبوب */}
          <div
            className="mt-auto shrink-0 relative overflow-hidden game-card-surface system-corners border border-[#10B981]/40 p-3.5 flex items-center justify-between gap-4"
            style={{
              ['--corner-color' as string]: 'rgba(16, 185, 129, 0.55)',
              background:
                'radial-gradient(ellipse 52% 140% at 88% 50%, rgba(16, 185, 129, 0.18) 0%, transparent 66%), radial-gradient(ellipse 46% 130% at 15% 50%, rgba(230, 168, 58, 0.16) 0%, transparent 68%), linear-gradient(180deg, rgba(20, 29, 31, 0.94) 0%, rgba(11, 16, 22, 0.97) 100%)',
            }}
          >
            {showcaseHeroId && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-3 -bottom-6 h-[160%] w-[36%] flex items-end justify-start z-0 overflow-hidden"
              >
                <SmoothImage
                  src={getCharacterStandUrl(showcaseHeroId)}
                  alt=""
                  className="h-full max-w-none object-contain object-bottom opacity-[0.16]"
                  wrapperClassName="!flex !items-end !justify-start"
                  fallback={null}
                />
              </div>
            )}

            <div className="relative z-10 min-w-0 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#F1EFEA]">
                <GameIcon name="swords" className="h-4 w-4 text-[#E6A83A]" />
                <span>دعوت و نبرد دوستانه</span>
              </div>
              <p className="text-[10.5px] text-[#B4BECE] leading-relaxed max-w-[330px]">
                کد اختصاصی خود را برای دوستان بفرستید تا در نبرد دوستانه (سطح برابر{' '}
                {formatFaNumber(FRIENDLY_DUEL_TOURNAMENT_LEVEL)}، بدون افت کاپ) با شما رقابت کنند.
              </p>
            </div>

            <div className="relative z-10 shrink-0 flex flex-col items-end gap-2">
              {myTag && (
                <div
                  dir="ltr"
                  className="px-3 py-1 bg-[#090D14]/90 border border-[#E6A83A]/55 text-base font-extrabold latin-code text-[#FDE68A] tracking-wide"
                >
                  {myTag}
                </div>
              )}
              <GameButton
                variant="emerald"
                size="xs"
                disabled={!myTag}
                onClick={() => void handleCopyTag()}
              >
                <GameIcon name="checks" className="h-3.5 w-3.5" />
                <span>کپی کد من</span>
              </GameButton>
            </div>
          </div>
        </section>

        {/* ستون چپ: جستجوی سریع بازیکن + درخواست‌های ورودی و ارسالی */}
        <aside className="col-span-12 md:col-span-5 min-h-0 flex flex-col gap-3 overflow-hidden">
          {/* جستجوی سریع */}
          <div
            className="shrink-0 game-card-surface border border-[#2B354B] overflow-hidden"
          >
            <div
              className="px-3 py-2 border-b border-[#2B354B] flex items-center gap-1.5 text-xs font-bold text-[#F1EFEA]"
              style={{
                background:
                  'radial-gradient(ellipse 65% 160% at 88% 50%, rgba(56, 189, 248, 0.14) 0%, transparent 66%), rgba(12, 17, 26, 0.92)',
              }}
            >
              <GameIcon name="search" className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>جستجوی بازیکن</span>
            </div>
            <div className="p-3 space-y-2.5">
              <form onSubmit={handleSearch} className="flex items-center gap-2">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="نام کاربری یا کد بازیکن..."
                  className="flex-1 min-w-0 bg-[#090B10] border border-[#2B354B] px-2.5 py-1.5 text-xs text-[#F1EFEA] placeholder:text-[#647087] focus:outline-none focus:border-[#38BDF8]"
                />
                <GameButton variant="gold" size="xs" type="submit" disabled={isSearching} className="h-[30px]">
                  <GameIcon name="search" className="h-3.5 w-3.5" />
                  <span>{isSearching ? '...' : 'جستجو'}</span>
                </GameButton>
              </form>

            {searchResults.length > 0 && (
              <div className="max-h-[150px] overflow-y-auto scroll-contain space-y-1.5 pt-1 border-t border-[#262F42]">
                {searchResults.map((user) => (
                  <div
                    key={user.userId}
                    className="flex items-center justify-between gap-2 px-2 py-1.5 bg-[#0D111A] border border-[#262F42]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playSfx('ui_click');
                        openPlayerProfile(user.userId);
                      }}
                      className="flex items-center gap-2 min-w-0 cursor-pointer text-right"
                    >
                      {renderPlayerAvatar(user, 'h-7 w-7', 'h-3.5 w-3.5')}
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-[#F1EFEA] truncate max-w-[130px]">
                          {user.username}
                        </div>
                        <div className="flex items-center gap-1.5 text-[9.5px] text-[#96A0B5]">
                          {user.playerTag && (
                            <span dir="ltr" className="latin-code text-[#647087]">
                              #{user.playerTag}
                            </span>
                          )}
                          <span className="game-num text-[#FDE68A]">
                            {formatFaNumber(user.trophies)}
                          </span>
                        </div>
                      </div>
                    </button>

                    <div className="shrink-0">
                      {user.relation === 'friend' && (
                        <span className="text-[9.5px] font-bold px-2 py-0.5 bg-[#091F18] border border-[#10B981]/50 text-[#10B981]">
                          دوست
                        </span>
                      )}
                      {user.relation === 'outgoing_pending' && (
                        <span className="text-[9.5px] font-bold px-2 py-0.5 bg-[#181E2B] border border-[#38445C] text-[#96A0B5]">
                          ارسال‌شده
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
                          پذیرش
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
                          افزودن
                        </GameButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>

          {/* درخواست‌های دوستی (ورودی و ارسالی یکجا) */}
          <div className="flex-1 min-h-0 flex flex-col game-card-surface border border-[#2B354B] overflow-hidden">
            <div
              className="shrink-0 px-3 py-2 border-b border-[#2B354B] flex items-center justify-between text-xs font-bold text-[#F1EFEA]"
              style={{
                background:
                  'radial-gradient(ellipse 65% 160% at 88% 50%, rgba(230, 168, 58, 0.16) 0%, transparent 66%), rgba(12, 17, 26, 0.92)',
              }}
            >
              <span className="inline-flex items-center gap-1.5">
                <GameIcon name="scroll" className="h-3.5 w-3.5 text-[#E6A83A]" />
                <span>درخواست‌های دوستی</span>
              </span>
              {incomingCount > 0 && (
                <span className="px-1.5 py-0.5 bg-[#E11D48] text-[#FFF1F2] text-[9.5px] game-num">
                  {formatFaNumber(incomingCount)} جدید
                </span>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto scroll-contain p-2.5 space-y-3">
              {/* ورودی */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold text-[#E6A83A]">
                  ورودی ({formatFaNumber(incoming.length)})
                </div>
                {incoming.length === 0 ? (
                  <div className="text-[10.5px] text-[#647087] bg-[#0D111A] border border-[#262F42] px-2.5 py-2">
                    درخواست ورودی جدیدی ندارید.
                  </div>
                ) : (
                  incoming.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#0D111A] border border-[#E6A83A]/40"
                    >
                      <button
                        type="button"
                        onClick={() => openPlayerProfile(req.userId)}
                        className="flex items-center gap-2 min-w-0 cursor-pointer text-right"
                      >
                        {renderPlayerAvatar(req, 'h-7 w-7', 'h-3.5 w-3.5')}
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-[#F1EFEA] truncate max-w-[115px]">
                            {req.username}
                          </div>
                          <div className="text-[9.5px] text-[#FDE68A] game-num">
                            {formatFaNumber(req.trophies)} کاپ
                          </div>
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <GameButton
                          variant="emerald"
                          size="xs"
                          disabled={isBusy}
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            void acceptRequest(req.id);
                          }}
                        >
                          <GameIcon name="check" className="h-3 w-3" />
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
                          <GameIcon name="close" className="h-3 w-3" />
                        </GameButton>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* ارسالی */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold text-[#38BDF8]">
                  ارسالی ({formatFaNumber(outgoing.length)})
                </div>
                {outgoing.length === 0 ? (
                  <div className="text-[10.5px] text-[#647087] bg-[#0D111A] border border-[#262F42] px-2.5 py-2">
                    درخواست ارسالی فعالی وجود ندارد.
                  </div>
                ) : (
                  outgoing.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#0D111A] border border-[#262F42]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {renderPlayerAvatar(req, 'h-7 w-7', 'h-3.5 w-3.5')}
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-[#F1EFEA] truncate max-w-[125px]">
                            {req.username}
                          </div>
                          <div className="text-[9.5px] text-[#647087]">در انتظار پاسخ</div>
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
                        لغو
                      </GameButton>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </ConsolePageShell>
  );
}
