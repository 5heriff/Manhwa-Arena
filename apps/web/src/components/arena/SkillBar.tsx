import {
  BattleUnit,
  CHARACTER_BY_ID,
  SkillDef,
  SkillSlot,
} from '@manhwa-arena/shared';
import { formatFaNumber } from '../../utils/format';
import { GameIcon } from '../game-ui';

interface SkillBarProps {
  caster: BattleUnit | null;
  teamEnergy: number;
  isMyTurn: boolean;
  isAnimating: boolean;
  selectedSkillSlot: SkillSlot | null;
  onSelectSkill: (slot: SkillSlot, skill: SkillDef) => void;
  onCancelTarget: () => void;
}

const SLOT_META: Array<{ slot: SkillSlot; labelFa: string; accent: string }> = [
  { slot: 'basic', labelFa: 'پایه', accent: 'from-slate-800 to-slate-900 border-slate-600/60' },
  { slot: 'tactical', labelFa: 'تاکتیکی', accent: 'from-indigo-900/90 to-slate-900 border-indigo-400/60' },
  { slot: 'ultimate', labelFa: 'اولتیمیت', accent: 'from-amber-900/80 via-purple-900/80 to-slate-950 border-amber-400/80' },
];

export function SkillBar({
  caster,
  teamEnergy,
  isMyTurn,
  isAnimating,
  selectedSkillSlot,
  onSelectSkill,
  onCancelTarget,
}: SkillBarProps) {
  if (!caster) {
    return (
      <div className="px-3 py-3 bg-neutral-950/95 border-t border-white/10 text-center text-xs text-neutral-400">
        روی یکی از کاراکترهای خودی کلیک کنید تا مهارت‌هایش نمایش داده شود.
      </div>
    );
  }

  const charDef = CHARACTER_BY_ID.get(caster.characterId);
  if (!charDef) return null;

  const isCC = caster.statuses.some((s) => s.id === 'stun' || s.id === 'freeze');
  const activeSkill = selectedSkillSlot ? charDef.skills[selectedSkillSlot] : null;

  return (
    <div className="px-2.5 pt-2 pb-3 bg-neutral-950/95 border-t border-white/10 space-y-2">
      {/* هدر کاراکتر انتخاب‌شده یا راهنمای هدف‌گیری */}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-extrabold text-white truncate">{charDef.nameFa}</span>
          {isCC && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
              گیج / منجمد
            </span>
          )}
        </div>

        {activeSkill ? (
          <button
            type="button"
            onClick={onCancelTarget}
            className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30"
          >
            لغو هدف‌گیری ✕
          </button>
        ) : (
          <span className="text-[10px] text-neutral-400">مهارت را انتخاب کنید</span>
        )}
      </div>

      {/* توضیح مهارت انتخاب‌شده برای هدف‌گیری */}
      {activeSkill && (
        <div className="rounded-lg bg-amber-500/10 border border-amber-400/30 px-2.5 py-1.5 text-[10px] text-amber-200 leading-relaxed">
          <span className="font-bold">
            {activeSkill.target === 'single_enemy'
              ? 'یک دشمن را برای حمله انتخاب کنید: '
              : 'یک هم‌تیمی را انتخاب کنید: '}
          </span>
          {activeSkill.descriptionFa}
        </div>
      )}

      {/* ۳ دکمه مهارت */}
      <div className="grid grid-cols-3 gap-1.5">
        {SLOT_META.map(({ slot, labelFa, accent }) => {
          const skill = charDef.skills[slot];
          const cd = caster.cooldowns[slot];
          const auraCost = skill.auraCost ?? 0;
          const notEnoughEnergy = teamEnergy < skill.energyCost;
          const notEnoughAura = caster.aura < auraCost;
          const disabled =
            !isMyTurn ||
            isAnimating ||
            !caster.alive ||
            isCC ||
            cd > 0 ||
            notEnoughEnergy ||
            notEnoughAura;

          const isPicked = selectedSkillSlot === slot;

          return (
            <button
              key={slot}
              type="button"
              disabled={disabled}
              onClick={() => onSelectSkill(slot, skill)}
              title={skill.descriptionFa}
              className={[
                'relative flex flex-col justify-between rounded-xl border p-2 text-right transition-all min-h-[82px]',
                `bg-gradient-to-b ${accent}`,
                isPicked ? 'ring-2 ring-amber-400 scale-[1.02]' : '',
                disabled
                  ? 'opacity-40 cursor-not-allowed'
                  : 'hover:brightness-125 active:scale-95 cursor-pointer',
                slot === 'ultimate' && !disabled ? 'animate-aura-ready' : '',
              ].join(' ')}
            >
              <div className="flex items-center justify-between gap-1 w-full">
                <span className="text-[9px] font-bold text-neutral-300">{labelFa}</span>
                {slot === 'ultimate' ? (
                  <span className="text-[9px] font-extrabold px-1 py-0.5 rounded bg-amber-400/20 text-amber-300">
                    <GameIcon name="lightning" className="h-2.5 w-2.5 inline ml-0.5" />
                    {auraCost}
                  </span>
                ) : (
                  <span className="text-[9px] font-extrabold px-1 py-0.5 rounded bg-sky-400/20 text-sky-300">
                    <GameIcon name="crystal" className="h-2.5 w-2.5 inline ml-0.5" />
                    {skill.energyCost}
                  </span>
                )}
              </div>

              <div className="text-[11px] font-extrabold text-white leading-snug line-clamp-2 my-1">
                {skill.nameFa}
              </div>

              <div className="flex items-center justify-between text-[9px] text-neutral-400 w-full">
                <span>
                  {skill.target === 'all_enemies'
                    ? 'همه دشمنان'
                    : skill.target === 'all_allies'
                      ? 'کل تیم'
                      : skill.target === 'self'
                        ? 'خودش'
                        : skill.target === 'lowest_hp_ally'
                          ? 'کم‌جان‌ترین'
                          : skill.target === 'single_ally'
                            ? 'تک‌هم‌تیمی'
                            : 'تک‌هدف'}
                </span>
                {cd > 0 && (
                  <span className="font-bold text-rose-300 bg-rose-950/90 px-1 rounded game-num">
                    {formatFaNumber(cd)} نوبت
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
