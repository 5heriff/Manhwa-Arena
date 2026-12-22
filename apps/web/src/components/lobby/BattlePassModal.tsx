import { memo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import type { SeasonPassRewardDef, SeasonPassRewardStatus } from '@manhwa-arena/shared';
import { useRetentionStore } from '../../store/retentionStore';
import { soundManager } from '../../utils/soundManager';
import { GameButton, GameIcon, GamePanel } from '../game-ui';

interface BattlePassModalProps {
  onClose: () => void;
}

const CARD_CLIP =
  'polygon(9px 0, calc(100% - 9px) 0, 100% 9px, 100% calc(100% - 9px), calc(100% - 9px) 100%, 9px 100%, 0 calc(100% - 9px), 0 9px)';
const CARD_INNER_CLIP =
  'polygon(7px 0, calc(100% - 7px) 0, 100% 7px, 100% calc(100% - 7px), calc(100% - 7px) 100%, 7px 100%, 0 calc(100% - 7px), 0 7px)';
const HEX_CLIP =
  'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)';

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

  const frameGradient = canClaim
    ? isPremiumTrack
      ? 'linear-gradient(160deg, #fef08a 0%, #f59e0b 48%, #b45309 100%)'
      : 'linear-gradient(160deg, #a7f3d0 0%, #10b981 50%, #047857 100%)'
    : status === 'claimed'
      ? 'linear-gradient(160deg, rgba(52,211,153,0.45) 0%, rgba(16,185,129,0.22) 100%)'
      : isPremiumTrack
        ? 'linear-gradient(160deg, #f5d07a 0%, #a87424 46%, #452c0c 100%)'
        : 'linear-gradient(160deg, #cbd5e1 0%, #64748b 48%, #1e293b 100%)';

  const innerGradient = canClaim
    ? isPremiumTrack
      ? 'linear-gradient(180deg, rgba(120,53,15,0.9) 0%, rgba(46,24,10,0.96) 100%)'
      : 'linear-gradient(180deg, rgba(6,78,59,0.9) 0%, rgba(8,28,28,0.96) 100%)'
    : isPremiumTrack
      ? 'linear-gradient(180deg, #271a12 0%, #150f16 58%, #0c0a12 100%)'
      : 'linear-gradient(180deg, #1d2433 0%, #111622 58%, #0a0d16 100%)';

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
        'relative w-[104px] h-[116px] p-[2px] transition-transform duration-150 shrink-0',
        canClaim
          ? isPremiumTrack
            ? 'cursor-pointer hover:-translate-y-0.5 hover:brightness-110 active:scale-95 shadow-[0_0_20px_rgba(251,191,36,0.45)]'
            : 'cursor-pointer hover:-translate-y-0.5 hover:brightness-110 active:scale-95 shadow-[0_0_16px_rgba(52,211,153,0.4)]'
          : status === 'claimed'
            ? 'opacity-72 cursor-default'
            : isPremiumTrack
              ? 'cursor-default shadow-[0_4px_14px_rgba(217,119,6,0.18)]'
              : 'cursor-default shadow-[0_4px_12px_rgba(0,0,0,0.55)]',
      ].join(' ')}
      style={{
        clipPath: CARD_CLIP,
        background: frameGradient,
      }}
    >
      <div
        className="relative w-full h-full p-1.5 flex flex-col items-center justify-between text-center overflow-hidden"
        style={{
          clipPath: CARD_INNER_CLIP,
          background: innerGradient,
        }}
      >
        {/* درخشش نرم بالای کارت */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 h-14 w-20 rounded-full blur-md"
          style={{
            background: isPremiumTrack
              ? 'rgba(251,191,36,0.28)'
              : 'rgba(148,163,184,0.18)',
          }}
        />

        {lockedByPremium && (
          <span
            title="نیازمند گذرنامه طلایی"
            className="absolute top-1.5 left-1.5 z-10 p-0.5 rounded bg-black/70 border border-amber-400/35 leading-none"
          >
            <GameIcon name="lock" className="h-3 w-3" />
          </span>
        )}
        {status === 'claimed' && (
          <span className="absolute top-1.5 right-1.5 z-10 h-4 w-4 rounded-full bg-emerald-400 text-neutral-950 text-[9px] font-black flex items-center justify-center shadow">
            ✓
          </span>
        )}
        {canClaim && (
          <span className="absolute top-1 right-1 z-10 h-2.5 w-2.5 rounded-full bg-rose-500 border border-white animate-pulse" />
        )}

        <div className="relative z-10 mt-2 h-10 w-10 rounded-full bg-black/35 border border-white/10 flex items-center justify-center shadow-inner">
          <GameIcon name={reward.icon} className="h-7 w-7" />
        </div>

        <span className="relative z-10 text-[9px] font-black text-amber-50 leading-tight line-clamp-2 game-title-stroke px-0.5">
          {reward.labelFa}
        </span>

        <span
          className={[
            'relative z-10 w-full py-0.5 text-[8.5px] font-black tracking-tight',
            canClaim
              ? isPremiumTrack
                ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-neutral-950'
                : 'bg-gradient-to-b from-emerald-300 to-emerald-500 text-neutral-950'
              : status === 'claimed'
                ? 'bg-emerald-950/85 text-emerald-300 border border-emerald-500/30'
                : lockedByPremium
                  ? 'bg-amber-950/70 text-amber-300/90 border border-amber-500/25'
                  : 'bg-slate-900/80 text-slate-300 border border-slate-400/20',
          ].join(' ')}
          style={{
            clipPath: 'polygon(4px 0, calc(100% - 4px) 0, 100% 50%, calc(100% - 4px) 100%, 4px 100%, 0 50%)',
          }}
        >
          {canClaim ? 'دریافت' : status === 'claimed' ? 'گرفته شد' : lockedByPremium ? 'طلایی' : 'قفل'}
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
        'relative z-10 h-[42px] w-[38px] flex items-center justify-center p-[2.5px] transition-transform',
        isCurrent ? 'scale-110' : '',
      ].join(' ')}
      style={{
        clipPath: HEX_CLIP,
        background: unlocked
          ? 'linear-gradient(180deg, #fef9c3 0%, #f59e0b 48%, #78350f 100%)'
          : 'linear-gradient(180deg, #94a3b8 0%, #475569 55%, #1e293b 100%)',
        filter: unlocked
          ? 'drop-shadow(0 0 10px rgba(251,191,36,0.75))'
          : 'drop-shadow(0 3px 6px rgba(0,0,0,0.85))',
      }}
    >
      <div
        className="w-full h-full flex items-center justify-center"
        style={{
          clipPath: HEX_CLIP,
          background: unlocked
            ? 'radial-gradient(circle at 35% 30%, #fde68a 0%, #d97706 62%, #78350f 100%)'
            : 'radial-gradient(circle at 35% 30%, #272738 0%, #12121d 70%, #090910 100%)',
        }}
      >
        <span
          className={[
            'text-[13px] leading-none game-num',
            unlocked ? 'text-white' : 'text-slate-300',
          ].join(' ')}
        >
          {tier}
        </span>
      </div>
    </div>
  );
}

export function BattlePassModal({ onClose }: BattlePassModalProps) {
  const battlePass = useRetentionStore((s) => s.battlePass);
  const isLoading = useRetentionStore((s) => s.isLoading);
  const isBusy = useRetentionStore((s) => s.isBusy);
  const claimBattlePassTier = useRetentionStore((s) => s.claimBattlePassTier);
  const purchasePremium = useRetentionStore((s) => s.purchasePremium);

  const railRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{ active: boolean; startX: number; startScrollLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });
  const [isDragging, setIsDragging] = useState(false);

  const tierPercent = battlePass
    ? Math.min(100, Math.round((battlePass.xpIntoCurrentTier / Math.max(1, battlePass.xpPerTier)) * 100))
    : 0;

  const unlockedRatio = battlePass
    ? Math.min(
        100,
        Math.max(
          0,
          ((battlePass.currentTier - 1 + tierPercent / 100) / Math.max(1, battlePass.maxTier - 1)) * 100,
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
    const step = 336;
    el.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  return (
    <div
      className="absolute inset-0 z-50 bg-[#06040d]/85 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <GamePanel
        variant="gold"
        chamfer="lg"
        className="w-full max-w-[1040px] max-h-[540px] flex flex-col"
        contentClassName="flex flex-col h-full min-h-0 p-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* هدر حجاری‌شده و نوار XP */}
        <div
          className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-2.5 mb-2.5 px-2.5 py-2 border border-amber-400/25"
          style={{
            clipPath: 'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)',
            background: 'linear-gradient(180deg, rgba(44,28,12,0.72) 0%, rgba(16,13,22,0.88) 100%)',
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="h-11 w-11 shrink-0 flex items-center justify-center p-[2px]"
              style={{
                clipPath: HEX_CLIP,
                background: 'linear-gradient(180deg, #fef08a, #d97706 60%, #78350f)',
              }}
            >
              <div
                className="w-full h-full flex items-center justify-center bg-[#1b120b]"
                style={{ clipPath: HEX_CLIP }}
              >
                <GameIcon name="crown" className="h-6 w-6" />
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-black text-amber-200 game-title-stroke">
                  {battlePass?.seasonNameFa ?? 'گذرنامه فصل (Battle Pass)'}
                </h2>
                {battlePass && (
                  <span className="px-2 py-[1px] rounded bg-amber-500/20 border border-amber-400/50 text-[10px] font-black text-amber-200">
                    سطح <span className="game-num text-amber-300">{battlePass.currentTier}</span>/{battlePass.maxTier}
                  </span>
                )}
              </div>

              {battlePass && (
                <div className="flex items-center gap-2 mt-1.5">
                  <div className="relative w-[220px] h-3 rounded-full bg-black/85 border border-amber-400/45 overflow-hidden shadow-inner">
                    <div
                      className="h-full bg-gradient-to-l from-amber-200 via-amber-400 to-orange-500 transition-transform duration-300 shadow-[0_0_10px_rgba(251,191,36,0.7)]"
                      style={{ width: `${tierPercent}%` }}
                    />
                  </div>
                  <span dir="ltr" className="text-[10px] game-num text-amber-200">
                    {battlePass.xpIntoCurrentTier}/{battlePass.xpPerTier} XP
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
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
                <span className="inline-flex items-center gap-1">
                  <GameIcon name="sparkle" className="h-3.5 w-3.5" /> فعال‌سازی گذرنامه طلایی
                </span>
                <span className="game-num text-amber-100 inline-flex items-center gap-0.5">
                  (<GameIcon name="crystal" className="h-3 w-3" /> {battlePass.premiumCostCrystals})
                </span>
              </GameButton>
            ) : battlePass?.isPremium ? (
              <span className="px-3 py-1 rounded border border-amber-300/70 bg-amber-500/20 text-[10px] font-black text-amber-200 inline-flex items-center gap-1">
                <GameIcon name="crown" className="h-3.5 w-3.5" /> گذرنامه طلایی فعال است
              </span>
            ) : null}

            <GameButton
              variant="crimson"
              size="xs"
              onClick={() => {
                soundManager.playSfx('ui_click');
                onClose();
              }}
            >
              بستن ✕
            </GameButton>
          </div>
        </div>

        {/* بدنه ریل ۲۰ سطح با برچسب ردیف‌ها و دکمه‌های فلش حجاری‌شده */}
        <div className="flex-1 min-h-0 flex items-stretch gap-2 overflow-hidden">
          {/* برچسب ردیف طلایی / سطح / رایگان */}
          <div className="shrink-0 w-[80px] flex flex-col justify-between py-2 text-center">
            <div
              className="h-[116px] p-[2px]"
              style={{
                clipPath: CARD_CLIP,
                background: 'linear-gradient(180deg, #fef08a 0%, #b45309 65%, #451a03 100%)',
              }}
            >
              <div
                className="w-full h-full flex flex-col items-center justify-center px-1"
                style={{
                  clipPath: CARD_INNER_CLIP,
                  background: 'linear-gradient(180deg, rgba(120,53,15,0.65) 0%, rgba(24,14,8,0.95) 100%)',
                }}
              >
                <GameIcon name="crown" className="h-6 w-6" />
                <span className="text-[10.5px] font-black text-amber-200 mt-1.5 game-title-stroke">
                  ردیف طلایی
                </span>
              </div>
            </div>

            <div className="h-[42px] flex items-center justify-center">
              <span className="text-[10px] font-black text-amber-300/90 game-title-stroke">
                سطح فصل
              </span>
            </div>

            <div
              className="h-[116px] p-[2px]"
              style={{
                clipPath: CARD_CLIP,
                background: 'linear-gradient(180deg, #cbd5e1 0%, #64748b 65%, #1e293b 100%)',
              }}
            >
              <div
                className="w-full h-full flex flex-col items-center justify-center px-1"
                style={{
                  clipPath: CARD_INNER_CLIP,
                  background: 'linear-gradient(180deg, rgba(51,65,85,0.65) 0%, rgba(12,16,26,0.95) 100%)',
                }}
              >
                <GameIcon name="gift" className="h-6 w-6" />
                <span className="text-[10.5px] font-black text-slate-200 mt-1.5 game-title-stroke">
                  رایگان
                </span>
              </div>
            </div>
          </div>

          {/* ریل افقی با دکمه‌های فلش چپ و راست و قابلیت Drag-to-Scroll */}
          <div className="relative flex-1 min-w-0 flex items-center">
            {/* دکمه اسکرول به راست (در RTL به سمت شروع) */}
            <button
              type="button"
              aria-label="مشاهده سطوح قبلی"
              onClick={() => scrollRail('right')}
              className="absolute right-0.5 top-1/2 -translate-y-1/2 z-30 h-11 w-8 flex items-center justify-center p-[2px] cursor-pointer hover:brightness-125 active:scale-95 transition"
              style={{
                clipPath: 'polygon(0 18%, 100% 0, 100% 100%, 0 82%)',
                background: 'linear-gradient(180deg, #fef08a 0%, #b45309 65%, #451a03 100%)',
                filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.9))',
              }}
            >
              <div
                className="w-full h-full flex items-center justify-center bg-[#18120c] text-amber-300 text-base font-black"
                style={{ clipPath: 'polygon(0 18%, 100% 0, 100% 100%, 0 82%)' }}
              >
                ›
              </div>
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
                'flex-1 min-w-0 h-full overflow-x-auto overflow-y-hidden bp-rail-scroll px-10 pb-2 select-none',
                isDragging ? 'cursor-grabbing' : 'cursor-grab',
              ].join(' ')}
            >
              {isLoading && !battlePass ? (
                <div className="h-full flex items-center justify-center text-xs text-neutral-300">
                  در حال بارگذاری گذرنامه فصل...
                </div>
              ) : (
                <div className="relative flex items-stretch gap-2.5 h-full w-max px-1">
                  {/* خط پیشرفت افقی متصل‌کننده تمام ۲۰ مدالیون */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 right-[52px] left-[52px] h-[6px] rounded-full bg-black/85 border border-amber-500/25 overflow-hidden z-0 shadow-inner"
                  >
                    <div
                      className="h-full bg-gradient-to-l from-amber-200 via-amber-400 to-orange-500 shadow-[0_0_12px_rgba(251,191,36,0.9)] transition-transform duration-300"
                      style={{ width: `${unlockedRatio}%` }}
                    />
                  </div>

                  {battlePass?.tiers.map((t) => (
                    <div
                      key={t.tier}
                      className="relative z-10 flex flex-col justify-between py-2 items-center shrink-0"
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
              )}
            </div>

            {/* دکمه اسکرول به چپ (در RTL به سمت سطوح بالاتر) */}
            <button
              type="button"
              aria-label="مشاهده سطوح بعدی"
              onClick={() => scrollRail('left')}
              className="absolute left-0.5 top-1/2 -translate-y-1/2 z-30 h-11 w-8 flex items-center justify-center p-[2px] cursor-pointer hover:brightness-125 active:scale-95 transition"
              style={{
                clipPath: 'polygon(0 0, 100% 18%, 100% 82%, 0 100%)',
                background: 'linear-gradient(180deg, #fef08a 0%, #b45309 65%, #451a03 100%)',
                filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.9))',
              }}
            >
              <div
                className="w-full h-full flex items-center justify-center bg-[#18120c] text-amber-300 text-base font-black"
                style={{ clipPath: 'polygon(0 0, 100% 18%, 100% 82%, 0 100%)' }}
              >
                ‹
              </div>
            </button>
          </div>
        </div>

        <div className="shrink-0 pt-2 border-t border-amber-400/20 flex items-center justify-between text-[9.5px] text-amber-100/80 font-bold">
          <span>کسب XP: مأموریت‌های روزانه • برد PvP (+۲۵ XP) • باخت PvP (+۱۰ XP)</span>
          <span>برای جابه‌جایی ریل، با موس یا لمس بکشید • هر سطح با ۱۰۰ XP باز می‌شود</span>
        </div>
      </GamePanel>
    </div>
  );
}
