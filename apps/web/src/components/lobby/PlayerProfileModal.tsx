import { useEffect, useMemo, useState } from 'react';
import { ProfileModalErrorBoundary } from './ProfileModalErrorBoundary';
import {
  CHARACTERS_CATALOG,
  CHARACTER_BY_ID,
  CLAN_ROLE_LABELS_FA,
  PROFILE_BIO_MAX_LEN,
  getLeagueForTrophies,
  type CosmeticsStateDTO,
  type RarityId,
} from '@manhwa-arena/shared';
import { api } from '../../lib/api';
import { emitFriendChallengeSend } from '../../hooks/useSocket';
import { useChatDrawerStore } from '../../store/chatDrawerStore';
import { openClanProfile } from '../../store/clanInspectStore';
import { useDmStore } from '../../store/dmStore';
import { useGameStore } from '../../store/gameStore';
import { useProfileInspectStore } from '../../store/profileInspectStore';
import { getCharacterPortraitUrl, getCharacterStandUrl } from '../../utils/assets';
import { toFaDigits } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import {
  ArenaThemeOverlay,
  AvatarFrame,
  BannerBackground,
  ChatStylePreview,
  ClanBadge,
  GameButton,
  GameIcon,
  LeagueEmblem,
  PlayerTitleBadge,
  ProfileBadgeChip,
  ShowcaseAuraBackground,
  SmoothImage,
  getProfileSkinClass,
  getShowcaseAuraAtmosphere,
} from '../game-ui';
import { FinisherVfxOverlay } from '../arena/FinisherVfxOverlay';

const RARITY_STYLES: Record<
  RarityId,
  { border: string; glow: string; badgeBg: string; labelFa: string }
> = {
  common: {
    border: 'border-slate-400/50',
    glow: 'from-slate-500/20 via-slate-900/40 to-[#090910]',
    badgeBg: 'bg-slate-600/80 text-slate-100',
    labelFa: 'معمولی',
  },
  rare: {
    border: 'border-sky-400/70',
    glow: 'from-sky-500/25 via-indigo-950/50 to-[#090910]',
    badgeBg: 'bg-sky-600/90 text-sky-50',
    labelFa: 'نادر',
  },
  epic: {
    border: 'border-fuchsia-400/80',
    glow: 'from-fuchsia-500/30 via-purple-950/60 to-[#090910]',
    badgeBg: 'bg-fuchsia-600/90 text-fuchsia-50',
    labelFa: 'حماسی',
  },
  legendary: {
    border: 'border-amber-400/90',
    glow: 'from-amber-400/35 via-amber-950/50 to-[#090910]',
    badgeBg: 'bg-amber-500/90 text-amber-950',
    labelFa: 'افسانه‌ای',
  },
};

function getPresenceMeta(status: 'online' | 'in_match' | 'offline') {
  if (status === 'in_match') {
    return { dot: 'bg-amber-400 animate-pulse', text: 'در حال نبرد', textClass: 'text-amber-300' };
  }
  if (status === 'online') {
    return { dot: 'bg-emerald-400', text: 'آنلاین', textClass: 'text-emerald-300' };
  }
  return { dot: 'bg-slate-500', text: 'آفلاین', textClass: 'text-slate-400' };
}

function formatJoinDate(iso?: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
}

function safeFaNum(value: unknown, fallback = 0): string {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return num.toLocaleString('fa-IR');
}

export function PlayerProfileModal() {
  const isOpen = useProfileInspectStore((s) => s.isOpen);
  const profile = useProfileInspectStore((s) => s.profile);
  const isLoading = useProfileInspectStore((s) => s.isLoading);
  const isSaving = useProfileInspectStore((s) => s.isSaving);
  const isInvitingClan = useProfileInspectStore((s) => s.isInvitingClan);
  const isFriendBusy = useProfileInspectStore((s) => s.isFriendBusy);
  const error = useProfileInspectStore((s) => s.error);
  const closePlayerProfile = useProfileInspectStore((s) => s.closePlayerProfile);
  const refreshCurrentProfile = useProfileInspectStore((s) => s.refreshCurrentProfile);
  const saveOwnProfile = useProfileInspectStore((s) => s.saveOwnProfile);
  const sendClanInviteToCurrent = useProfileInspectStore((s) => s.sendClanInviteToCurrent);
  const sendFriendRequestToCurrent = useProfileInspectStore((s) => s.sendFriendRequestToCurrent);
  const acceptFriendRequestFromCurrent = useProfileInspectStore(
    (s) => s.acceptFriendRequestFromCurrent,
  );

  const token = useGameStore((s) => s.token);
  const myProfile = useGameStore((s) => s.profile);
  const showToast = useGameStore((s) => s.showToast);

  const [editMode, setEditMode] = useState(false);
  const [editTab, setEditTab] = useState<'avatar' | 'showcase' | 'frame' | 'customize'>('avatar');
  const [draftBio, setDraftBio] = useState('');
  const [draftAvatarHeroId, setDraftAvatarHeroId] = useState<string>('');
  const [draftShowcaseHeroId, setDraftShowcaseHeroId] = useState<string>('');
  const [draftFrameId, setDraftFrameId] = useState<string>('frame_default');
  const [draftBannerId, setDraftBannerId] = useState<string>('banner_default');
  const [draftTitleId, setDraftTitleId] = useState<string>('title_rookie');
  const [draftChatStyleId, setDraftChatStyleId] = useState<string>('chat_default');
  const [draftFinisherVfxId, setDraftFinisherVfxId] = useState<string>('vfx_default');
  const [finisherPreviewKey, setFinisherPreviewKey] = useState<number>(0);
  const [showFinisherPreview, setShowFinisherPreview] = useState(false);
  const [draftArenaThemeId, setDraftArenaThemeId] = useState<string>('theme_default');
  const [draftCollectorAvatarId, setDraftCollectorAvatarId] = useState<string | null>(null);
  const [draftShowcaseAuraId, setDraftShowcaseAuraId] = useState<string>('aura_default');
  const [draftProfileSkinId, setDraftProfileSkinId] = useState<string>('skin_default');
  const [draftEquippedBadges, setDraftEquippedBadges] = useState<string[]>([]);
  const [cosmetics, setCosmetics] = useState<CosmeticsStateDTO | null>(null);
  const [copiedTag, setCopiedTag] = useState(false);

  useEffect(() => {
    setEditMode(false);
    setCopiedTag(false);
  }, [profile?.userId, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        soundManager.playSfx('ui_click');
        closePlayerProfile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closePlayerProfile]);

  useEffect(() => {
    if (!editMode || !token || !profile?.isSelf) return;
    let active = true;
    void api
      .getCosmetics(token)
      .then((res) => {
        if (active) setCosmetics(res.cosmetics);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [editMode, token, profile?.isSelf]);

  const unlockedFrames = useMemo(() => {
    if (!cosmetics || !Array.isArray(cosmetics.frames)) return [];
    return cosmetics.frames.filter((f) => f.owned || f.unlockedByDefault);
  }, [cosmetics]);

  const ownedHeroes = useMemo(() => {
    const chars = myProfile?.characters ?? [];
    return chars
      .map((uc) => {
        const def = CHARACTER_BY_ID.get(uc.characterId);
        if (!def) return null;
        return { ...uc, def };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [myProfile?.characters]);

  if (!isOpen) return null;

  const openEditMode = () => {
    if (!profile?.isSelf) return;
    soundManager.playSfx('ui_click');
    setDraftBio(profile.bio ?? '');
    setDraftAvatarHeroId(profile.avatarHeroId ?? '');
    setDraftShowcaseHeroId(profile.showcaseHeroId ?? '');
    setDraftFrameId(profile.avatarFrameId || 'frame_default');
    setDraftBannerId(profile.bannerId || 'banner_default');
    setDraftTitleId(profile.titleId || 'title_rookie');
    setDraftChatStyleId(profile.chatStyleId || 'chat_default');
    setDraftFinisherVfxId(profile.finisherVfxId || 'vfx_default');
    setDraftArenaThemeId(profile.arenaThemeId || 'theme_default');
    setDraftCollectorAvatarId(profile.collectorAvatarId ?? null);
    setDraftShowcaseAuraId(profile.showcaseAuraId || 'aura_default');
    setDraftProfileSkinId(profile.profileSkinId || 'skin_default');
    setDraftEquippedBadges(Array.isArray(profile.equippedBadges) ? profile.equippedBadges : []);
    setEditTab('avatar');
    setEditMode(true);
  };

  const handleSave = async () => {
    soundManager.playSfx('ui_click');
    const ok = await saveOwnProfile({
      bio: draftBio.trim() || null,
      avatarHeroId: draftAvatarHeroId || null,
      showcaseHeroId: draftShowcaseHeroId || null,
      avatarFrameId: draftFrameId,
      bannerId: draftBannerId,
      titleId: draftTitleId,
      chatStyleId: draftChatStyleId,
      finisherVfxId: draftFinisherVfxId,
      arenaThemeId: draftArenaThemeId,
      collectorAvatarId: draftCollectorAvatarId,
      showcaseAuraId: draftShowcaseAuraId,
      profileSkinId: draftProfileSkinId,
      equippedBadges: draftEquippedBadges.slice(0, 3),
    });
    if (ok) {
      setEditMode(false);
    }
  };

  const handleCopyTag = async () => {
    if (!profile?.playerTag) return;
    const text = `${profile.username}#${profile.playerTag}`;
    soundManager.playSfx('ui_click');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTag(true);
      showToast('نام و تگ بازیکن کپی شد', 'success');
      window.setTimeout(() => setCopiedTag(false), 1800);
    } catch {
      showToast(`نام و تگ بازیکن: ${text}`, 'info');
    }
  };

  const handleFriendlyChallenge = async () => {
    if (!profile || profile.isSelf) return;
    soundManager.playSfx('ui_click');
    const res = await emitFriendChallengeSend(profile.userId);
    if (!res.ok) {
      showToast(res.error ?? 'ارسال چالش دوستانه ناموفق بود.', 'error');
    } else {
      closePlayerProfile();
    }
  };

  const safeDeckHeroes = Array.isArray(profile?.deckHeroes) ? profile.deckHeroes : [];
  const safeEquippedBadges = Array.isArray(profile?.equippedBadges)
    ? profile.equippedBadges.filter((badgeId): badgeId is string => typeof badgeId === 'string' && badgeId.length > 0)
    : [];
  const safeTrophies =
    typeof profile?.trophies === 'number' && Number.isFinite(profile.trophies) ? profile.trophies : 0;
  const safePeakTrophies =
    typeof profile?.peakTrophies === 'number' && Number.isFinite(profile.peakTrophies)
      ? profile.peakTrophies
      : safeTrophies;
  const safeLeague = profile?.league ?? getLeagueForTrophies(safeTrophies);
  const safeClanRoleLabel = profile?.clanRole ? (CLAN_ROLE_LABELS_FA[profile.clanRole] ?? '') : '';

  const showcaseHeroDef = profile?.showcaseHeroId
    ? CHARACTER_BY_ID.get(profile.showcaseHeroId)
    : undefined;
  const showcaseRarity: RarityId =
    showcaseHeroDef?.rarity && RARITY_STYLES[showcaseHeroDef.rarity]
      ? showcaseHeroDef.rarity
      : 'common';
  const showcaseStyle = RARITY_STYLES[showcaseRarity] ?? RARITY_STYLES.common;
  const showcaseDeckInfo = safeDeckHeroes.find((h) => h?.heroId === profile?.showcaseHeroId);
  const presence = profile ? getPresenceMeta(profile.presenceStatus ?? 'offline') : null;
  const activeSkinId = editMode ? draftProfileSkinId : profile?.profileSkinId;
  const showcaseAtmosphere = getShowcaseAuraAtmosphere(profile?.showcaseAuraId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="پرونده بازیکن"
      className="ui-backdrop-in absolute inset-0 z-[70] bg-[#090B10]/90 flex items-center justify-center p-3"
      onClick={closePlayerProfile}
    >
      <div
        className={`ui-modal-pop relative w-full h-full max-w-[960px] max-h-[520px] flex flex-col rounded-xl select-none profile-skin-metallic-sheen ${getProfileSkinClass(activeSkinId)}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative z-10 flex flex-col h-full min-h-0 p-2.5">
        {/* نوار عنوان و بستن */}
        <div
          className="shrink-0 flex items-center justify-between pb-1.5 mb-1.5 border-b"
          style={{ borderColor: 'var(--skin-divider, rgba(56,68,92,0.75))' }}
        >
          <div className="flex items-center gap-2">
            <GameIcon name="crown" className="h-5 w-5 text-[#E6A83A]" />
            <h2
              className="font-display text-lg pt-0.5 leading-none"
              style={{ color: 'var(--skin-accent, #F1EFEA)' }}
            >
              {editMode ? 'ویرایش پروفایل بازیکن' : 'پرونده بازیکن'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {editMode && (
              <>
                <GameButton
                  variant="gold"
                  size="xs"
                  disabled={isSaving}
                  onClick={() => void handleSave()}
                >
                  <GameIcon name="check" className="h-3.5 w-3.5" />
                  <span>{isSaving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}</span>
                </GameButton>
                <GameButton
                  variant="stone"
                  size="xs"
                  disabled={isSaving}
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setEditMode(false);
                  }}
                >
                  انصراف
                </GameButton>
              </>
            )}
            <GameButton
              variant="stone"
              size="xs"
              onClick={() => {
                soundManager.playSfx('ui_click');
                closePlayerProfile();
              }}
              aria-label="بستن پروفایل"
            >
              <GameIcon name="close" className="h-3.5 w-3.5" />
              <span>بستن</span>
            </GameButton>
          </div>
        </div>

        <ProfileModalErrorBoundary
          resetKey={`${profile?.userId ?? 'none'}-${editMode ? 'edit' : 'view'}-${error ?? ''}`}
          onRetry={() => void refreshCurrentProfile()}
          onClose={() => {
            soundManager.playSfx('ui_click');
            closePlayerProfile();
          }}
        >
        {/* وضعیت بارگذاری یا خطا */}
        {isLoading && !profile && (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-amber-200/90 text-xs font-bold">
            <div className="h-9 w-9 rounded-full border-[3px] border-amber-400/25 border-t-amber-300 animate-spin" />
            <span>در حال دریافت اطلاعات بازیکن...</span>
            <span className="text-[11px] font-medium text-slate-400">لطفاً چند لحظه صبر کنید.</span>
          </div>
        )}

        {!isLoading && (error || !profile) && (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-4">
            <GameIcon name="ban" className="h-8 w-8 text-rose-400" />
            <div className="space-y-1">
              <div className="text-sm font-black text-rose-200">
                بارگذاری پروفایل ناموفق بود
              </div>
              <div className="text-xs font-bold text-rose-300/90">
                {error ?? 'اطلاعات پروفایل از سرور در دسترس نیست.'}
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <GameButton
                variant="gold"
                size="sm"
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  void refreshCurrentProfile();
                }}
              >
                تلاش مجدد
              </GameButton>
              <GameButton
                variant="stone"
                size="sm"
                onClick={() => {
                  soundManager.playSfx('ui_click');
                  closePlayerProfile();
                }}
              >
                بستن
              </GameButton>
            </div>
          </div>
        )}

        {/* محتوای اصلی پروفایل */}
        {profile && !editMode && (
          <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
            {/* هدر هویتی AAA (راست: آواتار و ۳ ردیف شفاف هویتی | چپ: پایگاه نشان بزرگ لیگ و کاپ زنده) */}
            <div
              className="system-corners relative shrink-0 overflow-hidden flex items-center justify-between gap-4 rounded-xl border px-4 py-2.5"
              style={{
                borderColor: 'var(--skin-card-border, rgba(56,68,92,0.85))',
                boxShadow: 'inset 0 0 22px var(--skin-glow, rgba(0,0,0,0.28))',
                ['--corner-color' as string]: 'rgba(230, 168, 58, 0.45)',
              }}
            >
              <BannerBackground bannerId={profile.bannerId} />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[1]"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(9,11,16,0.88) 0%, rgba(9,11,16,0.52) 48%, rgba(9,11,16,0.82) 100%)',
                }}
              />

              {/* سمت راست: آواتار بزرگ + ۳ ردیف منظم هویت */}
              <div className="relative z-10 flex items-center gap-3.5 min-w-0 flex-1">
                <div className="relative shrink-0">
                  <div className="relative z-10">
                    <AvatarFrame
                      frameId={profile.avatarFrameId}
                      collectorAvatarId={profile.collectorAvatarId}
                      sizeClass="h-16 w-16"
                    >
                      {profile.avatarHeroId ? (
                        <SmoothImage
                          src={getCharacterPortraitUrl(profile.avatarHeroId)}
                          alt={profile.username}
                          className="h-full w-full object-cover object-top"
                          fallback={
                            <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                              <GameIcon name="crown" className="h-7 w-7 text-[#E6A83A]" />
                            </div>
                          }
                        />
                      ) : (
                        <div className="h-full w-full bg-[#181E2B] flex items-center justify-center">
                          <GameIcon name="crown" className="h-7 w-7 text-[#E6A83A]" />
                        </div>
                      )}
                    </AvatarFrame>
                  </div>
                  {presence && (
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 z-40 h-3.5 w-3.5 rounded-full ring-2 ring-[#090B10] ${presence.dot}`}
                      title={presence.text}
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                  {/* ردیف ۱: نام بازیکن + تگ کد بازیکن + نشان و نام کلن هم‌ارتفاع (h-[24px]) */}
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span className="font-display text-xl text-[#F1EFEA] truncate max-w-[230px] leading-none pt-0.5">
                      {profile.username}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyTag()}
                      dir="ltr"
                      className="inline-flex items-center gap-1 h-[24px] bg-[#0B0F18]/85 border border-[#38445C] hover:border-[#E6A83A] text-[#CBD5E1] hover:text-[#FDE68A] text-[10px] latin-code font-semibold px-2 rounded transition-colors cursor-pointer shrink-0"
                      title="کپی کد بازیکن"
                    >
                      <span>#{profile.playerTag}</span>
                      <GameIcon name={copiedTag ? 'check' : 'card'} className="h-2.5 w-2.5 text-[#96A0B5]" />
                    </button>
                    {profile.clanName && profile.clanTag && profile.clanId ? (
                      <button
                        type="button"
                        onClick={() => {
                          soundManager.playSfx('ui_click');
                          const clanId = profile.clanId!;
                          closePlayerProfile();
                          openClanProfile(clanId);
                        }}
                        className="inline-flex items-center gap-1.5 h-[24px] bg-[#0D111A]/90 hover:bg-[#181E2B] border border-[#38445C] hover:border-[#E6A83A]/70 px-2 rounded text-[10.5px] text-[#F1EFEA] cursor-pointer transition-colors shrink-0"
                        title="مشاهده پروفایل کلن"
                      >
                        <ClanBadge badgeId={profile.clanBadgeId ?? 'badge_shadow'} sizeClass="h-4 w-4" />
                        <span className="font-bold leading-none">{profile.clanName}</span>
                        <span className="text-[9.5px] text-[#96A0B5] latin-code leading-none">
                          [{profile.clanTag}]
                        </span>
                        {safeClanRoleLabel && (
                          <span className="text-[9px] text-[#E6A83A] font-semibold leading-none">
                            • {safeClanRoleLabel}
                          </span>
                        )}
                      </button>
                    ) : (
                      <span className="inline-flex items-center h-[24px] text-[10px] text-[#647087] font-semibold">
                        بدون کلن
                      </span>
                    )}
                  </div>

                  {/* ردیف ۲: لقب کلکسیونی + پین‌های افتخار */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <PlayerTitleBadge titleId={profile.titleId} compact />
                    {safeEquippedBadges.length > 0 && (
                      <>
                        <span aria-hidden="true" className="h-3.5 w-px bg-[#38445C]/75 shrink-0" />
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {safeEquippedBadges.slice(0, 3).map((badgeId) => (
                            <ProfileBadgeChip key={badgeId} badgeId={badgeId} compact />
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  {/* ردیف ۳: بیوگرافی کوتاه */}
                  {profile.bio && (
                    <p className="text-[11px] text-[#CBD5E1] truncate max-w-[460px] leading-snug">
                      {profile.bio}
                    </p>
                  )}
                </div>
              </div>

              {/* سمت چپ بنر: نشان آزاد لیگ با هاله نوری + کاپ زنده + تاریخ عضویت آرام در پایین-چپ */}
              <div
                className="relative z-10 shrink-0 flex flex-col items-center justify-center min-w-[96px] pl-1"
                title={safeLeague.nameFa}
              >
                <LeagueEmblem
                  leagueId={safeLeague.id}
                  icon={safeLeague.icon}
                  size="lg"
                />
                <div className="mt-1 flex items-center gap-1">
                  <GameIcon name="trophy" className="h-3.5 w-3.5 text-[#E6A83A]" />
                  <span className="text-sm game-num-lg text-[#FDE68A] leading-none">
                    {safeFaNum(safeTrophies)}
                  </span>
                </div>
                <span className="mt-1 text-[9.5px] text-[#96A0B5]/85 font-medium whitespace-nowrap leading-none">
                  عضویت: {formatJoinDate(profile.createdAt)}
                </span>
              </div>
            </div>

            {/* چیدمان دو ستونه افقی (راست: صحنه عمودی قهرمان محبوب نزدیک 4:5 | چپ: آمار و تیم فعال) */}
            <div className="flex-1 min-h-0 grid grid-cols-12 gap-3 overflow-hidden">
              {/* ستون راست: کادر صحنه‌ای عمودی قهرمان محبوب (~4:5) با ترکیب سینمایی ۵ لایه */}
              <div className="col-span-4 min-h-0 flex items-stretch justify-center">
                <div
                  className={`relative w-full h-full min-h-0 rounded-xl border ${showcaseStyle.border} overflow-hidden flex items-end justify-center`}
                  style={{
                    boxShadow: `0 12px 30px rgba(0,0,0,0.65), inset 0 0 24px var(--skin-glow, rgba(0,0,0,0.3))`,
                  }}
                >
                  {/* لایه ۱: پس‌زمینه هاله با عمق میدان بسیار ملایم و وینیِت لبه */}
                  <ShowcaseAuraBackground
                    auraId={profile.showcaseAuraId}
                    cinematic
                    className="rounded-xl"
                  />

                  <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1 rounded-md bg-black/80 border border-white/15 px-2 py-0.5 text-[10px] font-black text-amber-100">
                    <GameIcon name="star" className="h-3 w-3" />
                    <span>قهرمان محبوب</span>
                  </div>

                  {showcaseHeroDef ? (
                    <>
                      {/* لایه ۲: سایه تماس واقعی روی زمین زیر کفش‌های قهرمان */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[8%] z-[2] w-[58%] h-[10%] rounded-full blur-[7px]"
                        style={{
                          background: `radial-gradient(ellipse at center, ${showcaseAtmosphere.groundShadowColor} 0%, transparent 72%)`,
                        }}
                      />

                      {/* لایه ۳ و ۴: مقیاس بزرگ و تراز از پایین + نورپردازی محیطی (Ambient Rim-Light) هماهنگ با هاله */}
                      <div
                        className="relative z-[3] h-[84%] w-full flex items-end justify-center pb-[5%] pointer-events-none"
                        style={{ filter: showcaseAtmosphere.rimLightFilter }}
                      >
                        <SmoothImage
                          src={getCharacterStandUrl(showcaseHeroDef.id)}
                          alt={showcaseHeroDef.nameFa}
                          className="h-full w-full object-contain object-bottom"
                          wrapperClassName="h-full w-full flex items-end justify-center"
                          fallback={
                            <div className="flex flex-col items-center justify-center h-full gap-2 text-amber-200/70">
                              <GameIcon name="crown" className="h-10 w-10" />
                              <span className="text-xs font-bold">{showcaseHeroDef.nameFa}</span>
                            </div>
                          }
                        />
                      </div>

                      {/* لایه ۵: مه/اتمسفر جلویی روی مچ پای قهرمان برای یکپارچگی با صحنه */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[28%] z-[4]"
                        style={{
                          background: `linear-gradient(to top, ${showcaseAtmosphere.fogColor} 0%, ${showcaseAtmosphere.fogColor.replace(/[\d.]+\)$/, '0.45)')} 48%, transparent 100%)`,
                        }}
                      />

                      <div className="absolute inset-x-0 bottom-0 z-[5] px-3 py-2 flex items-end justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-black text-amber-50 game-title-stroke truncate">
                            {showcaseHeroDef.nameFa}
                          </div>
                          <span
                            className={`inline-block mt-0.5 rounded px-1.5 py-[1px] text-[9px] font-black ${showcaseStyle.badgeBg}`}
                          >
                            {CHARACTERS_CATALOG.rarities[showcaseHeroDef.rarity]?.nameFa ?? showcaseStyle.labelFa}
                          </span>
                        </div>
                        {showcaseDeckInfo && (
                          <span className="text-[11px] game-num text-amber-300 bg-black/65 border border-amber-400/45 rounded px-1.5 py-0.5 shrink-0">
                            سطح {safeFaNum(showcaseDeckInfo.level, 1)}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="relative z-10 m-auto text-xs text-slate-400 font-bold">
                      قهرمانی انتخاب نشده
                    </div>
                  )}
                </div>
              </div>

              {/* ستون چپ: نوار رکورد کاپ و اکشن‌ها، آمار حرفه‌ای و تیم فعال نبرد */}
              <div className="col-span-8 min-h-0 flex flex-col gap-2 overflow-hidden pr-0.5">
                {/* نوار متوازن رکورد تاریخی کاپ + دکمه‌های اکشن (بدون تکرار متن رنک) */}
                <div
                  className="shrink-0 rounded-lg border px-3 py-2 flex items-center justify-between gap-3 flex-wrap"
                  style={{
                    background: `linear-gradient(135deg, var(--skin-card-bg, rgba(17,21,30,0.94)), rgba(9,11,16,0.9))`,
                    borderColor: 'var(--skin-card-border, rgba(56,68,92,0.75))',
                    boxShadow: 'inset 0 0 14px var(--skin-glow, transparent)',
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="h-8 w-8 bg-[#090B10] border border-[#E6A83A]/45 flex items-center justify-center shrink-0">
                      <GameIcon name="crown" className="h-4 w-4 text-[#E6A83A]" />
                    </span>
                    <div className="leading-tight">
                      <div className="text-[10px] font-bold text-[#96A0B5]">بیشترین کاپ تاریخ</div>
                      <div className="text-base game-num-lg text-[#FDE68A] leading-tight mt-0.5">
                        {safeFaNum(safePeakTrophies)}
                      </div>
                    </div>
                  </div>

                  {/* دکمه‌های اکشن بازیکن */}
                  <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                    {profile.isSelf ? (
                      <GameButton variant="gold" size="sm" onClick={openEditMode}>
                        <GameIcon name="sparkle" className="h-3.5 w-3.5" />
                        <span>ویرایش پروفایل</span>
                      </GameButton>
                    ) : (
                      <>
                        {profile.friendshipStatus === 'none' && (
                          <GameButton
                            variant="emerald"
                            size="sm"
                            disabled={isFriendBusy}
                            onClick={() => void sendFriendRequestToCurrent()}
                          >
                            <GameIcon name="plus" className="h-3.5 w-3.5" />
                            <span>افزودن به دوستان</span>
                          </GameButton>
                        )}
                        {profile.friendshipStatus === 'outgoing_pending' && (
                          <GameButton variant="stone" size="sm" disabled>
                            <GameIcon name="hourglass" className="h-3.5 w-3.5" />
                            <span>درخواست ارسال شد</span>
                          </GameButton>
                        )}
                        {profile.friendshipStatus === 'incoming_pending' && (
                          <GameButton
                            variant="emerald"
                            size="sm"
                            disabled={isFriendBusy}
                            onClick={() => void acceptFriendRequestFromCurrent()}
                          >
                            <GameIcon name="check" className="h-3.5 w-3.5" />
                            <span>پذیرش دوستی</span>
                          </GameButton>
                        )}
                        {profile.friendshipStatus === 'friends' && (
                          <>
                            <GameButton
                              variant="arcane"
                              size="sm"
                              onClick={() => {
                                soundManager.playSfx('ui_click');
                                useDmStore.getState().setActiveFriendId(profile.userId);
                                useChatDrawerStore.getState().openToTab('friends');
                                useProfileInspectStore.getState().closePlayerProfile();
                              }}
                            >
                              <GameIcon name="chat" className="h-3.5 w-3.5" />
                              <span>پیام</span>
                            </GameButton>
                            <GameButton
                              variant="crimson"
                              size="sm"
                              onClick={handleFriendlyChallenge}
                            >
                              <GameIcon name="swords" className="h-3.5 w-3.5" />
                              <span>نبرد دوستانه</span>
                            </GameButton>
                          </>
                        )}

                        {profile.canInviteToClan && (
                          <GameButton
                            variant={profile.hasPendingClanInvite ? 'stone' : 'arcane'}
                            size="sm"
                            disabled={isInvitingClan || Boolean(profile.hasPendingClanInvite)}
                            onClick={() => void sendClanInviteToCurrent()}
                          >
                            <GameIcon
                              name={profile.hasPendingClanInvite ? 'check' : 'users'}
                              className="h-3.5 w-3.5"
                            />
                            <span>
                              {profile.hasPendingClanInvite ? 'دعوت شده به کلن' : 'دعوت به کلن'}
                            </span>
                          </GameButton>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* شبکه متقارن آمار حرفه‌ای (۳ ردیف × ۲ ستون با ارتفاع یکنواخت) */}
                <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-3 gap-2">
                  <StatCard
                    icon="swords"
                    label="برد / باخت و نرخ برد"
                    value={`${safeFaNum(profile.wins)} / ${safeFaNum(profile.losses)}`}
                    sub={`نرخ برد: ${safeFaNum(profile.winRate)}٪`}
                  />
                  <StatCard
                    icon="flame"
                    label="بهترین نوار برد رقابتی"
                    value={safeFaNum(profile.bestWinStreak)}
                    sub="برد متوالی"
                  />
                  <StatCard
                    icon="tower"
                    label="بالاترین طبقه برج چالش"
                    value={`طبقه ${safeFaNum(profile.highestPveStage)}`}
                    sub="بیشترین پیشروی"
                  />
                  <StatCard
                    icon="trophy"
                    label="رکورد تورنمنت هفتگی"
                    value={`${safeFaNum(profile.tournamentBestWins)} برد`}
                    sub={`قهرمانی ۶-برده: ${safeFaNum(profile.tournamentChampionships)}`}
                  />
                  <StatCard
                    icon="gift"
                    label="اهدای کلنی این هفته"
                    value={safeFaNum(profile.totalClanDonations)}
                    sub="کارت اهدایی"
                  />
                  <StatCard
                    icon="medal_gold"
                    label="تعداد قهرمانی تورنمنت"
                    value={safeFaNum(profile.tournamentChampionships)}
                    sub="دور کامل ۶ برد"
                  />
                </div>

                {/* تیم فعال نبرد */}
                <div
                  className="shrink-0 rounded-lg border px-2 py-1.5"
                  style={{
                    backgroundColor: 'var(--skin-card-bg, rgba(17,15,31,0.9))',
                    borderColor: 'var(--skin-card-border, rgba(217,175,92,0.25))',
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className="text-[10px] font-black flex items-center gap-1"
                      style={{ color: 'var(--skin-accent, #fde68a)' }}
                    >
                      <GameIcon name="swords" className="h-3.5 w-3.5" />
                      <span>تیم فعال نبرد</span>
                    </span>
                    <span className="text-[9px] text-slate-400 font-bold">
                      {safeFaNum(safeDeckHeroes.length)} قهرمان
                    </span>
                  </div>
                  <div
                    className={`grid gap-2 ${
                      safeDeckHeroes.length > 3 ? 'grid-cols-5' : 'grid-cols-3'
                    }`}
                  >
                    {safeDeckHeroes.length === 0 ? (
                      <div className="col-span-3 py-2 text-center text-[10px] font-bold text-slate-400">
                        تیم فعالی ثبت نشده است.
                      </div>
                    ) : (
                      safeDeckHeroes.map((hero, idx) => {
                        if (!hero?.heroId) return null;
                        const def = CHARACTER_BY_ID.get(hero.heroId);
                        const st = RARITY_STYLES[hero.rarity] ?? RARITY_STYLES.common;
                        const isCompact = safeDeckHeroes.length > 3;
                        return (
                          <div
                            key={`${hero.heroId}-${idx}`}
                            className={`relative rounded-lg border ${st.border} bg-[#090910]/90 overflow-hidden flex items-center ${
                              isCompact ? 'h-[48px] gap-1.5 pl-1.5' : 'h-[54px] gap-2 pl-2'
                            }`}
                            title={def?.nameFa ?? hero.heroId}
                          >
                            <div className="relative h-full aspect-square shrink-0 overflow-hidden bg-black/50">
                              <SmoothImage
                                src={getCharacterPortraitUrl(hero.heroId)}
                                alt={def?.nameFa ?? hero.heroId}
                                className="h-full w-full object-cover object-center"
                                fallback={
                                  <div className="h-full w-full flex items-center justify-center bg-slate-900">
                                    <GameIcon name="shield" className="h-4 w-4" />
                                  </div>
                                }
                              />
                            </div>
                            <div className="min-w-0 flex-1 flex flex-col justify-center gap-0.5 py-1">
                              <span className={`text-amber-50 font-black truncate leading-tight ${isCompact ? 'text-[9.5px]' : 'text-[11px]'}`}>
                                {def?.nameFa ?? hero.heroId}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {!isCompact && (
                                  <span className={`rounded px-1.5 py-[1px] text-[8px] font-black leading-none ${st.badgeBg}`}>
                                    {st.labelFa}
                                  </span>
                                )}
                                <span className="text-[10px] text-amber-300 game-num leading-none shrink-0">
                                  سطح {toFaDigits(hero.level ?? 1)}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* حالت ویرایش پروفایل شخصی (دو ستونه افقی بدون اسکرول‌های تودرتو) */}
        {profile && editMode && (
          <div className="flex-1 min-h-0 grid grid-cols-12 gap-3 overflow-hidden">
            {/* ستون راست (۵ ستون): پیش‌نمایش زنده + بیو + دکمه‌ها */}
            <div
              className="col-span-5 min-h-0 flex flex-col gap-2.5 rounded-lg border p-3"
              style={{
                backgroundColor: 'var(--skin-card-bg, rgba(18,16,32,0.92))',
                borderColor: 'var(--skin-card-border, rgba(217,175,92,0.25))',
              }}
            >
              <div
                className="text-[11px] font-black flex items-center gap-1.5"
                style={{ color: 'var(--skin-accent, #fde68a)' }}
              >
                <GameIcon name="sparkle" className="h-3.5 w-3.5" />
                <span>پیش‌نمایش زنده پروفایل</span>
              </div>

              <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-black/35 p-2.5">
                <AvatarFrame
                  frameId={draftFrameId}
                  collectorAvatarId={draftCollectorAvatarId}
                  sizeClass="h-16 w-16 shrink-0"
                >
                  {draftAvatarHeroId ? (
                    <SmoothImage
                      src={getCharacterPortraitUrl(draftAvatarHeroId)}
                      alt={profile.username}
                      className="h-full w-full object-cover object-top"
                      fallback={
                        <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#4c1d95,_#160b2c)] flex items-center justify-center">
                          <GameIcon name="crown" className="h-7 w-7" />
                        </div>
                      }
                    />
                  ) : (
                    <div className="h-full w-full bg-[radial-gradient(circle_at_35%_30%,_#4c1d95,_#160b2c)] flex items-center justify-center">
                      <GameIcon name="crown" className="h-7 w-7" />
                    </div>
                  )}
                </AvatarFrame>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-sm font-black text-amber-50 game-title-stroke truncate">
                    {profile.username}
                  </div>
                  <div
                    dir="ltr"
                    className="inline-flex items-center bg-[#0B0F18]/85 border border-[#38445C] px-2 py-0.5 text-[10px] latin-code font-semibold text-[#CBD5E1]"
                  >
                    #{profile.playerTag}
                  </div>
                  <p className="text-[10px] text-amber-100/75 truncate">
                    {draftBio.trim() || 'بدون بیوگرافی'}
                  </p>
                </div>
              </div>

              {/* نمایش کوتاه قهرمان محبوب انتخاب‌شده */}
              <div className="flex items-center gap-2 rounded-md border border-fuchsia-400/25 bg-fuchsia-950/20 px-2.5 py-1.5 text-[10px]">
                <GameIcon name="star" className="h-3.5 w-3.5 shrink-0" />
                <span className="text-slate-300 font-bold">قهرمان محبوب:</span>
                <span className="text-fuchsia-200 font-black truncate">
                  {draftShowcaseHeroId
                    ? (CHARACTER_BY_ID.get(draftShowcaseHeroId)?.nameFa ?? draftShowcaseHeroId)
                    : 'انتخاب نشده'}
                </span>
              </div>

              {/* بیوگرافی کوتاه */}
              <div className="flex-1 min-h-0 flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black text-amber-100">بیوگرافی کوتاه</label>
                  <span className="text-[10px] game-num text-amber-300/80">
                    {draftBio.length.toLocaleString('fa-IR')} / {PROFILE_BIO_MAX_LEN.toLocaleString('fa-IR')}
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={PROFILE_BIO_MAX_LEN}
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value)}
                  placeholder="یک معرفی کوتاه بنویسید..."
                  className="w-full flex-1 resize-none rounded-md border border-amber-500/30 bg-[#090910] px-2.5 py-2 text-xs text-amber-50 placeholder:text-slate-500 focus:outline-none focus:border-amber-400 game-scroll"
                />
              </div>
            </div>

            {/* ستون چپ (۷ ستون): تب‌بندی انتخاب آواتار، قهرمان محبوب و قاب */}
            <div
              className="col-span-7 min-h-0 flex flex-col gap-2 rounded-lg border p-2.5 overflow-hidden"
              style={{
                backgroundColor: 'var(--skin-tab-bg, rgba(18,16,32,0.95))',
                borderColor: 'var(--skin-card-border, rgba(217,175,92,0.25))',
              }}
            >
              <div className="shrink-0 grid grid-cols-4 gap-1.5">
                <GameButton
                  variant={editTab === 'avatar' ? 'gold' : 'stone'}
                  size="xs"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setEditTab('avatar');
                  }}
                >
                  <GameIcon name="crown" className="h-3.5 w-3.5" />
                  <span>آواتار</span>
                </GameButton>
                <GameButton
                  variant={editTab === 'showcase' ? 'arcane' : 'stone'}
                  size="xs"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setEditTab('showcase');
                  }}
                >
                  <GameIcon name="star" className="h-3.5 w-3.5" />
                  <span>نمایش</span>
                </GameButton>
                <GameButton
                  variant={editTab === 'frame' ? 'emerald' : 'stone'}
                  size="xs"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setEditTab('frame');
                  }}
                >
                  <GameIcon name="frame" className="h-3.5 w-3.5" />
                  <span>قاب‌ها</span>
                </GameButton>
                <GameButton
                  variant={editTab === 'customize' ? 'gold' : 'stone'}
                  size="xs"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setEditTab('customize');
                  }}
                >
                  <GameIcon name="sparkle" className="h-3.5 w-3.5" />
                  <span>شخصی‌سازی</span>
                </GameButton>
              </div>

              <div key={editTab} className="ui-tab-fade flex-1 min-h-0 overflow-y-auto game-scroll pl-1 pb-4">
                {editTab === 'avatar' && (
                  <div className="grid grid-cols-5 gap-2">
                    {ownedHeroes.map(({ characterId, def }) => {
                      const selected = !draftCollectorAvatarId && draftAvatarHeroId === characterId;
                      return (
                        <button
                          key={`av-${characterId}`}
                          type="button"
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            setDraftAvatarHeroId(characterId);
                            setDraftCollectorAvatarId(null);
                          }}
                          className={`group flex flex-col rounded-md border-2 overflow-hidden bg-[#090910] transition cursor-pointer ${
                            selected
                              ? 'border-amber-400 ring-2 ring-amber-400/40'
                              : 'border-white/10 hover:border-amber-300/60'
                          }`}
                          title={def.nameFa}
                        >
                          <div className="relative aspect-square w-full overflow-hidden">
                            <SmoothImage
                              src={getCharacterPortraitUrl(characterId)}
                              alt={def.nameFa}
                              className="h-full w-full object-cover object-top"
                              fallback={
                                <div className="h-full w-full bg-[#1a1333] flex items-center justify-center">
                                  <GameIcon name="shield" className="h-4 w-4" />
                                </div>
                              }
                            />
                            {selected && (
                              <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-amber-400 flex items-center justify-center">
                                <GameIcon name="check" className="h-2.5 w-2.5" />
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-bold text-amber-100 whitespace-normal break-words leading-snug text-center px-1 py-1 min-h-[28px] flex items-center justify-center">
                            {def.nameFa}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {editTab === 'showcase' && (
                  <div className="grid grid-cols-5 gap-2">
                    {ownedHeroes.map(({ characterId, def }) => {
                      const selected = draftShowcaseHeroId === characterId;
                      return (
                        <button
                          key={`sc-${characterId}`}
                          type="button"
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            setDraftShowcaseHeroId(characterId);
                          }}
                          className={`group flex flex-col rounded-md border-2 overflow-hidden bg-[#090910] transition cursor-pointer ${
                            selected
                              ? 'border-fuchsia-400 ring-2 ring-fuchsia-400/40'
                              : 'border-white/10 hover:border-fuchsia-300/60'
                          }`}
                          title={def.nameFa}
                        >
                          <div className="relative aspect-square w-full overflow-hidden">
                            <SmoothImage
                              src={getCharacterPortraitUrl(characterId)}
                              alt={def.nameFa}
                              className="h-full w-full object-cover object-top"
                              fallback={
                                <div className="h-full w-full bg-[#1a1333] flex items-center justify-center">
                                  <GameIcon name="star" className="h-4 w-4" />
                                </div>
                              }
                            />
                            {selected && (
                              <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-fuchsia-400 flex items-center justify-center">
                                <GameIcon name="check" className="h-2.5 w-2.5" />
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-bold text-amber-100 whitespace-normal break-words leading-snug text-center px-1 py-1 min-h-[28px] flex items-center justify-center">
                            {def.nameFa}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {editTab === 'frame' && (
                  <div className="grid grid-cols-5 gap-2">
                    {unlockedFrames.map((frame) => {
                      const selected = draftFrameId === frame.id;
                      return (
                        <button
                          key={frame.id}
                          type="button"
                          onClick={() => {
                            soundManager.playSfx('ui_click');
                            setDraftFrameId(frame.id);
                          }}
                          className={`flex flex-col items-center gap-1.5 rounded-md border-2 px-1.5 py-2 transition cursor-pointer ${
                            selected
                              ? 'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-400/35'
                              : 'border-white/10 bg-[#090910] hover:border-emerald-400/45'
                          }`}
                        >
                          <AvatarFrame frameId={frame.id} sizeClass="h-11 w-11">
                            <div className="h-full w-full bg-[#1e1b4b] flex items-center justify-center">
                              <GameIcon name="frame" className="h-4 w-4" />
                            </div>
                          </AvatarFrame>
                          <span className="text-[11px] font-bold text-amber-100 whitespace-normal break-words leading-snug text-center min-h-[30px] flex items-center justify-center">
                            {frame.nameFa}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {editTab === 'customize' && cosmetics && (
                  <div className="space-y-2.5">
                    {/* بنر رویارویی */}
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold text-[#96A0B5]">بنر پروفایل و رویارویی</div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {(cosmetics.banners ?? []).filter((b) => b.owned || b.unlockedByDefault).map((b) => {
                          const isSelected = draftBannerId === b.id;
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => {
                                soundManager.playSfx('ui_click');
                                setDraftBannerId(b.id);
                              }}
                              className={`relative h-9 overflow-hidden rounded-md border cursor-pointer transition-colors ${
                                isSelected
                                  ? 'border-[#10B981] ring-2 ring-[#10B981]/85'
                                  : 'border-[#262F42] hover:border-[#38445C]'
                              }`}
                              title={b.nameFa}
                            >
                              <BannerBackground bannerId={b.id} />
                              {isSelected && (
                                <span className="absolute top-1 left-1 z-20 inline-flex items-center gap-0.5 px-1 py-[1px] rounded bg-[#10B981] text-[#052016] text-[8px] font-extrabold leading-none shadow">
                                  <GameIcon name="check" className="h-2.5 w-2.5 text-[#052016]" />
                                  <span>فعال</span>
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* لقب */}
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold text-[#38BDF8]">لقب زیر نام</div>
                      <div className="flex flex-wrap gap-1.5">
                        {(cosmetics.titles ?? []).filter((t) => t.owned || t.unlockedByDefault).map((t) => {
                          const isSelected = draftTitleId === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                soundManager.playSfx('ui_click');
                                setDraftTitleId(t.id);
                              }}
                              className={`relative p-0.5 rounded-lg border cursor-pointer transition-colors ${
                                isSelected
                                  ? 'border-[#10B981] ring-2 ring-[#10B981]/80 bg-[#07261C]/60'
                                  : 'border-transparent opacity-80 hover:opacity-100'
                              }`}
                            >
                              <PlayerTitleBadge titleId={t.id} compact />
                              {isSelected && (
                                <span className="absolute -top-1.5 -left-1.5 z-20 inline-flex items-center gap-0.5 px-1 py-[1px] rounded bg-[#10B981] text-[#052016] text-[8px] font-extrabold leading-none shadow">
                                  <GameIcon name="check" className="h-2 w-2 text-[#052016]" />
                                  <span>فعال</span>
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* استایل چت */}
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold text-[#FDE68A]">هاله نام و استایل چت</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(cosmetics.chatStyles ?? []).filter((c) => c.owned || c.unlockedByDefault).map((c) => {
                          const isSelected = draftChatStyleId === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                soundManager.playSfx('ui_click');
                                setDraftChatStyleId(c.id);
                              }}
                              className={`relative rounded-lg overflow-hidden border cursor-pointer transition-colors ${
                                isSelected
                                  ? 'border-[#10B981] ring-2 ring-[#10B981]/85'
                                  : 'border-[#262F42] hover:border-[#38445C]'
                              }`}
                            >
                              <ChatStylePreview chatStyleId={c.id} sampleName={profile.username} sampleText={c.nameFa} compact />
                              {isSelected && (
                                <span className="absolute top-1.5 left-1.5 z-20 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#10B981] text-[#052016] text-[9px] font-extrabold leading-none shadow">
                                  <GameIcon name="check" className="h-2.5 w-2.5 text-[#052016]" />
                                  <span>فعال</span>
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* افکت فینیشر و تم آرنا */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[10px] font-bold text-[#38BDF8]">افکت ضربه نهایی</div>
                          <button
                            type="button"
                            onClick={() => {
                              soundManager.playSfx('ui_click');
                              setShowFinisherPreview(true);
                              setFinisherPreviewKey((k) => k + 1);
                            }}
                            className="border border-[#38BDF8]/50 bg-[#0F1D2E] px-2 py-0.5 text-[9.5px] font-bold text-[#E0F2FE] hover:border-[#38BDF8] rounded cursor-pointer transition-colors"
                          >
                            پخش پیش‌نمایش
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(cosmetics.finisherVfxs ?? []).filter((v) => v.owned || v.unlockedByDefault).map((v) => {
                            const isSelected = draftFinisherVfxId === v.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => {
                                  soundManager.playSfx('ui_click');
                                  setDraftFinisherVfxId(v.id);
                                  setShowFinisherPreview(true);
                                  setFinisherPreviewKey((k) => k + 1);
                                }}
                                className={`relative h-10 overflow-hidden rounded-lg border bg-[#090B10] cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'border-[#10B981] ring-2 ring-[#10B981]/85'
                                    : 'border-[#262F42] hover:border-[#38445C]'
                                }`}
                                title={v.nameFa}
                              >
                                <FinisherVfxOverlay vfxId={v.id} staticPreview label="ضربه نهایی" className="!z-10" />
                                {isSelected && (
                                  <span className="absolute top-1 left-1 z-20 inline-flex items-center gap-0.5 px-1 py-[1px] rounded bg-[#10B981] text-[#052016] text-[8px] font-extrabold leading-none shadow">
                                    <GameIcon name="check" className="h-2.5 w-2.5 text-[#052016]" />
                                    <span>فعال</span>
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[10px] font-bold text-[#96A0B5]">تم لابی و آرنا</div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(cosmetics.arenaThemes ?? [])
                            .filter((a) => a.owned || a.unlockedByDefault)
                            .map((a) => {
                              const isSelected = draftArenaThemeId === a.id;
                              return (
                                <button
                                  key={a.id}
                                  type="button"
                                  onClick={() => {
                                    soundManager.playSfx('ui_click');
                                    setDraftArenaThemeId(a.id);
                                  }}
                                  className={`relative h-[52px] overflow-hidden rounded-lg border bg-[#090B10] cursor-pointer text-right transition-colors ${
                                    isSelected
                                      ? 'border-[#10B981] ring-2 ring-[#10B981]/85'
                                      : 'border-[#262F42] hover:border-[#38445C]'
                                  }`}
                                  title={a.nameFa}
                                >
                                  <ArenaThemeOverlay themeId={a.id} className="!z-10" />
                                  {isSelected && (
                                    <span className="absolute top-1.5 left-1.5 z-20 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#10B981] text-[#052016] text-[8.5px] font-extrabold leading-none shadow">
                                      <GameIcon name="check" className="h-2.5 w-2.5 text-[#052016]" />
                                      <span>فعال</span>
                                    </span>
                                  )}
                                  <div className="absolute inset-x-0 bottom-0 z-20 px-1.5 py-1 bg-[#090B10]/85 border-t border-[#262F42]/70">
                                    <span className="block text-[9.5px] font-bold text-[#F1EFEA] truncate leading-none">
                                      {a.nameFa}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                        </div>
                      </div>

                      {/* آواتارهای کلکسیونی */}
                      {(cosmetics.collectorAvatars ?? []).some((av) => av.owned) && (
                        <div className="space-y-1">
                          <div className="text-[10px] font-black text-sky-300">آواتار کلکسیونی</div>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                soundManager.playSfx('ui_click');
                                setDraftCollectorAvatarId(null);
                              }}
                              className={`rounded-md border px-2 py-1 text-[9.5px] font-bold cursor-pointer ${
                                draftCollectorAvatarId === null
                                  ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                                  : 'border-white/10 bg-[#0b0d1b] text-[#94A3B8]'
                              }`}
                            >
                              قهرمان
                            </button>
                            {(cosmetics.collectorAvatars ?? [])
                              .filter((av) => av.owned)
                              .map((av) => (
                                <button
                                  key={av.id}
                                  type="button"
                                  onClick={() => {
                                    soundManager.playSfx('ui_click');
                                    setDraftCollectorAvatarId(av.id);
                                  }}
                                  className={`relative h-9 w-9 overflow-hidden rounded-full border-2 cursor-pointer ${
                                    draftCollectorAvatarId === av.id
                                      ? 'border-sky-400 scale-105'
                                      : 'border-white/15 opacity-80'
                                  }`}
                                  title={av.nameFa}
                                >
                                  <img
                                    src={av.imageUrl}
                                    alt={av.nameFa}
                                    className="h-full w-full object-cover"
                                  />
                                </button>
                              ))}
                          </div>
                        </div>
                      )}

                      {/* هاله پشت قهرمان محبوب */}
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-bold text-[#96A0B5]">هاله پشت قهرمان</div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(cosmetics.showcaseAuras ?? [])
                            .filter((au) => au.owned || au.unlockedByDefault)
                            .map((au) => {
                              const isSelected = draftShowcaseAuraId === au.id;
                              return (
                                <button
                                  key={au.id}
                                  type="button"
                                  onClick={() => {
                                    soundManager.playSfx('ui_click');
                                    setDraftShowcaseAuraId(au.id);
                                  }}
                                  className={`relative min-h-[42px] flex items-center justify-center overflow-hidden rounded-lg border p-1 cursor-pointer transition-colors ${
                                    isSelected
                                      ? 'border-[#10B981] ring-2 ring-[#10B981]/85'
                                      : 'border-[#262F42] opacity-85 hover:opacity-100'
                                  }`}
                                  title={au.nameFa}
                                >
                                  <ShowcaseAuraBackground auraId={au.id} className="rounded-none" />
                                  {isSelected && (
                                    <span className="absolute top-1 left-1 z-20 inline-flex items-center gap-0.5 px-1 py-[1px] rounded bg-[#10B981] text-[#052016] text-[8px] font-extrabold leading-none shadow">
                                      <GameIcon name="check" className="h-2 w-2 text-[#052016]" />
                                      <span>فعال</span>
                                    </span>
                                  )}
                                  <span
                                    className="relative z-10 text-[10px] font-bold text-[#F1EFEA] whitespace-normal break-words leading-snug text-center px-1"
                                    style={{ textShadow: '0 1px 0 #07080d' }}
                                  >
                                    {au.nameFa}
                                  </span>
                                </button>
                              );
                            })}
                        </div>
                      </div>

                      {/* پین‌های افتخار (حداکثر ۳ عدد) — تک‌حاشیه تمیز */}
                      {(cosmetics.profileBadges ?? []).some((bd) => bd.owned) && (
                        <div className="space-y-1.5">
                          <div className="text-[10px] font-bold text-[#E6A83A]">
                            پین‌های افتخار ({draftEquippedBadges.length.toLocaleString('fa-IR')}/۳)
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {(cosmetics.profileBadges ?? [])
                              .filter((bd) => bd.owned)
                              .map((bd) => {
                                const selected = draftEquippedBadges.includes(bd.id);
                                return (
                                  <button
                                    key={bd.id}
                                    type="button"
                                    onClick={() => {
                                      soundManager.playSfx('ui_click');
                                      setDraftEquippedBadges((prev) => {
                                        if (prev.includes(bd.id)) {
                                          return prev.filter((id) => id !== bd.id);
                                        }
                                        if (prev.length >= 3) {
                                          return [...prev.slice(1), bd.id];
                                        }
                                        return [...prev, bd.id];
                                      });
                                    }}
                                    className={`relative inline-flex items-center rounded-lg border p-0.5 text-[10px] font-bold cursor-pointer transition-colors ${
                                      selected
                                        ? 'border-[#10B981] ring-2 ring-[#10B981]/80 bg-[#07261C]/60'
                                        : 'border-[#262F42] bg-[#0D111A] opacity-75 hover:opacity-100 hover:border-[#38445C]'
                                    }`}
                                    title={bd.nameFa}
                                  >
                                    <ProfileBadgeChip badgeId={bd.id} compact />
                                    {selected && (
                                      <span className="absolute -top-1.5 -left-1.5 z-20 inline-flex items-center gap-0.5 px-1 py-[1px] rounded bg-[#10B981] text-[#052016] text-[8px] font-extrabold leading-none shadow">
                                        <GameIcon name="check" className="h-2 w-2 text-[#052016]" />
                                        <span>فعال</span>
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                          </div>
                        </div>
                      )}

                      {/* پوسته کارت پروفایل */}
                      <div className="space-y-1.5 pb-2">
                        <div className="text-[10px] font-bold text-[#96A0B5]">پوسته پروفایل</div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(cosmetics.profileSkins ?? [])
                            .filter((sk) => sk.owned || sk.unlockedByDefault)
                            .map((sk) => {
                              const isSelected = draftProfileSkinId === sk.id;
                              return (
                                <button
                                  key={sk.id}
                                  type="button"
                                  onClick={() => {
                                    soundManager.playSfx('ui_click');
                                    setDraftProfileSkinId(sk.id);
                                  }}
                                  className={`relative min-h-[44px] flex items-center justify-center overflow-hidden rounded-lg border px-1.5 py-1.5 text-[10.5px] font-bold text-[#F1EFEA] whitespace-normal break-words leading-snug text-center cursor-pointer transition-colors ${
                                    isSelected
                                      ? 'border-[#10B981] ring-2 ring-[#10B981]/85'
                                      : 'border-[#262F42] opacity-85 hover:opacity-100'
                                  }`}
                                  style={{ background: sk.previewGradient }}
                                  title={sk.nameFa}
                                >
                                  {isSelected && (
                                    <span className="absolute top-1 left-1 z-20 inline-flex items-center gap-0.5 px-1 py-[1px] rounded bg-[#10B981] text-[#052016] text-[8px] font-extrabold leading-none shadow">
                                      <GameIcon name="check" className="h-2 w-2 text-[#052016]" />
                                      <span>فعال</span>
                                    </span>
                                  )}
                                  <span>{sk.nameFa}</span>
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        </ProfileModalErrorBoundary>
        </div>

        {/* پنجره متمرکز بزرگ پیش‌نمایش افکت ضربه نهایی (بدون بریدگی متن و انیمیشن) */}
        {showFinisherPreview && (
          <div
            className="absolute inset-0 z-[80] bg-[#090B10]/92 rounded-xl flex items-center justify-center p-4"
            onClick={(e) => {
              e.stopPropagation();
              setShowFinisherPreview(false);
            }}
          >
            <div
              className="system-corners relative w-full max-w-[560px] h-[280px] rounded-xl border-2 border-[#38BDF8]/60 bg-[#090B10] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
              onClick={(e) => e.stopPropagation()}
            >
              <FinisherVfxOverlay
                key={`${draftFinisherVfxId}_${finisherPreviewKey}`}
                vfxId={draftFinisherVfxId}
                intensity="ko"
                label="ضربه نهایی!"
              />
              <div className="absolute top-3 left-3 z-50 flex items-center gap-2">
                <GameButton
                  variant="gold"
                  size="xs"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setFinisherPreviewKey((k) => k + 1);
                  }}
                >
                  <GameIcon name="play" className="h-3.5 w-3.5" />
                  <span>پخش مجدد</span>
                </GameButton>
                <GameButton
                  variant="stone"
                  size="xs"
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    setShowFinisherPreview(false);
                  }}
                >
                  <GameIcon name="close" className="h-3.5 w-3.5" />
                  <span>بستن</span>
                </GameButton>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface StatCardProps {
  icon: string;
  label: string;
  value: string;
  sub: string;
}

function StatCard({ icon, label, value, sub }: StatCardProps) {
  return (
    <div
      className="h-full rounded-lg border px-3 py-2 flex items-center gap-3"
      style={{
        backgroundColor: 'var(--skin-card-bg, rgba(17,21,30,0.92))',
        borderColor: 'var(--skin-card-border, rgba(56,68,92,0.65))',
        boxShadow: 'inset 0 0 14px var(--skin-glow, transparent)',
      }}
    >
      <div
        className="h-9 w-9 rounded-md bg-[#090B10]/85 border flex items-center justify-center shrink-0"
        style={{ borderColor: 'var(--skin-divider, rgba(56,68,92,0.75))' }}
      >
        <GameIcon name={icon} className="h-4.5 w-4.5" />
      </div>
      <div className="min-w-0 leading-tight">
        <div className="text-[10px] font-bold text-[#96A0B5] truncate">{label}</div>
        <div className="text-sm game-num text-[#F1EFEA] leading-tight mt-0.5">{value}</div>
        <div className="text-[9px] font-semibold text-[#647087] truncate leading-tight mt-0.5">{sub}</div>
      </div>
    </div>
  );
}
