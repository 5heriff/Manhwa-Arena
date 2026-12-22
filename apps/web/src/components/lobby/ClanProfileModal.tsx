import { useState } from 'react';
import { CLAN_ROLE_LABELS_FA, type ClanRole, type UserPresenceStatus } from '@manhwa-arena/shared';
import { useClanInspectStore } from '../../store/clanInspectStore';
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
  GamePanel,
  LeagueBadge,
  SmoothImage,
} from '../game-ui';

const ROLE_BADGE_CLS: Record<ClanRole, string> = {
  LEADER: 'bg-[#1E1A11] text-[#FDE68A] border-[#E6A83A]/60',
  CO_LEADER: 'bg-[#0F1D2E] text-[#E0F2FE] border-[#38BDF8]/55',
  MEMBER: 'bg-[#181E2B] text-[#96A0B5] border-[#38445C]',
};

function getPresenceMeta(status: UserPresenceStatus) {
  if (status === 'in_match') {
    return { dot: 'bg-amber-400 animate-pulse', label: 'در حال نبرد' };
  }
  if (status === 'online') {
    return { dot: 'bg-emerald-400', label: 'آنلاین' };
  }
  return { dot: 'bg-slate-500', label: 'آفلاین' };
}

export function ClanProfileModal() {
  const isOpen = useClanInspectStore((s) => s.isOpen);
  const profile = useClanInspectStore((s) => s.profile);
  const isLoading = useClanInspectStore((s) => s.isLoading);
  const error = useClanInspectStore((s) => s.error);
  const closeClanProfile = useClanInspectStore((s) => s.closeClanProfile);
  const refreshClanProfile = useClanInspectStore((s) => s.refreshClanProfile);

  const joinClan = useClanStore((s) => s.joinClan);
  const isBusy = useClanStore((s) => s.isBusy);
  const myClanId = useClanStore((s) => s.clan?.id ?? null);
  const setActiveLobbyTab = useGameStore((s) => s.setActiveTab);
  const showToast = useGameStore((s) => s.showToast);

  const [copiedTag, setCopiedTag] = useState(false);

  if (!isOpen) return null;

  const handleCopyTag = async () => {
    if (!profile) return;
    const text = `#${profile.tag}`;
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

  const handleJoin = async () => {
    if (!profile || !profile.viewerMembership.canJoin) return;
    soundManager.playSfx('ui_click');
    const ok = await joinClan(profile.id);
    if (ok) {
      await refreshClanProfile();
    }
  };

  const handleViewMyClan = () => {
    soundManager.playSfx('ui_click');
    closeClanProfile();
    setActiveLobbyTab('clan');
  };

  return (
    <div
      className="ui-backdrop-in absolute inset-0 z-[60] bg-[#090B10]/90 flex items-center justify-center p-3"
      onClick={closeClanProfile}
    >
      <GamePanel
        variant="obsidian"
        chamfer="lg"
        className="ui-modal-pop w-full h-full max-w-[940px] max-h-[515px] flex flex-col"
        contentClassName="flex flex-col h-full min-h-0 p-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* نوار عنوان */}
        <div className="shrink-0 flex items-center justify-between pb-2 mb-2.5 border-b border-[#262F42]">
          <div className="flex items-center gap-2">
            <GameIcon name="shield" className="h-5 w-5 text-[#E6A83A]" />
            <h2 className="font-display text-xl text-[#F1EFEA] pt-0.5 leading-none">
              پروفایل کلن
            </h2>
          </div>

          <GameButton
            variant="stone"
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              closeClanProfile();
            }}
          >
            <GameIcon name="close" className="h-3.5 w-3.5" />
            <span>بستن</span>
          </GameButton>
        </div>

        {isLoading && !profile && (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-amber-200/80 text-xs font-bold">
            <GameIcon name="hourglass" className="h-7 w-7 animate-pulse" />
            <span>در حال دریافت پروفایل کلن...</span>
          </div>
        )}

        {!isLoading && error && (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-rose-300 text-xs font-bold">
            <GameIcon name="ban" className="h-7 w-7" />
            <span>{error}</span>
          </div>
        )}

        {profile && (
          <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
            {/* هدر کلن */}
            <div className="shrink-0 p-3 border border-[#262F42] bg-[#11151E]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ClanBadge badgeId={profile.badgeId} sizeClass="h-14 w-14 shrink-0" iconClass="h-7 w-7" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display text-2xl text-[#F1EFEA] truncate pt-0.5 leading-none">
                        {profile.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => void handleCopyTag()}
                        dir="ltr"
                        className="inline-flex items-center gap-1 border border-[#38BDF8]/50 bg-[#0F1D2E] hover:border-[#38BDF8] px-2 py-0.5 text-[10px] latin-code font-bold text-[#E0F2FE] cursor-pointer transition-colors"
                        title="کپی تگ کلن"
                      >
                        <span>#{profile.tag}</span>
                        <GameIcon name={copiedTag ? 'check' : 'card'} className="h-3 w-3" />
                      </button>
                      <span className="inline-flex items-center gap-1 text-[9.5px] font-bold px-1.5 py-0.5 rounded border border-white/15 bg-black/40 text-neutral-200">
                        <GameIcon
                          name={profile.joinType === 'OPEN' ? 'unlock' : 'lock'}
                          className="h-3 w-3"
                        />
                        <span>{profile.joinType === 'OPEN' ? 'عضویت آزاد' : 'نیازمند دعوت'}</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-300/90 truncate mt-1 max-w-[520px]">
                      {profile.description || 'شعاری برای این کلن ثبت نشده است.'}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {profile.viewerMembership.isMember ? (
                    <GameButton variant="arcane" size="sm" onClick={handleViewMyClan}>
                      <GameIcon name="shield" className="h-4 w-4" />
                      <span>مشاهده</span>
                    </GameButton>
                  ) : profile.viewerMembership.canJoin ? (
                    <GameButton
                      variant="emerald"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void handleJoin()}
                    >
                      <GameIcon name="plus" className="h-4 w-4" />
                      <span>عضویت</span>
                    </GameButton>
                  ) : (
                    <GameButton variant="stone" size="sm" disabled>
                      <GameIcon name="lock" className="h-3.5 w-3.5" />
                      <span>
                        {myClanId
                          ? 'عضو کلن دیگر'
                          : profile.joinType !== 'OPEN'
                            ? 'نیازمند دعوت'
                            : profile.memberCount >= profile.maxMembers
                              ? 'تکمیل ظرفیت'
                              : 'کاپ ناکافی'}
                      </span>
                    </GameButton>
                  )}
                </div>
              </div>

              {/* نوار آمار کلیدی */}
              <div className="grid grid-cols-5 gap-2 mt-2.5 pt-2 border-t border-[#262F42]">
                <div className="bg-[#0D111A] border border-[#262F42] px-2.5 py-1.5 flex items-center justify-between text-[10px]">
                  <span className="text-[#96A0B5] font-medium">کاپ</span>
                  <span className="text-[#FDE68A] font-bold game-num">
                    {profile.totalTrophies.toLocaleString('fa-IR')}
                  </span>
                </div>
                <div className="bg-[#0D111A] border border-[#262F42] px-2.5 py-1.5 flex items-center justify-between text-[10px]">
                  <span className="text-[#96A0B5] font-medium">رتبه جهانی</span>
                  <span className="text-[#38BDF8] font-bold game-num">
                    #{profile.globalRank.toLocaleString('fa-IR')}
                  </span>
                </div>
                <div className="bg-[#0D111A] border border-[#262F42] px-2.5 py-1.5 flex items-center justify-between text-[10px]">
                  <span className="text-[#96A0B5] font-medium">اعضا</span>
                  <span className="text-[#F1EFEA] font-bold game-num">
                    {profile.memberCount.toLocaleString('fa-IR')}/{profile.maxMembers.toLocaleString('fa-IR')}
                  </span>
                </div>
                <div className="bg-[#0D111A] border border-[#262F42] px-2.5 py-1.5 flex items-center justify-between text-[10px]">
                  <span className="text-[#96A0B5] font-medium">حداقل کاپ</span>
                  <span className="text-[#F1EFEA] font-bold game-num">
                    {profile.minTrophies.toLocaleString('fa-IR')}
                  </span>
                </div>
                <div className="bg-[#0D111A] border border-[#262F42] px-2.5 py-1.5 flex items-center justify-between text-[10px]">
                  <span className="text-[#96A0B5] font-medium">اهدا هفتگی</span>
                  <span className="text-[#10B981] font-bold game-num">
                    {profile.weeklyTotalDonations.toLocaleString('fa-IR')}
                  </span>
                </div>
              </div>
            </div>

            {/* بدنه دو ستونه */}
            <div className="flex-1 min-h-0 grid grid-cols-12 gap-2.5 overflow-hidden">
              {/* ستون راست: لیست اعضا */}
              <div className="col-span-8 min-h-0 flex flex-col bg-[#11151E] border border-[#262F42] overflow-hidden">
                <div className="shrink-0 px-3 py-1.5 border-b border-[#262F42] bg-[#0D111A] flex items-center justify-between text-[10px] font-bold text-[#F1EFEA]">
                  <span className="inline-flex items-center gap-1.5">
                    <GameIcon name="users" className="h-3.5 w-3.5 text-[#E6A83A]" />
                    اعضای کلن ({profile.memberCount.toLocaleString('fa-IR')})
                  </span>
                  <span className="text-[#647087]">اهدا / دریافت هفتگی</span>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-1">
                  {profile.members.map((member, idx) => {
                    const presence = getPresenceMeta(member.presenceStatus);
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          openPlayerProfile(member.userId);
                        }}
                        className="w-full px-2.5 py-1.5 bg-[#0D111A] border border-[#262F42] hover:border-[#38445C] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-5 text-center text-[10px] font-black text-neutral-400 game-num shrink-0">
                            #{idx + 1}
                          </span>
                          <div className="relative shrink-0">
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
                                    <div className="h-full w-full bg-[#1a1233] flex items-center justify-center">
                                      <span className="text-[11px] font-black text-amber-200">
                                        {member.username.slice(0, 1)}
                                      </span>
                                    </div>
                                  }
                                />
                              ) : (
                                <div className="h-full w-full bg-[#1a1233] flex items-center justify-center">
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
                          </div>
                          <div className="min-w-0 text-right">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-black text-amber-50 truncate">
                                {member.username}
                              </span>
                              <span
                                className={`text-[8.5px] font-black px-1 rounded border shrink-0 ${ROLE_BADGE_CLS[member.role]}`}
                              >
                                {CLAN_ROLE_LABELS_FA[member.role]}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <LeagueBadge trophies={member.trophies} compact />
                              <span className="text-[10px] font-bold text-amber-300 game-num inline-flex items-center gap-0.5">
                                <GameIcon name="trophy" className="h-3 w-3" />
                                {member.trophies.toLocaleString('fa-IR')}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-1 game-num text-[10px] font-black">
                          <span className="px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/30 text-emerald-300">
                            +{member.weeklyDonated}
                          </span>
                          <span className="text-neutral-500">/</span>
                          <span className="px-1.5 py-0.5 rounded bg-sky-950/60 border border-sky-500/30 text-sky-200">
                            {member.weeklyReceived}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ستون چپ: MVP و قهرمانان کلن */}
              <div className="col-span-4 min-h-0 flex flex-col gap-2">
                <div className="shrink-0 p-2.5 border border-[#E6A83A]/45 bg-[#191610]">
                  <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#FDE68A] mb-1.5">
                    <GameIcon name="medal_gold" className="h-4 w-4 text-[#E6A83A]" />
                    <span>برترین اهداکننده هفته</span>
                  </div>
                  {profile.topDonor ? (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-[#F1EFEA] truncate">
                        {profile.topDonor.username}
                      </span>
                      <span className="font-bold text-[#10B981] game-num shrink-0">
                        {profile.topDonor.weeklyDonations.toLocaleString('fa-IR')} کارت
                      </span>
                    </div>
                  ) : (
                    <div className="text-[10px] text-[#647087]">هنوز اهدایی ثبت نشده است.</div>
                  )}
                </div>

                <div className="flex-1 min-h-0 flex flex-col p-2.5 border border-[#262F42] bg-[#11151E] overflow-hidden">
                  <div className="shrink-0 flex items-center gap-1.5 text-[10.5px] font-bold text-[#38BDF8] mb-1.5">
                    <GameIcon name="trophy" className="h-4 w-4 text-[#E6A83A]" />
                    <span>قهرمانان تورنمنت ({profile.champions.length.toLocaleString('fa-IR')})</span>
                  </div>
                  {profile.champions.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-[10px] text-[#647087] text-center">
                      قهرمان تورنمنتی ثبت نشده است.
                    </div>
                  ) : (
                    <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pl-0.5">
                      {profile.champions.map((champ) => (
                        <div
                          key={champ.userId}
                          className="px-2 py-1.5 bg-[#0D111A] border border-[#262F42] flex items-center justify-between gap-2 text-[10.5px]"
                        >
                          <span className="font-bold text-[#F1EFEA] truncate">
                            {champ.username}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#FDE68A] font-bold game-num shrink-0">
                            <GameIcon name="trophy" className="h-3 w-3 text-[#E6A83A]" />
                            {champ.tournamentChampionships.toLocaleString('fa-IR')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </GamePanel>
    </div>
  );
}
