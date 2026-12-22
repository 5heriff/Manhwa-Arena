import {
  BattleUnit,
  CHARACTER_BY_ID,
  MAX_AURA,
  SkillDef,
  SkillSlot,
} from '@manhwa-arena/shared';
import type { SelectedSkillAction } from '../../store/battleStore';
import {
  getCharacterPortraitUrl,
  getCharacterUltPanelUrl,
  getSkillIconUrl,
} from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { SmartImage } from '../common/SmartImage';
import { GameIcon } from '../game-ui';
import { FACTION_VISUALS } from './constants';
import { EnergyVial } from './EnergyVial';

interface SkillDockProps {
  units: BattleUnit[];
  teamEnergy: number;
  isMyTurn: boolean;
  isAnimating: boolean;
  selectedAction: SelectedSkillAction | null;
  onSkillClick: (caster: BattleUnit, slot: SkillSlot, skill: SkillDef) => void;
}

const SLOTS: Array<{ slot: SkillSlot; labelFa: string; tiltClass: string }> = [
  { slot: 'basic', labelFa: 'پایه', tiltClass: '-rotate-[2deg] hover:rotate-0' },
  { slot: 'tactical', labelFa: 'تاکتیکی', tiltClass: 'rotate-0 -translate-y-0.5' },
  { slot: 'ultimate', labelFa: 'اولتیمیت', tiltClass: 'rotate-[2deg] hover:rotate-0' },
];

export function SkillDock({
  units,
  teamEnergy,
  isMyTurn,
  isAnimating,
  selectedAction,
  onSkillClick,
}: SkillDockProps) {
  return (
    <div
      dir="ltr"
      className="relative h-[22%] min-h-[124px] w-full max-w-full overflow-visible px-2.5 pt-1.5 pb-1.5 flex items-stretch gap-2 z-30 select-none"
    >
      {/* پایه یکپارچه سنگی-برنزی حجاری‌شده در پایین صفحه */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 top-[6px] z-0"
        style={{
          background:
            'linear-gradient(180deg, #1d1816 0%, #12111b 22%, #0a0b13 72%, #06060b 100%)',
          boxShadow:
            '0 -12px 30px rgba(0,0,0,0.75), inset 0 2px 0 rgba(235, 198, 120, 0.45), inset 0 6px 14px rgba(0,0,0,0.6)',
        }}
      >
        {/* لبه برنزی پخ‌خورده بالای سینی */}
        <div
          className="absolute inset-x-0 top-0 h-[5px]"
          style={{
            background:
              'linear-gradient(90deg, #3b2810 0%, #c89843 18%, #f3d28e 50%, #c89843 82%, #3b2810 100%)',
            borderTop: '1.5px solid #07070d',
            borderBottom: '1.5px solid #07070d',
          }}
        />
        {/* بافت سنگ ابسیدین ریز روی سینی */}
        <svg
          aria-hidden="true"
          className="absolute inset-0 h-full w-full opacity-25"
          preserveAspectRatio="none"
          viewBox="0 0 600 120"
        >
          <defs>
            <pattern id="dock-stone" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M0 16 L16 0 M16 32 L32 16" stroke="#fde68a" strokeOpacity="0.06" strokeWidth="0.8" />
              <circle cx="8" cy="24" r="0.7" fill="#ffffff" fillOpacity="0.08" />
            </pattern>
          </defs>
          <rect width="600" height="120" fill="url(#dock-stone)" />
        </svg>
        {/* میخ‌پرچ‌های تزئینی لبه سینی */}
        {['left-3', 'left-[33%]', 'left-[66%]', 'right-3'].map((pos) => (
          <span
            key={pos}
            className={`absolute top-[7px] ${pos} h-2 w-2 rounded-full border border-[#07070d]`}
            style={{
              background: 'radial-gradient(circle at 35% 30%, #fef08a, #9a6c22 70%, #3d2608)',
            }}
          />
        ))}
      </div>

      {/* سمت چپ سینی: لوله شیشه‌ای انرژی عمودی + الماس عدد */}
      <EnergyVial energy={teamEnergy} />

      {/* ۳ بخش قهرمان کنار هم روی پایه واحد */}
      <div className="relative z-10 flex-1 min-w-0 grid grid-cols-3 gap-1.5 items-stretch pt-0.5 overflow-visible">
        {units.map((unit, unitIdx) => {
          const charDef = CHARACTER_BY_ID.get(unit.characterId);
          if (!charDef) return null;

          const factionVis = FACTION_VISUALS[charDef.faction];
          const isCC = unit.alive && unit.statuses.some((s) => s.id === 'stun' || s.id === 'freeze');
          const unitDisabled = !unit.alive || isCC;
          const auraFull = unit.alive && unit.aura >= MAX_AURA;

          return (
            <div
              key={unit.instanceId}
              dir="rtl"
              className={[
                'relative flex items-center gap-1 min-w-0 px-1 pt-1 pb-0.5 transition-opacity overflow-visible',
                unitIdx < 2 ? 'border-l border-amber-500/20' : '',
                !unit.alive ? 'opacity-40 grayscale' : '',
              ].join(' ')}
            >
              {/* قاب مدالیونی پورتریت قهرمان */}
              <div className="relative shrink-0 w-[52px] flex flex-col items-center justify-center -mt-2">
                <div
                  className={[
                    'relative h-[50px] w-[50px] rounded-full p-[2.5px] transition-all',
                    auraFull ? 'animate-ult-flame' : '',
                  ].join(' ')}
                  style={{
                    background: auraFull
                      ? 'conic-gradient(from 0deg, #fef08a, #f59e0b, #ea580c, #fde047, #fef08a)'
                      : 'linear-gradient(155deg, #f3d28e 0%, #9a6c22 50%, #3a2409 100%)',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.92), 0 0 0 1.5px #07070d',
                  }}
                >
                  <div className="relative h-full w-full rounded-full overflow-hidden bg-[#0b0d18] border border-black/80 flex items-center justify-center">
                    <SmartImage
                      src={getCharacterPortraitUrl(unit.characterId)}
                      alt={charDef.nameFa}
                      className="w-full h-full object-cover object-top pointer-events-none"
                      fallback={<GameIcon name={factionVis.icon} className="h-6 w-6" />}
                    />
                    {isCC && (
                      <div className="absolute inset-0 z-20 bg-cyan-950/75 flex items-center justify-center">
                        <span className="text-[8.5px] font-black text-cyan-200 game-title-stroke">قفل</span>
                      </div>
                    )}
                    {!unit.alive && (
                      <div className="absolute inset-0 z-20 bg-black/80 flex items-center justify-center">
                        <span className="text-[8.5px] font-black text-rose-400 game-title-stroke">حذف</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* بج کوچک بیداری (Aura) چسبیده پایین مدالیون */}
                <div
                  className="relative z-20 -mt-2 px-1.5 py-[1px] rounded-full border border-[#07070d] flex items-center gap-0.5 shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                  style={{
                    background: auraFull
                      ? 'linear-gradient(180deg, #fde047, #d97706)'
                      : 'linear-gradient(180deg, #4c1d95, #1e1b4b)',
                  }}
                >
                  <GameIcon name="lightning" className="h-2.5 w-2.5" />
                  <span className="text-[8.5px] game-num text-white leading-none">
                    {unit.aura}
                  </span>
                </div>

                <div className="mt-0.5 text-[7.5px] font-black text-amber-50 truncate max-w-[52px] leading-none game-title-stroke">
                  {charDef.nameFa}
                </div>
              </div>

              {/* ۳ کارت مهارت نقاشی‌شده که کاملاً داخل عرض کادر جا می‌گیرند */}
              <div className="flex-1 min-w-0 grid grid-cols-3 gap-1 items-end -mt-3">
                {SLOTS.map(({ slot, labelFa, tiltClass }) => {
                  const skill = charDef.skills[slot];
                  const cd = unit.cooldowns[slot];
                  const auraCost = skill.auraCost ?? 0;
                  const isUlt = slot === 'ultimate';

                  const canAfford =
                    teamEnergy >= skill.energyCost && unit.aura >= auraCost;
                  const usable =
                    isMyTurn &&
                    !isAnimating &&
                    !unitDisabled &&
                    cd === 0 &&
                    canAfford;

                  const isSelected =
                    selectedAction?.casterId === unit.instanceId &&
                    selectedAction?.skillSlot === slot;

                  const frameBg = isSelected
                    ? 'linear-gradient(180deg, #ffffff 0%, #fde047 45%, #f59e0b 100%)'
                    : usable
                      ? isUlt
                        ? 'linear-gradient(180deg, #fef08a 0%, #f59e0b 48%, #c2410c 100%)'
                        : 'linear-gradient(180deg, #a7f3d0 0%, #10b981 52%, #047857 100%)'
                      : 'linear-gradient(180deg, #646b82 0%, #313547 55%, #171923 100%)';

                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={!usable}
                      onClick={() => onSkillClick(unit, slot, skill)}
                      title={`${skill.nameFa} — ${skill.descriptionFa}`}
                      className={[
                        'group relative w-full min-w-0 h-[96px] flex flex-col p-[2px] transition-all duration-150 origin-bottom',
                        isSelected
                          ? 'rotate-0 -translate-y-3 scale-[1.06] z-30'
                          : `${tiltClass} hover:-translate-y-2.5 hover:scale-[1.05] hover:z-20`,
                        usable
                          ? isUlt
                            ? 'cursor-pointer animate-ult-flame active:translate-y-0 active:scale-[0.98]'
                            : 'cursor-pointer animate-skill-ready active:translate-y-0 active:scale-[0.98]'
                          : isUlt
                            ? 'opacity-82 brightness-[0.84] saturate-[0.78] cursor-not-allowed'
                            : 'opacity-76 brightness-[0.8] saturate-[0.72] cursor-not-allowed',
                      ].join(' ')}
                      style={{
                        clipPath:
                          'polygon(7px 0, calc(100% - 7px) 0, 100% 7px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px), 0 7px)',
                        background: frameBg,
                        boxShadow: '0 6px 14px rgba(0,0,0,0.9)',
                      }}
                    >
                      {/* بدنه داخلی کارت مهارت */}
                      <div
                        className="relative flex-1 w-full overflow-hidden flex flex-col justify-between bg-[#0a0b14]"
                        style={{
                          clipPath:
                            'polygon(5px 0, calc(100% - 5px) 0, 100% 5px, 100% calc(100% - 5px), calc(100% - 5px) 100%, 5px 100%, 0 calc(100% - 5px), 0 5px)',
                        }}
                      >
                        {/* تصویر تمام‌کادر مهارت (WebP اختصاصی، وگرنه برش هنری زوم‌شده از ult_panel / portrait با فیلتر جناح) */}
                        <SmartImage
                          src={getSkillIconUrl(skill.id)}
                          alt={skill.nameFa}
                          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
                          fallback={
                            <div className="absolute inset-0 overflow-hidden">
                              <SmartImage
                                src={
                                  slot === 'ultimate'
                                    ? getCharacterUltPanelUrl(unit.characterId)
                                    : getCharacterPortraitUrl(unit.characterId)
                                }
                                alt={skill.nameFa}
                                className={[
                                  'w-full h-full object-cover pointer-events-none transition-transform',
                                  slot === 'basic'
                                    ? 'object-top scale-[1.28] contrast-110'
                                    : slot === 'tactical'
                                      ? 'object-center scale-[1.45] saturate-150 brightness-110'
                                      : 'object-center scale-[1.18] contrast-125 saturate-150',
                                ].join(' ')}
                                fallback={
                                  <div
                                    className="w-full h-full"
                                    style={{
                                      background: `linear-gradient(145deg, ${factionVis.vfxPrimary}55, ${factionVis.vfxDark})`,
                                    }}
                                  />
                                }
                              />
                              <div
                                aria-hidden="true"
                                className="absolute inset-0 pointer-events-none mix-blend-color opacity-45"
                                style={{
                                  background: `linear-gradient(160deg, ${factionVis.vfxPrimary}, ${factionVis.vfxSecondary} 65%, transparent)`,
                                }}
                              />
                            </div>
                          }
                        />

                        {/* سایه گرادیانی پایین کارت برای خوانایی نام مهارت */}
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-black/88 via-black/45 to-transparent" />

                        {/* بالای کارت: برچسب نوع مهارت + نگین هزینه انرژی/بیداری */}
                        <div className="relative z-10 flex items-start justify-between p-1 gap-0.5">
                          <span
                            className={[
                              'text-[7px] font-black px-1 py-[1px] rounded-[3px] leading-none border border-black/80',
                              isUlt
                                ? 'bg-amber-500/90 text-neutral-950'
                                : 'bg-black/70 text-amber-100',
                            ].join(' ')}
                          >
                            {labelFa}
                          </span>

                          {/* نگین هزینه انرژی یا Aura */}
                          <span
                            className="relative shrink-0 h-[20px] min-w-[20px] px-1 flex items-center justify-center border border-[#07070d] shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
                            style={{
                              clipPath:
                                'polygon(50% 0%, 100% 30%, 82% 100%, 18% 100%, 0% 30%)',
                              background: isUlt
                                ? 'linear-gradient(180deg, #fef08a 0%, #f59e0b 65%, #92400e 100%)'
                                : 'linear-gradient(180deg, #bae6fd 0%, #0284c7 65%, #1e3a8a 100%)',
                            }}
                          >
                            <span className="text-[9px] game-num text-white leading-none">
                              {isUlt ? auraCost : skill.energyCost}
                            </span>
                          </span>
                        </div>

                        {/* پایین کارت: نام کوتاه مهارت */}
                        <div className="relative z-10 px-1 pb-1 text-center">
                          <div className="text-[8.5px] font-black text-amber-50 leading-[1.15] line-clamp-2 game-title-stroke">
                            {skill.nameFa}
                          </div>
                        </div>

                        {/* پوشش کول‌داون */}
                        {cd > 0 && (
                          <div className="absolute inset-0 z-20 bg-black/78 flex flex-col items-center justify-center">
                            <span className="text-xl game-num-lg text-rose-400 leading-none">
                              {formatFaNumber(cd)}
                            </span>
                            <span className="text-[7.5px] font-black text-neutral-200 mt-0.5 game-title-stroke">
                              نوبت
                            </span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
