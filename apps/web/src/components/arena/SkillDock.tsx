import {
  BattleUnit,
  CHARACTER_BY_ID,
  MAX_AURA,
  MAX_ENERGY,
  SkillDef,
  SkillSlot,
} from '@manhwa-arena/shared';
import type { SelectedSkillAction } from '../../store/battleStore';
import { FACTION_VISUALS, RARITY_VISUALS } from './constants';

interface SkillDockProps {
  units: BattleUnit[];
  teamEnergy: number;
  isMyTurn: boolean;
  isAnimating: boolean;
  selectedAction: SelectedSkillAction | null;
  onSkillClick: (caster: BattleUnit, slot: SkillSlot, skill: SkillDef) => void;
}

const SLOTS: Array<{ slot: SkillSlot; labelFa: string }> = [
  { slot: 'basic', labelFa: 'پایه' },
  { slot: 'tactical', labelFa: 'تاکتیکی' },
  { slot: 'ultimate', labelFa: 'اولتیمیت' },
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
      className="h-[24%] min-h-[136px] w-full bg-gradient-to-t from-[#06070d] via-[#0d0f1b]/95 to-[#121426]/90 border-t border-white/15 px-3 py-2 flex items-stretch gap-2.5 shadow-[0_-12px_30px_rgba(0,0,0,0.75)] z-30"
    >
      {/* منتهی‌الیه چپ سینی: نوار عمودی آبی انرژی تیمی (۰ تا ۶) با الماس عدد انرژی در پایین */}
      <div className="shrink-0 w-12 flex flex-col items-center justify-between py-1 px-1.5 rounded-xl bg-black/55 border border-sky-400/25">
        <span className="text-[9px] font-extrabold text-sky-300 tracking-tight">
          انرژی
        </span>

        {/* ۶ خانه عمودی نوار انرژی */}
        <div className="flex-1 w-4 my-1 flex flex-col-reverse gap-0.5 justify-center">
          {Array.from({ length: MAX_ENERGY }).map((_, idx) => {
            const filled = idx < teamEnergy;
            return (
              <div
                key={idx}
                className={[
                  'w-full flex-1 rounded-[3px] border transition-all duration-200',
                  filled
                    ? 'bg-gradient-to-t from-sky-500 to-cyan-300 border-sky-200/80 shadow-[0_0_8px_rgba(56,189,248,0.85)]'
                    : 'bg-neutral-900 border-white/10',
                ].join(' ')}
              />
            );
          })}
        </div>

        {/* الماس عدد انرژی در پایین نوار */}
        <div className="relative h-7 w-7 flex items-center justify-center mt-0.5">
          <div className="absolute inset-0 rotate-45 rounded-[5px] bg-gradient-to-br from-cyan-400 to-blue-600 border border-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.75)]" />
          <span className="relative z-10 text-xs font-black text-neutral-950 tabular-nums">
            {teamEnergy}
          </span>
        </div>
      </div>

      {/* ۳ گروه مجزا کنار هم برای ۳ کاراکتر تیم خودی (نمایش هم‌زمان همه ۹ مهارت) */}
      <div className="flex-1 grid grid-cols-3 gap-2.5 min-w-0">
        {units.map((unit) => {
          const charDef = CHARACTER_BY_ID.get(unit.characterId);
          if (!charDef) return null;

          const factionVis = FACTION_VISUALS[charDef.faction];
          const rarityVis = RARITY_VISUALS[charDef.rarity];
          const isCC = unit.alive && unit.statuses.some((s) => s.id === 'stun' || s.id === 'freeze');
          const unitDisabled = !unit.alive || isCC;

          return (
            <div
              key={unit.instanceId}
              dir="rtl"
              className={[
                'flex items-stretch gap-1.5 rounded-xl bg-black/45 border border-white/10 p-1.5 min-w-0 transition-opacity',
                !unit.alive ? 'opacity-40 grayscale' : '',
              ].join(' ')}
            >
              {/* پورتریت مربعی کاراکتر */}
              <div
                className={[
                  'relative shrink-0 w-[64px] rounded-lg border flex flex-col items-center justify-between p-1 overflow-hidden',
                  `bg-gradient-to-b ${factionVis.cardGradient}`,
                  rarityVis.border,
                ].join(' ')}
              >
                <span className="text-2xl leading-none mt-1">{factionVis.icon}</span>
                <div className="w-full text-center">
                  <div className="text-[9px] font-extrabold text-white truncate leading-tight">
                    {charDef.nameFa}
                  </div>
                  <div className="text-[8px] font-bold text-violet-300 tabular-nums">
                    ⚡{unit.aura}/{MAX_AURA}
                  </div>
                </div>

                {isCC && (
                  <div className="absolute inset-0 bg-cyan-950/70 flex items-center justify-center">
                    <span className="text-[9px] font-black text-cyan-200">قفل</span>
                  </div>
                )}
                {!unit.alive && (
                  <div className="absolute inset-0 bg-black/75 flex items-center justify-center">
                    <span className="text-[9px] font-black text-rose-400">حذف</span>
                  </div>
                )}
              </div>

              {/* ۳ کارت مهارت عمودی کنار پورتریت */}
              <div className="flex-1 grid grid-cols-3 gap-1 min-w-0">
                {SLOTS.map(({ slot, labelFa }) => {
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

                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={!usable}
                      onClick={() => onSkillClick(unit, slot, skill)}
                      title={`${skill.nameFa} — ${skill.descriptionFa}`}
                      className={[
                        'relative flex flex-col justify-between rounded-lg border-2 p-1 text-right transition-all duration-150 overflow-hidden',
                        isUlt
                          ? 'bg-gradient-to-b from-amber-950/85 via-purple-950/85 to-slate-950'
                          : slot === 'tactical'
                            ? 'bg-gradient-to-b from-indigo-950/90 to-slate-950'
                            : 'bg-gradient-to-b from-slate-800/90 to-slate-950',
                        // حاشیه سبز روشن برای کارت قابل استفاده و طلایی درخشان برای اولتیمیت آماده
                        usable
                          ? isUlt
                            ? 'border-amber-400 animate-aura-ready cursor-pointer hover:brightness-120'
                            : 'border-emerald-400/90 shadow-[0_0_10px_rgba(52,211,153,0.28)] cursor-pointer hover:brightness-120'
                          : 'border-white/10 opacity-40 cursor-not-allowed',
                        // بالا آمدن و هایلایت کارت هنگام انتخاب
                        isSelected
                          ? '-translate-y-2.5 ring-2 ring-white brightness-125 z-20 shadow-[0_8px_20px_rgba(251,191,36,0.5)]'
                          : '',
                      ].join(' ')}
                    >
                      {/* بج هزینه انرژی یا Aura 100 در گوشه بالا */}
                      <div className="flex items-center justify-between gap-0.5 w-full">
                        <span className="text-[7px] font-bold text-neutral-300 truncate">
                          {labelFa}
                        </span>
                        {isUlt ? (
                          <span className="shrink-0 text-[8px] font-black px-1 py-[1px] rounded bg-amber-400 text-neutral-950 leading-none">
                            ⚡{auraCost}
                          </span>
                        ) : (
                          <span className="shrink-0 text-[8px] font-black px-1 py-[1px] rounded bg-sky-400 text-neutral-950 leading-none">
                            {skill.energyCost}
                          </span>
                        )}
                      </div>

                      {/* نام کوتاه مهارت */}
                      <div className="text-[9px] font-extrabold text-white leading-tight line-clamp-2 my-auto">
                        {skill.nameFa}
                      </div>

                      {/* نشانگر نوع هدف */}
                      <div className="text-[7px] text-neutral-400 truncate">
                        {skill.target === 'all_enemies'
                          ? 'همه دشمنان'
                          : skill.target === 'all_allies'
                            ? 'کل تیم'
                            : skill.target === 'self'
                              ? 'خودش'
                              : skill.target === 'lowest_hp_ally'
                                ? 'کم‌جان‌ترین'
                                : skill.target === 'single_ally'
                                  ? 'یک یار'
                                  : 'تک‌هدف'}
                      </div>

                      {/* پوشش کول‌داون */}
                      {cd > 0 && (
                        <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center">
                          <span className="text-base font-black text-rose-400 leading-none">
                            {cd}
                          </span>
                          <span className="text-[7px] text-neutral-300 mt-0.5">
                            نوبت
                          </span>
                        </div>
                      )}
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
