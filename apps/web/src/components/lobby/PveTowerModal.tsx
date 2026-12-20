import { useEffect } from 'react';
import {
  CHARACTER_BY_ID,
  CHEST_LABELS_FA,
  PVE_STAGES,
  type PveStageDef,
} from '@manhwa-arena/shared';
import { FACTION_VISUALS } from '../arena/constants';
import { SmartImage } from '../common/SmartImage';
import { GameButton, GameIcon, GamePanel } from '../game-ui';
import { getCharacterPortraitUrl } from '../../utils/assets';
import { soundManager } from '../../utils/soundManager';

interface PveTowerModalProps {
  maxStageUnlocked: number;
  connected: boolean;
  onStartStage: (stage: number) => void;
  onClose: () => void;
}

export function PveTowerModal({
  maxStageUnlocked,
  connected,
  onStartStage,
  onClose,
}: PveTowerModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const safeUnlocked = Math.max(1, maxStageUnlocked);
  const completedCount = Math.min(PVE_STAGES.length, Math.max(0, safeUnlocked - 1));

  const renderStageCard = (stageDef: PveStageDef) => {
    const isLocked = stageDef.stage > safeUnlocked;
    const isCurrent = stageDef.stage === safeUnlocked;
    const isCompleted = stageDef.stage < safeUnlocked;
    const isBoss = stageDef.isBoss;

    return (
      <div
        key={stageDef.stage}
        className={[
          'relative flex flex-col justify-between border-2 p-2.5 transition-all overflow-hidden',
          isLocked
            ? 'bg-neutral-950/85 border-white/15 opacity-62'
            : isBoss
              ? 'bg-gradient-to-b from-amber-950/85 via-rose-950/80 to-slate-950/95 border-amber-400/90 shadow-[0_0_24px_rgba(245,158,11,0.3)]'
              : isCurrent
                ? 'bg-gradient-to-b from-violet-950/88 via-indigo-950/80 to-slate-950/95 border-violet-400/80 shadow-[0_0_18px_rgba(139,92,246,0.28)]'
                : 'bg-gradient-to-b from-emerald-950/50 via-slate-900/85 to-slate-950/95 border-emerald-400/45',
        ].join(' ')}
        style={{
          clipPath: 'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)',
        }}
      >
        {/* سربرگ مرحله */}
        <div>
          <div className="flex items-center justify-between gap-1 mb-1.5">
            <span
              className={[
                'text-[9px] font-black px-1.5 py-0.5 rounded-md border whitespace-nowrap',
                isBoss
                  ? 'bg-amber-400/20 text-amber-200 border-amber-400/60'
                  : 'bg-white/10 text-neutral-200 border-white/15',
              ].join(' ')}
            >
              {isBoss ? <span className="inline-flex items-center gap-1"><GameIcon name="crown" className="h-3 w-3" /> باس نهایی</span> : `مرحله ${stageDef.stage}`}
            </span>

            {isLocked ? (
              <span className="text-[9px] font-bold text-neutral-400 inline-flex items-center gap-0.5"><GameIcon name="lock" className="h-2.5 w-2.5" /> قفل</span>
            ) : isCompleted ? (
              <span className="text-[9px] font-bold text-emerald-300">✓ فتح‌شده</span>
            ) : (
              <span className="text-[9px] font-black text-amber-300 animate-pulse">
                آماده
              </span>
            )}
          </div>

          <h3
            className={[
              'text-xs font-black leading-tight mb-0.5',
              isBoss ? 'text-amber-200' : 'text-white',
            ].join(' ')}
          >
            {stageDef.titleFa}
          </h3>
          <p className="text-[9px] text-neutral-400 leading-snug line-clamp-2 min-h-[26px]">
            {stageDef.subtitleFa}
          </p>

          {/* ترکیب تیم حریف */}
          <div className="mt-2 rounded-xl bg-black/40 border border-white/10 p-1.5 space-y-1">
            <div className="flex items-center justify-between text-[9px] text-neutral-400 px-0.5">
              <span>تیم حریف</span>
              <span className="font-black text-rose-300 tabular-nums">
                Lv.{stageDef.enemyLevel}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1">
              {stageDef.enemies.map((enemy) => {
                const def = CHARACTER_BY_ID.get(enemy.characterId);
                const factionIcon = def ? FACTION_VISUALS[def.faction].icon : 'swords';
                return (
                  <div
                    key={enemy.characterId}
                    className="flex flex-col items-center gap-0.5 min-w-0"
                    title={def ? `${def.nameFa} (Lv.${enemy.level})` : enemy.characterId}
                  >
                    <div
                      className={[
                        'relative w-full aspect-square rounded-lg overflow-hidden border bg-slate-900/90 flex items-center justify-center',
                        isBoss ? 'border-amber-400/50' : 'border-white/15',
                      ].join(' ')}
                    >
                      <SmartImage
                        src={getCharacterPortraitUrl(enemy.characterId)}
                        alt={def?.nameFa ?? enemy.characterId}
                        className={[
                          'w-full h-full object-cover object-top',
                          isLocked ? 'grayscale opacity-70' : '',
                        ].join(' ')}
                        fallback={<GameIcon name={factionIcon} className="h-5 w-5" />}
                      />
                    </div>
                    <span className="text-[8px] font-bold text-neutral-300 truncate max-w-full">
                      {def?.nameFa.split(' ')[0] ?? ''}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* جوایز مرحله */}
          <div className="mt-2 space-y-1">
            <div className="text-[9px] font-bold text-neutral-400">جوایز پیروزی:</div>
            <div className="flex flex-wrap gap-1">
              <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[9px] font-black tabular-nums inline-flex items-center gap-0.5">
                <GameIcon name="gold" className="h-3 w-3" /> {stageDef.rewards.gold.toLocaleString('fa-IR')}
              </span>
              {stageDef.rewards.crystals && (
                <span className="px-1.5 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[9px] font-black tabular-nums inline-flex items-center gap-0.5">
                  <GameIcon name="crystal" className="h-3 w-3" /> {stageDef.rewards.crystals.toLocaleString('fa-IR')}
                </span>
              )}
              {stageDef.rewards.chestType && (
                <span className="px-1.5 py-0.5 rounded-md bg-violet-500/20 border border-violet-400/45 text-violet-200 text-[9px] font-black inline-flex items-center gap-0.5">
                  <GameIcon name="gift" className="h-3 w-3" /> {CHEST_LABELS_FA[stageDef.rewards.chestType].replace('صندوقچه ', 'صندوق ')}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* دکمه ورود */}
        <GameButton
          variant={
            isLocked || !connected
              ? 'stone'
              : isBoss
                ? 'gold'
                : isCurrent
                  ? 'arcane'
                  : 'emerald'
          }
          size="xs"
          fullWidth
          disabled={isLocked || !connected}
          onClick={() => {
            soundManager.playSfx('ui_click');
            onStartStage(stageDef.stage);
            onClose();
          }}
          className="mt-2.5"
        >
          {isLocked ? (
            <span className="inline-flex items-center gap-1">قفل شده <GameIcon name="lock" className="h-3 w-3" /></span>
          ) : !connected ? (
            'قطع ارتباط'
          ) : isBoss ? (
            <span className="inline-flex items-center gap-1"><GameIcon name="swords" className="h-3.5 w-3.5" /> نبرد با باس</span>
          ) : isCompleted ? (
            'تکرار مرحله'
          ) : (
            <span className="inline-flex items-center gap-1"><GameIcon name="swords" className="h-3.5 w-3.5" /> شروع نبرد</span>
          )}
        </GameButton>
      </div>
    );
  };

  return (
    <div
      className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <GamePanel
        dir="rtl"
        variant="arcane"
        chamfer="lg"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[960px]"
        contentClassName="p-4 flex flex-col gap-3"
      >
        {/* سربرگ مودال */}
        <div className="flex items-center justify-between gap-3 border-b border-amber-400/25 pb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 bg-gradient-to-br from-violet-600/60 to-amber-500/50 border border-amber-400/60 flex items-center justify-center shadow" style={{ clipPath: 'polygon(6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 6px)' }}>
              <GameIcon name="tower" className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-black text-amber-100 game-title-stroke">
                برج چالش (مراحل داستانی PvE)
              </h2>
              <p className="text-[11px] text-neutral-300">
                با شکست هر مرحله، طبقه بعدی باز می‌شود و جوایز مستقیماً به حساب شما اضافه می‌گردند.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400/45 text-amber-200 text-[11px] game-num">
              مرحله باز: {safeUnlocked}/{PVE_STAGES.length}
            </span>
            <span className="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] game-num">
              فتح‌شده: {completedCount}
            </span>
            <GameButton
              variant="crimson"
              size="xs"
              onClick={() => {
                soundManager.playSfx('ui_click');
                onClose();
              }}
              title="بستن"
            >
              ✕
            </GameButton>
          </div>
        </div>

        {/* ۵ کارت مرحله */}
        <div className="grid grid-cols-5 gap-2.5 items-stretch">
          {PVE_STAGES.map(renderStageCard)}
        </div>

        {/* توضیح کوتاه پایین */}
        <div className="flex items-center justify-between text-[10px] text-neutral-300 pt-1">
          <span className="inline-flex items-center gap-1">
            <GameIcon name="bulb" className="h-3.5 w-3.5" /> در مراحل برج چالش کاپ رتبه‌بندی کم یا زیاد نمی‌شود؛ فقط جوایز سکه، کریستال و صندوقچه اعطا می‌گردد.
          </span>
          <span className="text-amber-200/80 font-bold">تیم فعال شما وارد نبرد می‌شود</span>
        </div>
      </GamePanel>
    </div>
  );
}
