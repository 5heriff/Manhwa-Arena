import {
  BattleUnit,
  CHARACTER_BY_ID,
  CHARACTERS_CATALOG,
  FACTION_BY_ID,
  MAX_AURA,
} from '@manhwa-arena/shared';
import type { FloatingTextItem } from '../../store/battleStore';
import { formatFaNumber } from '../../utils/format';
import { GameIcon } from '../game-ui';
import {
  FACTION_VISUALS,
  RARITY_VISUALS,
  ROLE_LABELS_FA,
  STATUS_VISUALS,
} from './constants';

interface UnitCardProps {
  unit: BattleUnit;
  isAlly: boolean;
  isSelected: boolean;
  isTargetable: boolean;
  isDimmedTarget: boolean;
  isShaking: boolean;
  isCasting: boolean;
  floatingTexts: FloatingTextItem[];
  onClick: () => void;
}

export function UnitCard({
  unit,
  isAlly,
  isSelected,
  isTargetable,
  isDimmedTarget,
  isShaking,
  isCasting,
  floatingTexts,
  onClick,
}: UnitCardProps) {
  const charDef = CHARACTER_BY_ID.get(unit.characterId);
  if (!charDef) return null;

  const factionVisual = FACTION_VISUALS[charDef.faction];
  const rarityVisual = RARITY_VISUALS[charDef.rarity];
  const factionDef = FACTION_BY_ID.get(charDef.faction);
  const rarityDef = CHARACTERS_CATALOG.rarities[charDef.rarity];

  const hpPercent = Math.max(0, Math.min(100, (unit.hp / unit.maxHp) * 100));
  const totalShield = unit.shields.reduce((sum, s) => sum + s.amount, 0);
  const shieldPercent = Math.min(100, (totalShield / unit.maxHp) * 100);
  const auraPercent = Math.max(0, Math.min(100, (unit.aura / MAX_AURA) * 100));
  const auraReady = unit.alive && unit.aura >= MAX_AURA;
  const hasTaunt = unit.alive && unit.statuses.some((s) => s.id === 'taunt');
  const isCC = unit.alive && unit.statuses.some((s) => s.id === 'stun' || s.id === 'freeze');

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!unit.alive && !isAlly}
      className={[
        'relative group w-full rounded-2xl border p-2 text-right transition-all duration-200 select-none overflow-visible',
        `bg-gradient-to-b ${factionVisual.cardGradient}`,
        rarityVisual.border,
        rarityVisual.glow,
        isSelected
          ? 'ring-2 ring-amber-400 scale-[1.03] -translate-y-1 z-10'
          : 'hover:brightness-110',
        isTargetable
          ? 'ring-2 ring-rose-400 animate-pulse cursor-pointer z-10'
          : '',
        isDimmedTarget ? 'opacity-45' : '',
        !unit.alive ? 'opacity-40 grayscale pointer-events-none' : '',
        isShaking ? 'animate-card-shake' : '',
        isCasting ? (isAlly ? '-translate-y-2 brightness-125' : 'translate-y-2 brightness-125') : '',
        auraReady && !isTargetable ? 'animate-aura-ready' : '',
      ].join(' ')}
    >
      {/* نوار بالای کارت: سطح و کمیابی */}
      <div className="flex items-center justify-between gap-1 mb-1">
        <span className={`text-[9px] px-1.5 py-0.5 rounded-md ${rarityVisual.badge}`}>
          {rarityDef?.nameFa}
        </span>
        <span className="text-[9px] font-bold text-neutral-300 bg-black/45 px-1.5 py-0.5 rounded-md game-num">
          سطح {formatFaNumber(unit.level)}
        </span>
      </div>

      {/* آواتار گرافیکی CSS موقت به جای تصویر نهایی WebP */}
      <div className="relative h-16 rounded-xl bg-black/35 border border-white/10 overflow-hidden flex flex-col items-center justify-center mb-1.5">
        <div
          className={`absolute inset-0 opacity-20 bg-gradient-to-tr ${factionVisual.ultGradient}`}
        />
        <span className="relative text-2xl drop-shadow-md leading-none">
          {factionVisual.icon}
        </span>
        <span className={`relative text-[9px] mt-1 font-semibold ${factionVisual.accentText}`}>
          {ROLE_LABELS_FA[charDef.role] ?? charDef.role}
        </span>

        {hasTaunt && (
          <span className="absolute top-1 left-1 text-[9px] bg-amber-500/95 text-neutral-950 font-extrabold px-1 rounded">
            تمسخر
          </span>
        )}
        {isCC && (
          <span className="absolute top-1 right-1 text-[9px] bg-cyan-500/90 text-neutral-950 font-extrabold px-1 rounded">
            قفل
          </span>
        )}
        {!unit.alive && (
          <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
            <span className="text-[11px] font-black text-rose-400">حذف شد</span>
          </div>
        )}
      </div>

      {/* نام کاراکتر و جناح */}
      <div className="mb-1.5">
        <div className="text-[11px] font-extrabold text-white truncate leading-tight">
          {charDef.nameFa}
        </div>
        <div className="text-[9px] text-neutral-400 truncate">
          {factionDef?.nameFa}
        </div>
      </div>

      {/* نوار HP + سپر (Shield) */}
      <div className="space-y-1">
        <div>
          <div className="flex items-center justify-between text-[9px] font-bold mb-0.5">
            <span className="text-emerald-300">
              {unit.hp}/{unit.maxHp}
            </span>
            {totalShield > 0 && (
              <span className="text-sky-300 inline-flex items-center gap-0.5"><GameIcon name="shield" className="h-3 w-3" />{totalShield}</span>
            )}
          </div>
          <div className="relative h-2 w-full rounded-full bg-black/60 overflow-hidden border border-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-green-600 transition-all duration-300"
              style={{ width: `${hpPercent}%` }}
            />
            {totalShield > 0 && (
              <div
                className="absolute inset-y-0 right-0 bg-sky-400/75 border-l border-sky-200 transition-all duration-300"
                style={{ width: `${shieldPercent}%` }}
              />
            )}
          </div>
        </div>

        {/* نوار بیداری (Aura تا ۱۰۰) */}
        <div>
          <div className="flex items-center justify-between text-[8px] font-semibold mb-0.5">
            <span className={auraReady ? 'text-amber-300 font-extrabold' : 'text-violet-300'}>
              {auraReady ? (
                <span className="inline-flex items-center gap-0.5">
                  <GameIcon name="lightning" className="h-2.5 w-2.5" />
                  بیداری آماده!
                </span>
              ) : 'بیداری'}
            </span>
            <span className="text-neutral-300">{unit.aura}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-black/60 overflow-hidden border border-white/10">
            <div
              className={[
                'h-full rounded-full transition-all duration-300',
                auraReady
                  ? 'bg-gradient-to-l from-amber-300 via-yellow-400 to-purple-500'
                  : 'bg-gradient-to-l from-violet-400 to-fuchsia-600',
              ].join(' ')}
              style={{ width: `${auraPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* آیکون وضعیت‌ها (Bleed, Stun, Taunt و...) */}
      <div className="mt-1.5 min-h-[18px] flex flex-wrap gap-1">
        {unit.statuses.map((st) => {
          const vis = STATUS_VISUALS[st.id];
          return (
            <span
              key={st.id}
              title={`${vis.labelFa} (${st.duration} نوبت)`}
              className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[8px] font-bold border leading-none ${vis.chipClass}`}
            >
              <GameIcon name={vis.icon} className="h-2.5 w-2.5" />
              <span>{st.duration}</span>
            </span>
          );
        })}
      </div>

      {/* اعداد دمیج / کریتیکال / هیل شناور */}
      <div className="pointer-events-none absolute inset-x-0 top-6 z-30 flex flex-col items-center">
        {floatingTexts.map((ft) => (
          <span
            key={ft.id}
            className={[
              'animate-float-damage absolute left-1/2 whitespace-nowrap font-black drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]',
              ft.kind === 'crit'
                ? 'text-base text-amber-300'
                : ft.kind === 'damage'
                  ? 'text-sm text-rose-400'
                  : ft.kind === 'counter'
                    ? 'text-xs text-orange-300'
                    : ft.kind === 'heal'
                      ? 'text-sm text-emerald-300'
                      : ft.kind === 'shield'
                        ? 'text-xs text-sky-300'
                        : ft.kind === 'cheat_death'
                          ? 'text-xs text-yellow-200'
                          : ft.kind === 'dead'
                            ? 'text-xs text-rose-300'
                            : 'text-[11px] text-fuchsia-200',
            ].join(' ')}
          >
            {ft.text}
          </span>
        ))}
      </div>
    </button>
  );
}
