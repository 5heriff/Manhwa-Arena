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
  LEADER: 'bg-amber-950/90 text-amber-200 border-amber-400/60',
  CO_LEADER: 'bg-violet-950/90 text-violet-200 border-violet-400/55',
  MEMBER: 'bg-slate-900/90 text-slate-300 border-slate-500/40',
};

function getPresenceMeta(status?: UserPresenceStatus) {
  if (status === 'in_match') {
    return { dot: 'bg-amber-400 animate-pulse', label: 'در حال نبرد' };
  }
  if (status === 'online') {
    return { dot: 'bg-emerald-400', label: 'آنلاین' };
  }
  return { dot: 'bg-slate-500', label: 'آفلاین' };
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
      <div
        className="shrink-0 p-3 bg-gradient-to-l from-[#1c1632]/95 via-[#141226]/95 to-[#0f101c]/95 border border-amber-500/35"
        style={{
          clipPath:
            'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)',
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ClanBadge badgeId={clan.badgeId} sizeClass="h-14 w-14 shrink-0" iconClass="h-7 w-7" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-black text-amber-100 truncate game-title-stroke">
                  {clan.name}
                </h2>
                <button
                  type="button"
                  onClick={() => void handleCopyTag()}
                  dir="ltr"
                  className="inline-flex items-center gap-1 rounded border border-violet-400/50 bg-violet-950/90 hover:bg-violet-900/90 px-2 py-0.5 text-[10px] font-mono font-black text-violet-200 transition cursor-pointer"
                  title="کپی تگ کلن"
                >
                  <span>#{clan.tag}</span>
                  <GameIcon name={copiedTag ? 'check' : 'card'} className="h-3 w-3" />
                </button>
                <span
                  className={`text-[9.5px] font-black px-1.5 py-0.5 rounded border ${ROLE_BADGE_CLS[clan.myRole]}`}
                >
                  نقش شما: {CLAN_ROLE_LABELS_FA[clan.myRole]}
                </span>
                <span className="inline-flex items-center gap-1 text-[9.5px] font-bold px-1.5 py-0.5 rounded border border-white/15 bg-black/40 text-neutral-200">
                  <GameIcon name={clan.isOpen ? 'unlock' : 'lock'} className="h-3 w-3" />
                  <span>{clan.isOpen ? 'عضویت آزاد' : 'نیازمند دعوت'}</span>
                </span>
              </div>
              <p className="text-[11px] text-neutral-300/90 truncate mt-1 max-w-[560px]">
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
              <GameIcon name="chat" className="h-4 w-4" />
              <span>باز کردن چت کلن</span>
              {clanUnreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 border border-rose-200 text-[9.5px] font-black text-white flex items-center justify-center game-num">
                  {clanUnreadCount}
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
        <div className="grid grid-cols-5 gap-2 mt-2.5 pt-2.5 border-t border-white/10">
          <div className="rounded-lg bg-black/40 border border-amber-500/25 px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold text-neutral-300 inline-flex items-center gap-1">
              <GameIcon name="trophy" className="h-3.5 w-3.5" />
              مجموع کاپ
            </span>
            <span className="text-xs font-black text-amber-300 game-num">
              {clan.totalTrophies.toLocaleString('fa-IR')}
            </span>
          </div>

          <div className="rounded-lg bg-black/40 border border-violet-400/25 px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold text-neutral-300 inline-flex items-center gap-1">
              <GameIcon name="crown" className="h-3.5 w-3.5" />
              رتبه جهانی
            </span>
            <span className="text-xs font-black text-violet-200 game-num">
              #{clan.globalRank ?? '—'}
            </span>
          </div>

          <div className="rounded-lg bg-black/40 border border-sky-400/25 px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold text-neutral-300 inline-flex items-center gap-1">
              <GameIcon name="users" className="h-3.5 w-3.5" />
              تعداد اعضا
            </span>
            <span className="text-xs font-black text-sky-200 game-num">
              {clan.memberCount}/{clan.maxMembers}
            </span>
          </div>

          <div className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold text-neutral-300 inline-flex items-center gap-1">
              <GameIcon name="shield" className="h-3.5 w-3.5" />
              حداقل کاپ
            </span>
            <span className="text-xs font-black text-slate-200 game-num">
              {clan.minTrophies.toLocaleString('fa-IR')}
            </span>
          </div>

          <div className="rounded-lg bg-black/40 border border-emerald-400/25 px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold text-neutral-300 inline-flex items-center gap-1">
              <GameIcon name="card" className="h-3.5 w-3.5" />
              اهدای هفتگی
            </span>
            <span className="text-xs font-black text-emerald-300 game-num">
              {weeklyTotalDonations.toLocaleString('fa-IR')}
            </span>
          </div>
        </div>
      </div>

      {/* تب‌های پروفایل کلن */}
      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GameButton
            variant={tab === 'members' ? 'gold' : 'stone'}
            size="sm"
            onClick={() => {
              soundManager.playSfx('ui_click');
              setTab('members');
            }}
          >
            <GameIcon name="users" className="h-4 w-4" />
            <span>اعضا و فعالیت</span>
          </GameButton>

          <GameButton
            variant={tab === 'honors' ? 'gold' : 'stone'}
            size="sm"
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
          >
            <GameIcon name="trophy" className="h-4 w-4" />
            <span>افتخارات و تنظیمات</span>
          </GameButton>
        </div>

        <div className="text-[10px] font-bold text-emerald-300/90 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/35 border border-emerald-500/25 game-num">
          <GameIcon name="card" className="h-3.5 w-3.5" />
          <span>
            اهدا امروز شما: {donationState?.donationsToday ?? 0}/{donationState?.dailyLimit ?? 12}
          </span>
        </div>
      </div>

      {/* بدنه تب فعال */}
      {tab === 'members' ? (
        <div className="flex-1 min-h-0 flex flex-col bg-[#11101d]/92 border border-amber-500/25 rounded-xl overflow-hidden">
          <div className="shrink-0 grid grid-cols-12 gap-2 px-3 py-1.5 border-b border-white/10 bg-black/35 text-[10px] font-black text-amber-200/90">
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
                    'grid grid-cols-12 gap-2 items-center px-2.5 py-1.5 rounded-lg border',
                    isSelf
                      ? 'bg-violet-950/35 border-violet-400/40'
                      : 'bg-black/35 border-white/8 hover:border-amber-500/25',
                  ].join(' ')}
                >
                  <div className="col-span-4 flex items-center gap-2 min-w-0">
                    <span className="w-5 text-center text-[10px] font-black text-neutral-400 game-num shrink-0">
                      #{idx + 1}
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
                              <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#3b1f6e,_#120c24)] flex items-center justify-center">
                                <span className="text-[11px] font-black text-amber-200">
                                  {member.username.slice(0, 1)}
                                </span>
                              </div>
                            }
                          />
                        ) : (
                          <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#3b1f6e,_#120c24)] flex items-center justify-center">
                            <span className="text-[11px] font-black text-amber-200">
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
                      <div className="text-[11px] font-black text-amber-50 group-hover:text-amber-300 truncate transition-colors">
                        {member.username}
                        {isSelf && <span className="text-[9px] text-violet-300 mr-1">(شما)</span>}
                      </div>
                      <div className="text-[9px] text-neutral-400">{presence.label}</div>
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

                  <div className="col-span-2 flex items-center justify-center gap-1.5 game-num text-[10.5px] font-black">
                    <span
                      className="px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/30 text-emerald-300"
                      title="اهدای هفتگی"
                    >
                      +{weeklyDonated}
                    </span>
                    <span className="text-neutral-500">/</span>
                    <span
                      className="px-1.5 py-0.5 rounded bg-sky-950/60 border border-sky-500/30 text-sky-200"
                      title="دریافت هفتگی"
                    >
                      {weeklyReceived}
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
        <div className="flex-1 min-h-0 grid grid-cols-12 gap-3 overflow-hidden">
          {/* ستون راست: MVP و قهرمانان تورنمنت کلن */}
          <div className="col-span-6 min-h-0 flex flex-col gap-2.5">
            {/* برترین اهداکننده هفته (MVP کلن) */}
            <div className="shrink-0 p-3 rounded-xl border border-amber-400/40 bg-gradient-to-l from-amber-950/35 to-[#12101f]/95">
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-200 mb-2">
                <GameIcon name="medal_gold" className="h-4 w-4" />
                <span>برترین اهداکننده هفته (MVP کلن)</span>
              </div>
              {topDonor ? (
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    openPlayerProfile(topDonor.userId);
                  }}
                  className="w-full p-2.5 rounded-lg bg-black/40 border border-amber-400/30 hover:border-amber-300 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <GameIcon name="crown" className="h-5 w-5 shrink-0" />
                    <span className="text-sm font-black text-amber-100 truncate">
                      {topDonor.username}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded bg-emerald-950/75 border border-emerald-400/40 text-xs font-black text-emerald-300 game-num">
                    {topDonor.weeklyDonations.toLocaleString('fa-IR')} کارت
                  </span>
                </button>
              ) : (
                <div className="py-3 text-center text-[11px] text-neutral-400">
                  این هفته هنوز اهدای کارتی ثبت نشده است.
                </div>
              )}
            </div>

            {/* قهرمانان تورنمنت کلن */}
            <div className="flex-1 min-h-0 flex flex-col p-3 rounded-xl border border-violet-400/30 bg-[#11101d]/92 overflow-hidden">
              <div className="shrink-0 flex items-center gap-1.5 text-xs font-black text-violet-200 mb-2">
                <GameIcon name="trophy" className="h-4 w-4" />
                <span>قهرمانان تورنمنت کلن ({champions.length})</span>
              </div>
              {champions.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-[11px] text-neutral-400">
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
                      className="w-full p-2 rounded-lg bg-black/35 border border-white/10 hover:border-violet-400/50 flex items-center justify-between gap-2 cursor-pointer transition-colors"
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
                                <div className="h-full w-full bg-[#1b1335] flex items-center justify-center">
                                  <span className="text-[11px] font-black text-amber-200">
                                    {champ.username.slice(0, 1)}
                                  </span>
                                </div>
                              }
                            />
                          ) : (
                            <div className="h-full w-full bg-[#1b1335] flex items-center justify-center">
                              <span className="text-[11px] font-black text-amber-200">
                                {champ.username.slice(0, 1)}
                              </span>
                            </div>
                          )}
                        </AvatarFrame>
                        <div className="min-w-0 text-right">
                          <div className="text-[11px] font-black text-amber-50 truncate">
                            {champ.username}
                          </div>
                          <div className="text-[9px] text-violet-300">
                            {CLAN_ROLE_LABELS_FA[champ.role]}
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-950/75 border border-amber-400/45 text-[10.5px] font-black text-amber-200 game-num">
                        <GameIcon name="trophy" className="h-3.5 w-3.5" />
                        {champ.tournamentChampionships.toLocaleString('fa-IR')}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ستون چپ: تنظیمات کلن (ویرایش فقط برای رهبر) */}
          <div className="col-span-6 min-h-0 flex flex-col p-3 rounded-xl border border-amber-500/25 bg-[#11101d]/92 overflow-hidden">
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
                    className="w-full px-3 py-1.5 rounded-lg bg-[#09080f] border border-amber-500/35 text-xs text-amber-50 resize-none focus:outline-none focus:border-amber-400"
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
                      className="w-full h-8 px-2.5 rounded-lg bg-[#09080f] border border-amber-500/35 text-xs text-amber-200 game-num focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <label className="flex items-center gap-2 h-8 px-2.5 rounded-lg bg-[#09080f] border border-amber-500/25 cursor-pointer">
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
