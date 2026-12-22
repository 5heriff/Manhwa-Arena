import { memo, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import type { SeasonPassRewardDef, SeasonPassRewardStatus } from '@manhwa-arena/shared';
import { useRetentionStore } from '../../store/retentionStore';
import { getChestImageUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import { SmartImage } from '../common/SmartImage';
import { ConsolePageShell, GameButton, GameIcon } from '../game-ui';

interface BattlePassModalProps {
  onClose: () => void;
}

const CARD_CLIP =
  'polygon(7px 0, calc(100% - 7px) 0, 100% 7px, 100% calc(100% - 7px), calc(100% - 7px) 100%, 7px 100%, 0 calc(100% - 7px), 0 7px)';
const HEX_CLIP =
  'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)';

const CHEST_ICON_TO_TYPE: Record<string, string> = {
  chest_silver: 'silver',
  chest_gold: 'gold',
  chest_epic: 'epic',
  chest_legendary: 'legendary',
};

const RewardCard = memo(function RewardCard({
  reward,
  status,
  isPremiumTrack,
  isPremiumOwned,
  disabled,
  onClaim,
}: {
  reward: SeasonPassRewardDef;
  status: SeasonPassRewardStatus;
  isPremiumTrack: boolean;
  isPremiumOwned: boolean;
  disabled: boolean;
  onClaim: () => void;
}) {
  const lockedByPremium = isPremiumTrack && !isPremiumOwned;
  const canClaim = status === 'claimable';
  const isClaimed = status === 'claimed';
  const chestType = reward.chestType ?? CHEST_ICON_TO_TYPE[reward.icon] ?? null;

  const borderColor = canClaim
    ? isPremiumTrack
      ? '#FDE68A'
      : '#34D399'
    : isClaimed
      ? 'rgba(16, 185, 129, 0.42)'
      : isPremiumTrack
        ? 'rgba(230, 168, 58, 0.52)'
        : 'rgba(56, 189, 248, 0.30)';

  const innerBg = isPremiumTrack
    ? canClaim
      ? 'radial-gradient(ellipse 80% 52% at 50% 0%, rgba(230, 168, 58, 0.42) 0%, transparent 72%), linear-gradient(180deg, rgba(72, 50, 18, 0.96) 0%, rgba(24, 18, 12, 0.98) 100%)'
      : 'radial-gradient(ellipse 75% 48% at 50% 0%, rgba(230, 168, 58, 0.24) 0%, transparent 70%), linear-gradient(180deg, rgba(56, 40, 16, 0.92) 0%, rgba(20, 16, 12, 0.96) 100%)'
    : canClaim
      ? 'radial-gradient(ellipse 80% 52% at 50% 0%, rgba(16, 185, 129, 0.36) 0%, transparent 72%), linear-gradient(180deg, rgba(20, 48, 42, 0.94) 0%, rgba(11, 20, 22, 0.97) 100%)'
      : 'radial-gradient(ellipse 75% 48% at 50% 0%, rgba(56, 189, 248, 0.18) 0%, transparent 70%), linear-gradient(180deg, rgba(25, 34, 52, 0.92) 0%, rgba(13, 17, 27, 0.96) 100%)';

  return (
    <button
      type="button"
      disabled={!canClaim || disabled}
      onClick={() => {
        if (!canClaim) return;
        soundManager.playSfx('ui_click');
        onClaim();
      }}
      className={[
        'relative w-[116px] h-[146px] p-[1px] shrink-0 transition-transform duration-150',
        canClaim
          ? 'cursor-pointer hover:-translate-y-0.5 active:translate-y-[1px]'
          : isClaimed
            ? 'opacity-78 cursor-default'
            : 'cursor-default',
      ].join(' ')}
      style={{
        clipPath: CARD_CLIP,
        backgroundColor: borderColor,
        boxShadow: canClaim
          ? isPremiumTrack
            ? '0 0 18px rgba(230, 168, 58, 0.28)'
            : '0 0 16px rgba(16, 185, 129, 0.24)'
          : '0 6px 14px rgba(0, 0, 0, 0.32)',
      }}
    >
      <div
        className="relative w-full h-full p-2 flex flex-col items-center justify-between text-center overflow-hidden"
        style={{ clipPath: CARD_CLIP, background: innerBg }}
      >
        {/* نشان تاج ظریف برای ردیف طلایی */}
        {isPremiumTrack && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1.5 right-1.5 z-10 flex items-center justify-center opacity-80"
          >
            <GameIcon name="crown" className="h-3 w-3 text-[#E6A83A]" />
          </span>
        )}

        {/* نشان وضعیت بالا */}
        {lockedByPremium && (
          <span
            title="نیازمند گذرنامه طلایی"
            className="absolute top-1.5 left-1.5 z-10 h-5 w-5 bg-[#090B10]/90 border border-[#E6A83A]/55 flex items-center justify-center"
          >
            <GameIcon name="lock" className="h-3 w-3 text-[#E6A83A]" />
          </span>
        )}
        {isClaimed && (
          <span className="absolute top-1.5 right-1.5 z-20 h-4 w-4 bg-[#10B981] text-[#052016] flex items-center justify-center">
            <GameIcon name="check" className="h-3 w-3 text-[#052016]" />
          </span>
        )}
        {canClaim && (
          <span className="absolute top-2 left-2 z-10 h-2 w-2 rotate-45 bg-[#E11D48]" />
        )}

        {/* تصویر واقعی صندوقچه یا آیکون پاداش */}
        <div
          className={[
            'mt-3 h-14 w-14 flex items-center justify-center relative shrink-0',
            chestType
              ? 'border border-transparent'
              : canClaim
                ? isPremiumTrack
                  ? 'bg-[#1D160B]/90 border border-[#E6A83A]'
                  : 'bg-[#0C211B]/90 border border-[#10B981]'
                : isPremiumTrack
                  ? 'bg-[#1F170D]/80 border border-[#E6A83A]/45'
                  : 'bg-[#141D2E]/85 border border-[#38BDF8]/28',
          ].join(' ')}
        >
          {chestType ? (
            <SmartImage
              src={getChestImageUrl(chestType)}
              alt={reward.labelFa}
              className="h-12 w-12 object-contain"
              fallback={
                <GameIcon
                  name={reward.icon}
                  className={[
                    'h-8 w-8',
                    isPremiumTrack && !isClaimed ? 'text-[#E6A83A]' : '',
                  ].join(' ')}
                />
              }
            />
          ) : (
            <GameIcon
              name={reward.icon}
              className={[
                'h-7 w-7',
                isPremiumTrack && !isClaimed ? 'text-[#E6A83A]' : '',
              ].join(' ')}
            />
          )}
        </div>

        <span className="text-[10px] font-bold text-[#F1EFEA] leading-snug line-clamp-2 px-0.5">
          {reward.labelFa}
        </span>

        <span
          className={[
            'w-full py-1 text-[9.5px] font-bold border',
            canClaim
              ? isPremiumTrack
                ? 'bg-[#E6A83A] border-[#FDE68A] text-[#1A1002]'
                : 'bg-[#10B981] border-[#6EE7B7] text-[#052016]'
              : isClaimed
                ? 'bg-[#091F18] border-[#10B981]/35 text-[#10B981]'
                : lockedByPremium
                  ? 'bg-[#1C150C]/90 border-[#E6A83A]/35 text-[#E6A83A]'
                  : 'bg-[#0D1320]/90 border-[#26324A] text-[#7B8AA5]',
          ].join(' ')}
        >
          {canClaim
            ? 'دریافت'
            : isClaimed
              ? 'دریافت شد'
              : lockedByPremium
                ? 'طلایی'
                : 'قفل'}
        </span>
      </div>
    </button>
  );
});

function TierMedallion({
  tier,
  unlocked,
  isCurrent,
}: {
  tier: number;
  unlocked: boolean;
  isCurrent: boolean;
}) {
  return (
    <div
      className={[
        'relative z-10 h-[44px] w-[40px] flex items-center justify-center p-[1.5px] shrink-0',
        isCurrent ? 'scale-110' : '',
      ].join(' ')}
      style={{
        clipPath: HEX_CLIP,
        backgroundColor: unlocked ? '#E6A83A' : '#38445C',
      }}
    >
      <div
        className="w-full h-full flex items-center justify-center"
        style={{
          clipPath: HEX_CLIP,
          backgroundColor: unlocked ? '#241B0D' : '#11151E',
        }}
      >
        <span
          className={[
            'text-[13px] leading-none game-num',
            unlocked ? 'text-[#FDE68A]' : 'text-[#96A0B5]',
          ].join(' ')}
        >
          {formatFaNumber(tier)}
        </span>
      </div>
    </div>
  );
}

export function BattlePassModal({ onClose }: BattlePassModalProps) {
  const battlePass = useRetentionStore((s) => s.battlePass);
  const isLoading = useRetentionStore((s) => s.isLoadingBattlePass);
  const error = useRetentionStore((s) => s.battlePassError);
  const isBusy = useRetentionStore((s) => s.isBusy);
  const loadBattlePass = useRetentionStore((s) => s.loadBattlePass);
  const claimBattlePassTier = useRetentionStore((s) => s.claimBattlePassTier);
  const purchasePremium = useRetentionStore((s) => s.purchasePremium);

  useEffect(() => {
    void loadBattlePass();
  }, [loadBattlePass]);

  const railRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });
  const [isDragging, setIsDragging] = useState(false);

  const tierPercent = battlePass
    ? Math.min(
        100,
        Math.round((battlePass.xpIntoCurrentTier / Math.max(1, battlePass.xpPerTier)) * 100),
      )
    : 0;

  const unlockedRatio = battlePass
    ? Math.min(
        100,
        Math.max(
          0,
          ((battlePass.currentTier - 1 + tierPercent / 100) /
            Math.max(1, battlePass.maxTier - 1)) *
            100,
        ),
      )
    : 0;

  const handleMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    const el = railRef.current;
    if (!el || e.button !== 0) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleMouseMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    const el = railRef.current;
    const st = dragStateRef.current;
    if (!el || !st.active) return;
    const delta = e.clientX - st.startX;
    if (Math.abs(delta) > 4) st.moved = true;
    el.scrollLeft = st.startScrollLeft - delta;
  };

  const stopDragging = () => {
    dragStateRef.current.active = false;
    setIsDragging(false);
  };

  const scrollRail = (direction: 'left' | 'right') => {
    const el = railRef.current;
    if (!el) return;
    soundManager.playSfx('ui_click');
    const step = 360;
    el.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  return (
    <ConsolePageShell
      title={battlePass?.seasonNameFa ?? 'گذرنامه فصل'}
      ghostTitle="گذرنامه"
      icon={<GameIcon name="crown" className="h-5 w-5 text-[#E6A83A]" />}
      mood="pass"
      backdropHeroId="sung_jinwoo"
      subtitle={
        battlePass ? (
          <span className="px-2 py-0.5 bg-[#2A1F0E] border border-[#E6A83A]/55 text-[10px] font-bold text-[#FDE68A] game-num">
            سطح {formatFaNumber(battlePass.currentTier)}/{formatFaNumber(battlePass.maxTier)}
          </span>
        ) : undefined
      }
      showResources
      onClose={onClose}
      contentClassName="p-4 gap-3"
    >
      {/* نوار پیشرفت امتیاز فصل + دکمه فعال‌سازی گذرنامه طلایی */}
      <div
        className="shrink-0 game-card-surface system-corners border border-[#E6A83A]/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
        style={{
          ['--corner-color' as string]: 'rgba(230, 168, 58, 0.65)',
          background:
            'radial-gradient(ellipse 46% 150% at 88% 50%, rgba(230, 168, 58, 0.20) 0%, transparent 66%), radial-gradient(ellipse 42% 140% at 15% 50%, rgba(29, 78, 216, 0.16) 0%, transparent 68%), linear-gradient(180deg, rgba(24, 24, 30, 0.94) 0%, rgba(12, 15, 24, 0.97) 100%)',
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="h-11 w-11 shrink-0 flex items-center justify-center p-[1.5px]"
            style={{ clipPath: HEX_CLIP, background: 'linear-gradient(180deg, #FDE68A 0%, #B86D14 100%)' }}
          >
            <div
              className="w-full h-full flex items-center justify-center"
              style={{
                clipPath: HEX_CLIP,
                background: 'linear-gradient(180deg, #3A2A10 0%, #17120A 100%)',
              }}
            >
              <span className="game-num text-sm text-[#FDE68A]">
                {formatFaNumber(battlePass?.currentTier ?? 1)}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-bold text-[#F1EFEA]">
              <span>پیشرفت سطح فعلی</span>
              {battlePass && (
                <span className="text-[10px] game-num text-[#FDE68A]">
                  {formatFaNumber(battlePass.xpIntoCurrentTier)} / {formatFaNumber(battlePass.xpPerTier)} امتیاز فصل
                </span>
              )}
            </div>
            <div className="w-[270px] h-2.5 bg-[#090B10] border border-[#E6A83A]/35 overflow-hidden">
              <div
                className="h-full transition-[width] duration-300"
                style={{
                  width: `${tierPercent}%`,
                  background: 'linear-gradient(90deg, #B86D14 0%, #E6A83A 58%, #FDE68A 100%)',
                }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {battlePass && !battlePass.isPremium ? (
            <GameButton
              variant="gold"
              size="sm"
              disabled={isBusy}
              onClick={() => {
                soundManager.playSfx('ui_click');
                void purchasePremium();
              }}
            >
              <GameIcon name="crown" className="h-4 w-4" />
              <span>فعال‌سازی طلایی</span>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] bg-[#1A1002]/15 text-[10.5px] game-num">
                <GameIcon name="crystal" className="h-3 w-3" />
                {formatFaNumber(battlePass.premiumCostCrystals)}
              </span>
            </GameButton>
          ) : battlePass?.isPremium ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1E1A11] border border-[#E6A83A]/60 text-[10.5px] font-bold text-[#FDE68A]">
              <GameIcon name="crown" className="h-3.5 w-3.5 text-[#E6A83A]" />
              <span>گذرنامه طلایی فعال</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* بدنه ریل افقی */}
      {isLoading && !battlePass ? (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 text-[#96A0B5]">
          <div className="h-10 w-10 rounded-full border-2 border-[#262F42] border-t-[#E6A83A] animate-spin" />
          <span className="text-xs font-bold">در حال بارگذاری گذرنامه فصل...</span>
        </div>
      ) : error && !battlePass ? (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 text-center px-4">
          <div className="h-12 w-12 bg-[#1B1015] border border-[#E11D48]/50 flex items-center justify-center">
            <GameIcon name="ban" className="h-6 w-6 text-[#E11D48]" />
          </div>
          <div className="space-y-1">
            <div className="text-sm font-bold text-[#FFE4E6]">
              دریافت گذرنامه فصل ناموفق بود
            </div>
            <p className="text-xs text-[#96A0B5] max-w-sm">{error}</p>
          </div>
          <GameButton
            variant="gold"
            size="sm"
            onClick={() => {
              soundManager.playSfx('ui_click');
              void loadBattlePass();
            }}
          >
            تلاش مجدد
          </GameButton>
        </div>
      ) : !battlePass || battlePass.tiers.length === 0 ? (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 text-center">
          <GameIcon name="crown" className="h-10 w-10 text-[#647087]" />
          <div className="text-xs font-bold text-[#96A0B5]">
            پله‌های فصل در دسترس نیست.
          </div>
          <GameButton
            variant="stone"
            size="sm"
            onClick={() => {
              soundManager.playSfx('ui_click');
              void loadBattlePass();
            }}
          >
            تلاش مجدد
          </GameButton>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex items-stretch gap-2.5 overflow-hidden">
          {/* ستون برچسب ردیف‌ها */}
          <div className="shrink-0 w-[94px] flex flex-col justify-between py-3 text-center">
            <div
              className="h-[146px] p-[1px]"
              style={{ clipPath: CARD_CLIP, backgroundColor: 'rgba(230, 168, 58, 0.72)' }}
            >
              <div
                className="w-full h-full flex flex-col items-center justify-center gap-1.5 px-1"
                style={{
                  clipPath: CARD_CLIP,
                  background:
                    'radial-gradient(ellipse 80% 55% at 50% 10%, rgba(230, 168, 58, 0.28) 0%, transparent 72%), linear-gradient(180deg, rgba(56, 40, 16, 0.94) 0%, rgba(20, 16, 12, 0.98) 100%)',
                }}
              >
                <GameIcon name="crown" className="h-7 w-7 text-[#FDE68A]" />
                <span className="text-[11.5px] font-bold text-[#FDE68A]">طلایی</span>
                <span className="text-[9.5px] text-[#D6BA82]">ویژه فصل</span>
              </div>
            </div>

            <div className="h-[44px] flex items-center justify-center">
              <span className="text-[10.5px] font-bold text-[#96A0B5]">سطح</span>
            </div>

            <div
              className="h-[146px] p-[1px]"
              style={{ clipPath: CARD_CLIP, backgroundColor: 'rgba(56, 189, 248, 0.36)' }}
            >
              <div
                className="w-full h-full flex flex-col items-center justify-center gap-1.5 px-1"
                style={{
                  clipPath: CARD_CLIP,
                  background:
                    'radial-gradient(ellipse 80% 55% at 50% 10%, rgba(56, 189, 248, 0.18) 0%, transparent 72%), linear-gradient(180deg, rgba(25, 34, 52, 0.94) 0%, rgba(13, 17, 27, 0.98) 100%)',
                }}
              >
                <GameIcon name="gift" className="h-6 w-6 text-[#7DD3FC]" />
                <span className="text-[11.5px] font-bold text-[#F1EFEA]">رایگان</span>
                <span className="text-[9.5px] text-[#7D91B0]">برای همه</span>
              </div>
            </div>
          </div>

          {/* ریل افقی پله‌ها + فلش‌های ناوبری */}
          <div
            className="relative flex-1 min-w-0 flex items-center border border-[#2B354B] overflow-hidden game-card-surface"
            style={{
              background:
                'radial-gradient(ellipse 40% 90% at 88% 18%, rgba(230, 168, 58, 0.10) 0%, transparent 68%), radial-gradient(ellipse 40% 90% at 14% 82%, rgba(29, 78, 216, 0.12) 0%, transparent 68%), linear-gradient(180deg, rgba(13, 17, 26, 0.92) 0%, rgba(9, 12, 20, 0.95) 100%)',
            }}
          >
            <button
              type="button"
              aria-label="مشاهده سطوح قبلی"
              onClick={() => scrollRail('right')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 z-30 h-12 w-8 flex items-center justify-center bg-[#181E2B] border border-[#38445C] text-[#F1EFEA] hover:border-[#E6A83A] hover:text-[#FDE68A] cursor-pointer transition-colors"
            >
              <GameIcon name="caret_right" className="h-4 w-4 text-current" />
            </button>

            <div
              ref={railRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={stopDragging}
              onMouseLeave={stopDragging}
              onClickCapture={(e) => {
                if (dragStateRef.current.moved) {
                  e.preventDefault();
                  e.stopPropagation();
                  dragStateRef.current.moved = false;
                }
              }}
              className={[
                'flex-1 min-w-0 h-full overflow-x-auto overflow-y-hidden bp-rail-scroll px-11 select-none',
                isDragging ? 'cursor-grabbing' : 'cursor-grab',
              ].join(' ')}
            >
              <div className="relative flex items-stretch gap-3 h-full w-max px-1">
                {/* خط پیشرفت افقی متصل‌کننده تمام مدالیون‌ها */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 right-[57px] left-[57px] h-[4px] bg-[#181E2B] border border-[#262F42] overflow-hidden z-0"
                >
                  <div
                    className="h-full bg-[#E6A83A] transition-[width] duration-300"
                    style={{ width: `${unlockedRatio}%` }}
                  />
                </div>

                {battlePass.tiers.map((t) => (
                  <div
                    key={t.tier}
                    className="relative z-10 flex flex-col justify-between py-3 items-center shrink-0"
                  >
                    <RewardCard
                      reward={t.premium}
                      status={t.premiumStatus}
                      isPremiumTrack
                      isPremiumOwned={battlePass.isPremium}
                      disabled={isBusy}
                      onClaim={() => void claimBattlePassTier(t.tier, 'premium')}
                    />

                    <TierMedallion
                      tier={t.tier}
                      unlocked={t.unlocked}
                      isCurrent={t.tier === battlePass.currentTier}
                    />

                    <RewardCard
                      reward={t.free}
                      status={t.freeStatus}
                      isPremiumTrack={false}
                      isPremiumOwned={battlePass.isPremium}
                      disabled={isBusy}
                      onClaim={() => void claimBattlePassTier(t.tier, 'free')}
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              aria-label="مشاهده سطوح بعدی"
              onClick={() => scrollRail('left')}
              className="absolute left-1.5 top-1/2 -translate-y-1/2 z-30 h-12 w-8 flex items-center justify-center bg-[#181E2B] border border-[#38445C] text-[#F1EFEA] hover:border-[#E6A83A] hover:text-[#FDE68A] cursor-pointer transition-colors"
            >
              <GameIcon name="caret_left" className="h-4 w-4 text-current" />
            </button>
          </div>
        </div>
      )}

      {/* نوار پایین */}
      <div className="shrink-0 pt-2 border-t border-[#262F42] flex items-center justify-between text-[10px] text-[#647087]">
        <span>کسب امتیاز فصل: مأموریت‌های روزانه • برد رقابتی (+۲۵) • باخت رقابتی (+۱۰)</span>
        <span className="text-[#96A0B5]">هر سطح با ۱۰۰ امتیاز فصل باز می‌شود</span>
      </div>
    </ConsolePageShell>
  );
}
