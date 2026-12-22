import { useMemo, useState } from 'react';
import {
  CLAN_BADGES,
  CLAN_DESCRIPTION_MAX_LEN,
  CLAN_ROLE_LABELS_FA,
  type ClanDetailDTO,
  type ClanDonationStateDTO,
  type ClanRole,
  type UserPresenceStatus,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { useChatDrawerStore } from '../../store/chatDrawerStore';
import { useClanStore } from '../../store/clanStore';
import { useGameStore } from '../../store/gameStore';
import { openPlayerProfile } from '../../store/profileInspectStore';
import { getCharacterPortraitUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import {
  AvatarFrame,
  ClanBadge,
  GameButton,
  GameIcon,
  LeagueBadge,
  SmoothImage,
} from '../game-ui';

interface ClanInsideViewProps {
  clan: ClanDetailDTO;
  profile: UserProfileDTO;
  donationState: ClanDonationStateDTO | null;
}

type ClanProfileTab = 'members' | 'honors';

const ROLE_BADGE_CLS: Record<ClanRole, string> = {
  LEADER: 'bg-[#2A1C0A] text-[#FDE68A] border-[#E6A83A]/60',
  CO_LEADER: 'bg-[#0F1D2E] text-[#E0F2FE] border-[#38BDF8]/50',
  MEMBER: 'bg-[#181E2B] text-[#96A0B5] border-[#38445C]',
};

function getPresenceMeta(status?: UserPresenceStatus) {
  if (status === 'in_match') {
    return { dot: 'bg-[#E6A83A] animate-pulse', label: 'در حال نبرد' };
  }
  if (status === 'online') {
    return { dot: 'bg-[#10B981]', label: 'آنلاین' };
  }
  return { dot: 'bg-[#647087]', label: 'آفلاین' };
}

export function ClanInsideView({
  clan,
  profile,
  donationState,
}: ClanInsideViewProps) {
  const isBusy = useClanStore((s) => s.isBusy);
  const leaveClan = useClanStore((s) => s.leaveClan);
  const updateMemberRole = useClanStore((s) => s.updateMemberRole);
  const kickMember = useClanStore((s) => s.kickMember);
  const updateClanSettings = useClanStore((s) => s.updateClanSettings);
  const openToTab = useChatDrawerStore((s) => s.openToTab);
  const clanUnreadCount = useChatDrawerStore((s) => s.clanUnreadCount);
  const showToast = useGameStore((s) => s.showToast);
  const setActiveLobbyTab = useGameStore((s) => s.setActiveTab);

  const [tab, setTab] = useState<ClanProfileTab>('members');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [copiedTag, setCopiedTag] = useState(false);

  // فرم تنظیمات کلن (فقط رهبر)
  const [draftDesc, setDraftDesc] = useState(clan.description);
  const [draftBadgeId, setDraftBadgeId] = useState(clan.badgeId);
  const [draftMinTrophies, setDraftMinTrophies] = useState(clan.minTrophies);
  const [draftIsOpen, setDraftIsOpen] = useState(clan.isOpen);

  const sortedMembers = useMemo(
    () =>
      [...clan.members].sort((a, b) => {
        if (b.trophies !== a.trophies) return b.trophies - a.trophies;
        return a.joinedAt.localeCompare(b.joinedAt);
      }),
    [clan.members],
  );

  const weeklyTotalDonations = useMemo(
    () =>
      clan.weeklyTotalDonations ??
      clan.members.reduce((sum, m) => sum + (m.weeklyDonated ?? m.donationsThisWeek), 0),
    [clan.weeklyTotalDonations, clan.members],
  );

  const topDonor = useMemo(() => {
    if (clan.topDonor !== undefined) return clan.topDonor;
    let best: { userId: string; username: string; weeklyDonations: number } | null = null;
    for (const m of clan.members) {
      const donated = m.weeklyDonated ?? m.donationsThisWeek;
      if (donated <= 0) continue;
      if (!best || donated > best.weeklyDonations) {
        best = { userId: m.userId, username: m.username, weeklyDonations: donated };
      }
    }
    return best;
  }, [clan.topDonor, clan.members]);

  const champions = useMemo(() => {
    if (clan.champions) return clan.champions;
    return clan.members
      .filter((m) => (m.tournamentChampionships ?? 0) > 0)
      .sort((a, b) => (b.tournamentChampionships ?? 0) - (a.tournamentChampionships ?? 0))
      .map((m) => ({
        userId: m.userId,
        username: m.username,
        equippedFrameId: m.equippedFrameId,
        avatarFrameId: m.avatarFrameId ?? m.equippedFrameId,
        avatarHeroId: m.avatarHeroId ?? null,
        collectorAvatarId: m.collectorAvatarId ?? null,
        fallbackHeroId: m.fallbackHeroId ?? null,
        role: m.role,
        tournamentChampionships: m.tournamentChampionships ?? 0,
      }));
  }, [clan.champions, clan.members]);

  const isLeader = clan.myRole === 'LEADER';

  const handleCopyTag = async () => {
    const text = `#${clan.tag}`;
    soundManager.playSfx('ui_click');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTag(true);
      showToast('تگ کلن کپی شد.', 'success');
      window.setTimeout(() => setCopiedTag(false), 1800);
    } catch {
      showToast(`تگ کلن: ${text}`, 'info');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLeader || isBusy) return;
    soundManager.playSfx('ui_click');
    await updateClanSettings({
      description: draftDesc.trim(),
      badgeId: draftBadgeId,
      minTrophies: Math.max(0, Math.floor(Number(draftMinTrophies) || 0)),
      isOpen: draftIsOpen,
    });
  };

  return (
    <div className="relative h-full min-h-0 flex flex-col gap-2.5 overflow-hidden">
      {/* هدر هویتی پروفایل کلن */}
      <div className="shrink-0 p-3 bg-[#11151E] border border-[#262F42] border-r-2 border-r-[#E6A83A]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ClanBadge badgeId={clan.badgeId} sizeClass="h-14 w-14 shrink-0" iconClass="h-7 w-7" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-xl text-[#F1EFEA] truncate leading-none pt-0.5">
                  {clan.name}
                </h2>
                <button
                  type="button"
                  onClick={() => void handleCopyTag()}
                  dir="ltr"
                  className="inline-flex items-center gap-1 border border-[#38445C] bg-[#181E2B] hover:border-[#E6A83A] px-2 py-0.5 text-[10px] latin-code font-bold text-[#F1EFEA] transition cursor-pointer"
                  title="کپی تگ کلن"
                >
                  <span>#{clan.tag}</span>
                  <GameIcon name={copiedTag ? 'check' : 'card'} className="h-3 w-3 text-[#E6A83A]" />
                </button>
                <span
                  className={`text-[9.5px] font-bold px-1.5 py-0.5 border ${ROLE_BADGE_CLS[clan.myRole]}`}
                >
                  نقش شما: {CLAN_ROLE_LABELS_FA[clan.myRole]}
                </span>
                <span className="inline-flex items-center gap-1 text-[9.5px] font-bold px-1.5 py-0.5 border border-[#262F42] bg-[#090B10] text-[#96A0B5]">
                  <GameIcon name={clan.isOpen ? 'unlock' : 'lock'} className="h-3 w-3" />
                  <span>{clan.isOpen ? 'عضویت آزاد' : 'نیازمند دعوت'}</span>
                </span>
              </div>
              <p className="text-[11px] text-[#96A0B5] truncate mt-1 max-w-[560px]">
                {clan.description || 'شعاری برای این کلن ثبت نشده است.'}
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-2">
            <GameButton
              variant="arcane"
              size="sm"
              onClick={() => {
                soundManager.playSfx('ui_click');
                setActiveLobbyTab('battle');
                openToTab('clan');
              }}
            >
              <GameIcon name="chat" className="h-4 w-4 text-[#38BDF8]" />
              <span>باز کردن چت کلن</span>
              {clanUnreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 bg-[#E11D48] text-[9.5px] font-bold text-[#FFF1F2] flex items-center justify-center game-num leading-none">
                  {formatFaNumber(clanUnreadCount)}
                </span>
              )}
            </GameButton>

            {!confirmLeave ? (
              <GameButton
                variant="crimson"
                size="sm"
                disabled={isBusy}
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  setConfirmLeave(true);
                }}
              >
                <GameIcon name="door" className="h-3.5 w-3.5" />
                <span>خروج</span>
              </GameButton>
            ) : (
              <div className="flex items-center gap-1">
                <GameButton
                  variant="crimson"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setConfirmLeave(false);
                    void leaveClan();
                  }}
                >
                  <span>تأیید خروج</span>
                </GameButton>
                <GameButton
                  variant="stone"
                  size="sm"
                  onClick={() => setConfirmLeave(false)}
                >
                  <span>انصراف</span>
                </GameButton>
              </div>
            )}
          </div>
        </div>

        {/* نوار آمار کلیدی کلن */}
        <div className="grid grid-cols-5 gap-2 mt-2.5 pt-2.5 border-t border-[#262F42]">
          <div className="bg-[#090B10] border border-[#262F42] px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#96A0B5] inline-flex items-center gap-1">
              <GameIcon name="trophy" className="h-3.5 w-3.5 text-[#E6A83A]" />
              مجموع کاپ
            </span>
            <span className="text-xs font-bold text-[#FDE68A] game-num">
              {formatFaNumber(clan.totalTrophies)}
            </span>
          </div>

          <div className="bg-[#090B10] border border-[#262F42] px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#96A0B5] inline-flex items-center gap-1">
              <GameIcon name="crown" className="h-3.5 w-3.5 text-[#38BDF8]" />
              رتبه جهانی
            </span>
            <span className="text-xs font-bold text-[#38BDF8] game-num">
              {clan.globalRank ? `#${formatFaNumber(clan.globalRank)}` : '—'}
            </span>
          </div>

          <div className="bg-[#090B10] border border-[#262F42] px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#96A0B5] inline-flex items-center gap-1">
              <GameIcon name="users" className="h-3.5 w-3.5 text-[#96A0B5]" />
              تعداد اعضا
            </span>
            <span className="text-xs font-bold text-[#F1EFEA] game-num">
              {formatFaNumber(clan.memberCount)}/{formatFaNumber(clan.maxMembers)}
            </span>
          </div>

          <div className="bg-[#090B10] border border-[#262F42] px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#96A0B5] inline-flex items-center gap-1">
              <GameIcon name="shield" className="h-3.5 w-3.5 text-[#96A0B5]" />
              حداقل کاپ
            </span>
            <span className="text-xs font-bold text-[#F1EFEA] game-num">
              {formatFaNumber(clan.minTrophies)}
            </span>
          </div>

          <div className="bg-[#090B10] border border-[#262F42] px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#96A0B5] inline-flex items-center gap-1">
              <GameIcon name="card" className="h-3.5 w-3.5 text-[#10B981]" />
              اهدای هفتگی
            </span>
            <span className="text-xs font-bold text-[#10B981] game-num">
              {formatFaNumber(weeklyTotalDonations)}
            </span>
          </div>
        </div>
      </div>

      {/* تب‌های پروفایل کلن */}
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-[#262F42] bg-[#0D111A] px-2 h-[38px]">
        <div className="flex items-stretch h-full gap-1">
          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              setTab('members');
            }}
            className={[
              'inline-flex items-center gap-1.5 px-3 text-[11px] font-bold border-b-2 transition-colors cursor-pointer',
              tab === 'members'
                ? 'border-[#E6A83A] text-[#F1EFEA]'
                : 'border-transparent text-[#96A0B5] hover:text-[#F1EFEA]',
            ].join(' ')}
          >
            <GameIcon name="users" className={`h-3.5 w-3.5 ${tab === 'members' ? 'text-[#E6A83A]' : 'text-[#96A0B5]'}`} />
            <span>اعضا و فعالیت</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundManager.playSfx('ui_click');
              if (tab !== 'honors') {
                setDraftDesc(clan.description);
                setDraftBadgeId(clan.badgeId);
                setDraftMinTrophies(clan.minTrophies);
                setDraftIsOpen(clan.isOpen);
              }
              setTab('honors');
            }}
            className={[
              'inline-flex items-center gap-1.5 px-3 text-[11px] font-bold border-b-2 transition-colors cursor-pointer',
              tab === 'honors'
                ? 'border-[#E6A83A] text-[#F1EFEA]'
                : 'border-transparent text-[#96A0B5] hover:text-[#F1EFEA]',
            ].join(' ')}
          >
            <GameIcon name="trophy" className={`h-3.5 w-3.5 ${tab === 'honors' ? 'text-[#E6A83A]' : 'text-[#96A0B5]'}`} />
            <span>افتخارات و تنظیمات</span>
          </button>
        </div>

        <div className="text-[10px] font-bold text-[#10B981] inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#11151E] border border-[#10B981]/35 game-num">
          <GameIcon name="card" className="h-3.5 w-3.5 text-[#10B981]" />
          <span>
            اهدا امروز شما: {formatFaNumber(donationState?.donationsToday ?? 0)}/{formatFaNumber(donationState?.dailyLimit ?? 12)}
          </span>
        </div>
      </div>

      {/* بدنه تب فعال */}
      {tab === 'members' ? (
        <div key="members" className="ui-tab-fade flex-1 min-h-0 flex flex-col bg-[#0D111A] border border-[#262F42] overflow-hidden">
          <div className="shrink-0 grid grid-cols-12 gap-2 px-3 py-2 border-b border-[#262F42] bg-[#11151E] text-[10px] font-bold text-[#96A0B5]">
            <div className="col-span-4">بازیکن و وضعیت</div>
            <div className="col-span-2 text-center">نقش</div>
            <div className="col-span-2 text-center">کاپ و لیگ</div>
            <div className="col-span-2 text-center">اهدا / دریافت هفتگی</div>
            <div className="col-span-2 text-left pl-1">مدیریت</div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto scroll-contain p-1.5 space-y-1">
            {sortedMembers.map((member, idx) => {
              const isSelf = member.userId === profile.id;
              const presence = getPresenceMeta(member.presenceStatus);
              const canPromote = clan.myRole === 'LEADER' && member.role === 'MEMBER';
              const canDemote = clan.myRole === 'LEADER' && member.role === 'CO_LEADER';
              const canKick =
                !isSelf &&
                ((clan.myRole === 'LEADER' && member.role !== 'LEADER') ||
                  (clan.myRole === 'CO_LEADER' && member.role === 'MEMBER'));

              const weeklyDonated = member.weeklyDonated ?? member.donationsThisWeek;
              const weeklyReceived = member.weeklyReceived ?? 0;

              return (
                <div
                  key={member.id}
                  className={[
                    'grid grid-cols-12 gap-2 items-center px-2.5 py-1.5 border',
                    isSelf
                      ? 'bg-[#161A24] border-[#38445C] border-r-2 border-r-[#E6A83A]'
                      : 'bg-[#11151E] border-[#262F42] hover:border-[#38445C]',
                  ].join(' ')}
                >
                  <div className="col-span-4 flex items-center gap-2 min-w-0">
                    <span className="w-6 text-center text-[10px] font-bold text-[#647087] game-num shrink-0">
                      #{formatFaNumber(idx + 1)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playSfx('ui_click');
                        openPlayerProfile(member.userId);
                      }}
                      className="relative shrink-0 cursor-pointer transition-transform hover:scale-105"
                      title="مشاهده پروفایل"
                    >
                      <AvatarFrame
                        frameId={member.avatarFrameId ?? member.equippedFrameId}
                        collectorAvatarId={member.collectorAvatarId}
                        sizeClass="h-8 w-8"
                      >
                        {member.avatarHeroId || member.fallbackHeroId ? (
                          <SmoothImage
                            src={getCharacterPortraitUrl(
                              (member.avatarHeroId || member.fallbackHeroId)!,
                            )}
                            alt={member.username}
                            className="h-full w-full object-cover object-top"
                            fallback={
                              <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                                <span className="text-[11px] font-bold text-[#FDE68A]">
                                  {member.username.slice(0, 1)}
                                </span>
                              </div>
                            }
                          />
                        ) : (
                          <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                            <span className="text-[11px] font-bold text-[#FDE68A]">
                              {member.username.slice(0, 1)}
                            </span>
                          </div>
                        )}
                      </AvatarFrame>
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-[#0b0a14] ${presence.dot}`}
                        title={presence.label}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playSfx('ui_click');
                        openPlayerProfile(member.userId);
                      }}
                      className="min-w-0 text-right cursor-pointer group"
                      title="مشاهده پروفایل"
                    >
                      <div className="text-[11px] font-bold text-[#F1EFEA] group-hover:text-[#FDE68A] truncate transition-colors">
                        {member.username}
                        {isSelf && <span className="text-[9px] text-[#E6A83A] mr-1">(شما)</span>}
                      </div>
                      <div className="text-[9px] text-[#647087]">{presence.label}</div>
                    </button>
                  </div>

                  <div className="col-span-2 flex justify-center">
                    <span
                      className={`text-[9.5px] font-black px-2 py-0.5 rounded border ${ROLE_BADGE_CLS[member.role]}`}
                    >
                      {CLAN_ROLE_LABELS_FA[member.role]}
                    </span>
                  </div>

                  <div className="col-span-2 flex items-center justify-center gap-1.5">
                    <LeagueBadge trophies={member.trophies} compact />
                    <span className="text-[11px] font-black text-amber-300 game-num inline-flex items-center gap-0.5">
                      <GameIcon name="trophy" className="h-3.5 w-3.5" />
                      {member.trophies.toLocaleString('fa-IR')}
                    </span>
                  </div>

                  <div className="col-span-2 flex items-center justify-center gap-1.5 game-num text-[10.5px] font-bold">
                    <span
                      className="px-1.5 py-0.5 bg-[#090B10] border border-[#10B981]/35 text-[#10B981]"
                      title="اهدای هفتگی"
                    >
                      +{formatFaNumber(weeklyDonated)}
                    </span>
                    <span className="text-[#647087]">/</span>
                    <span
                      className="px-1.5 py-0.5 bg-[#090B10] border border-[#38BDF8]/35 text-[#38BDF8]"
                      title="دریافت هفتگی"
                    >
                      {formatFaNumber(weeklyReceived)}
                    </span>
                  </div>

                  <div className="col-span-2 flex items-center justify-end gap-1">
                    {canPromote && (
                      <button
                        type="button"
                        disabled={isBusy}
                        title="ارتقا به معاون"
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          void updateMemberRole(member.userId, 'promote');
                        }}
                        className="h-7 w-7 rounded bg-emerald-950/80 border border-emerald-400/45 flex items-center justify-center hover:brightness-125 cursor-pointer disabled:opacity-40"
                      >
                        <GameIcon name="arrow_up" className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {canDemote && (
                      <button
                        type="button"
                        disabled={isBusy}
                        title="تنزل به عضو"
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          void updateMemberRole(member.userId, 'demote');
                        }}
                        className="h-7 w-7 rounded bg-amber-950/80 border border-amber-400/45 flex items-center justify-center hover:brightness-125 cursor-pointer disabled:opacity-40"
                      >
                        <GameIcon name="arrow_down" className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {canKick && (
                      <button
                        type="button"
                        disabled={isBusy}
                        title="اخراج از کلن"
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          void kickMember(member.userId);
                        }}
                        className="h-7 w-7 rounded bg-rose-950/80 border border-rose-400/45 flex items-center justify-center hover:brightness-125 cursor-pointer disabled:opacity-40"
                      >
                        <GameIcon name="ban" className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {!canPromote && !canDemote && !canKick && (
                      <span className="text-[9.5px] text-neutral-500 pl-2">—</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div key="honors" className="ui-tab-fade flex-1 min-h-0 grid grid-cols-12 gap-3 overflow-hidden">
          {/* ستون راست: برترین عضو و قهرمانان تورنمنت کلن */}
          <div className="col-span-6 min-h-0 flex flex-col gap-2.5">
            {/* برترین اهداکننده هفته */}
            <div className="shrink-0 p-3 border border-[#262F42] border-r-2 border-r-[#E6A83A] bg-[#11151E]">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#FDE68A] mb-2">
                <GameIcon name="medal_gold" className="h-4 w-4 text-[#E6A83A]" />
                <span>برترین عضو هفته</span>
              </div>
              {topDonor ? (
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    openPlayerProfile(topDonor.userId);
                  }}
                  className="w-full p-2.5 bg-[#090B10] border border-[#38445C] hover:border-[#E6A83A] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <GameIcon name="crown" className="h-5 w-5 text-[#E6A83A] shrink-0" />
                    <span className="text-sm font-bold text-[#F1EFEA] truncate">
                      {topDonor.username}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 bg-[#181E2B] border border-[#10B981]/45 text-xs font-bold text-[#10B981] game-num">
                    {formatFaNumber(topDonor.weeklyDonations)} کارت
                  </span>
                </button>
              ) : (
                <div className="py-3 text-center text-[11px] text-[#647087]">
                  این هفته هنوز اهدای کارتی ثبت نشده است.
                </div>
              )}
            </div>

            {/* قهرمانان تورنمنت کلن */}
            <div className="flex-1 min-h-0 flex flex-col p-3 border border-[#262F42] bg-[#11151E] overflow-hidden">
              <div className="shrink-0 flex items-center gap-1.5 text-xs font-bold text-[#38BDF8] mb-2">
                <GameIcon name="trophy" className="h-4 w-4 text-[#38BDF8]" />
                <span>قهرمانان تورنمنت کلن ({formatFaNumber(champions.length)})</span>
              </div>
              {champions.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-[11px] text-[#647087]">
                  هنوز هیچ‌یک از اعضای کلن قهرمان تورنمنت نشده است.
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto scroll-contain space-y-1.5 pl-1">
                  {champions.map((champ) => (
                    <button
                      key={champ.userId}
                      type="button"
                      onClick={() => {
                        soundManager.playSfx('ui_click');
                        openPlayerProfile(champ.userId);
                      }}
                      className="w-full p-2 bg-[#090B10] border border-[#262F42] hover:border-[#38BDF8] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <AvatarFrame
                          frameId={champ.avatarFrameId ?? champ.equippedFrameId}
                          collectorAvatarId={champ.collectorAvatarId}
                          sizeClass="h-8 w-8"
                        >
                          {champ.avatarHeroId || champ.fallbackHeroId ? (
                            <SmoothImage
                              src={getCharacterPortraitUrl(
                                (champ.avatarHeroId || champ.fallbackHeroId)!,
                              )}
                              alt={champ.username}
                              className="h-full w-full object-cover object-top"
                              fallback={
                                <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                                  <span className="text-[11px] font-bold text-[#FDE68A]">
                                    {champ.username.slice(0, 1)}
                                  </span>
                                </div>
                              }
                            />
                          ) : (
                            <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                              <span className="text-[11px] font-bold text-[#FDE68A]">
                                {champ.username.slice(0, 1)}
                              </span>
                            </div>
                          )}
                        </AvatarFrame>
                        <div className="min-w-0 text-right">
                          <div className="text-[11px] font-bold text-[#F1EFEA] truncate">
                            {champ.username}
                          </div>
                          <div className="text-[9px] text-[#96A0B5]">
                            {CLAN_ROLE_LABELS_FA[champ.role]}
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#2A1C0A] border border-[#E6A83A]/50 text-[10.5px] font-bold text-[#FDE68A] game-num">
                        <GameIcon name="trophy" className="h-3.5 w-3.5 text-[#E6A83A]" />
                        {formatFaNumber(champ.tournamentChampionships)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ستون چپ: تنظیمات کلن (ویرایش فقط برای رهبر) */}
          <div className="col-span-6 min-h-0 flex flex-col p-3 border border-[#262F42] bg-[#11151E] overflow-hidden">
            <div className="shrink-0 flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-200">
                <GameIcon name="shield" className="h-4 w-4" />
                <span>تنظیمات کلن</span>
              </div>
              {!isLeader && (
                <span className="text-[9.5px] font-bold text-neutral-400 inline-flex items-center gap-1">
                  <GameIcon name="lock" className="h-3 w-3" />
                  فقط رهبر کلن
                </span>
              )}
            </div>

            {isLeader ? (
              <form onSubmit={handleSaveSettings} className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto pl-1">
                <div>
                  <label className="block text-[10px] font-black text-amber-200 mb-1">
                    شعار / توضیحات کلن
                  </label>
                  <textarea
                    rows={2}
                    maxLength={CLAN_DESCRIPTION_MAX_LEN}
                    value={draftDesc}
                    onChange={(e) => setDraftDesc(e.target.value)}
                    placeholder="شعار یا قوانین کلن..."
                    className="w-full px-3 py-1.5 bg-[#090B10] border border-[#262F42] text-xs text-[#F1EFEA] resize-none focus:outline-none focus:border-[#E6A83A]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 items-end">
                  <div>
                    <label className="block text-[10px] font-black text-amber-200 mb-1">
                      حداقل کاپ ورودی
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      step={50}
                      value={draftMinTrophies}
                      onChange={(e) => setDraftMinTrophies(Number(e.target.value))}
                      className="w-full h-8 px-2.5 bg-[#090B10] border border-[#262F42] text-xs text-[#F1EFEA] game-num focus:outline-none focus:border-[#E6A83A]"
                    />
                  </div>
                  <label className="flex items-center gap-2 h-8 px-2.5 bg-[#090B10] border border-[#262F42] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftIsOpen}
                      onChange={(e) => setDraftIsOpen(e.target.checked)}
                      className="accent-emerald-500 h-4 w-4 cursor-pointer"
                    />
                    <span className="text-[10.5px] font-bold text-neutral-200">عضویت آزاد (باز)</span>
                  </label>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-amber-200 mb-1">
                    نشان کلن
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {CLAN_BADGES.map((b) => {
                      const selected = b.id === draftBadgeId;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            setDraftBadgeId(b.id);
                          }}
                          className={[
                            'p-1.5 rounded-lg border flex flex-col items-center gap-0.5 transition-colors cursor-pointer',
                            selected
                              ? 'bg-amber-500/20 border-amber-300'
                              : 'bg-black/35 border-white/10 hover:border-amber-500/40',
                          ].join(' ')}
                        >
                          <ClanBadge badgeId={b.id} sizeClass="h-7 w-7" iconClass="h-4 w-4" />
                          <span className="text-[8.5px] font-bold text-neutral-200 truncate w-full text-center">
                            {b.nameFa}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-auto pt-1 flex justify-end">
                  <GameButton type="submit" variant="emerald" size="sm" disabled={isBusy}>
                    <GameIcon name="check" className="h-4 w-4" />
                    <span>ذخیره تغییرات</span>
                  </GameButton>
                </div>
              </form>
            ) : (
              <div className="flex-1 flex flex-col justify-center gap-2 text-xs text-neutral-300 px-2">
                <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                  <span className="text-neutral-400">وضعیت عضویت:</span>
                  <span className="font-black text-amber-100">
                    {clan.isOpen ? 'آزاد (باز)' : 'نیازمند دعوت'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                  <span className="text-neutral-400">حداقل کاپ ورودی:</span>
                  <span className="font-black text-amber-300 game-num">
                    {clan.minTrophies.toLocaleString('fa-IR')}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-neutral-400">شعار کلن:</span>
                  <span className="font-bold text-neutral-200 truncate max-w-[260px]">
                    {clan.description || '—'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
