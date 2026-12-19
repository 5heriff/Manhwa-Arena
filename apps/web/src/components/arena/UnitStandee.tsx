import {
  BattleUnit,
  CHARACTER_BY_ID,
  CHARACTERS_CATALOG,
  MAX_AURA,
} from '@manhwa-arena/shared';
import type { FloatingTextItem } from '../../store/battleStore';
import {
  FACTION_VISUALS,
  RARITY_VISUALS,
  ROLE_LABELS_FA,
  STATUS_VISUALS,
} from './constants';

interface UnitStandeeProps {
  unit: BattleUnit;
  isAlly: boolean;
  staggerClass: string;
  isTargetable: boolean;
  isDimmedTarget: boolean;
  isShaking: boolean;
  isCasting: boolean;
  floatingTexts: FloatingTextItem[];
  onClick: () => void;
}

export function UnitStandee({
  unit,
  isAlly,
  staggerClass,
  isTargetable,
  isDimmedTarget,
  isShaking,
  isCasting,
  floatingTexts,
  onClick,
}: UnitStandeeProps) {
  const charDef = CHARACTER_BY_ID.get(unit.characterId);
  if (!charDef) return null;

  const factionVis = FACTION_VISUALS[charDef.faction];
  const rarityVis = RARITY_VISUALS[charDef.rarity];
  const rarityDef = CHARACTERS_CATALOG.rarities[charDef.rarity];

  const hpPercent = Math.max(0, Math.min(100, (unit.hp / unit.maxHp) * 100));
  const totalShield = unit.shields.reduce((sum, s) => sum + s.amount, 0);
  const shieldPercent = Math.min(100, (totalShield / unit.maxHp) * 100);
  const auraPercent = Math.max(0, Math.min(100, (unit.aura / MAX_AURA) * 100));
  const auraReady = unit.alive && unit.aura >= MAX_AURA;
  const hasTaunt = unit.alive && unit.statuses.some((s) => s.id === 'taunt');
  const isCC = unit.alive && unit.statuses.some((s) => s.id === 'stun' || s.id === 'freeze');

  const lungeClass = isCasting
    ? isAlly
      ? 'animate-lunge-right z-30'
      : 'animate-lunge-left z-30'
    : '';

  return (
    <div
      className={[
        'relative flex flex-col items-center select-none transition-all duration-200 w-[132px]',
        staggerClass,
        lungeClass,
        isShaking ? 'animate-card-shake' : '',
        isDimmedTarget ? 'opacity-40' : '',
        !unit.alive ? 'opacity-35 grayscale' : '',
      ].join(' ')}
    >
      {/* باکس وضعیت جمع‌وجور بالای سر کاراکتر */}
      <div
        dir="rtl"
        className="w-[126px] rounded-xl bg-black/75 backdrop-blur-sm border border-white/15 px-1.5 py-1 mb-1.5 shadow-lg z-20"
      >
        {/* ردیف اول: دایره لول + نوار HP بخش‌بندی‌شده */}
        <div className="flex items-center gap-1.5">
          <div
            className={[
              'shrink-0 h-5 w-5 rounded-full flex items-center justify-center text-[9px] font-black border',
              isAlly
                ? 'bg-emerald-950 border-emerald-400 text-emerald-200'
                : 'bg-rose-950 border-rose-400 text-rose-200',
            ].join(' ')}
          >
            {unit.level}
          </div>

          <div className="flex-1 min-w-0">
            <div className="relative h-2.5 w-full rounded-sm bg-neutral-900 overflow-hidden border border-white/15">
              <div
                className={[
                  'h-full transition-all duration-300',
                  isAlly
                    ? 'bg-gradient-to-l from-emerald-400 to-green-600'
                    : 'bg-gradient-to-l from-rose-400 to-red-600',
                ].join(' ')}
                style={{ width: `${hpPercent}%` }}
              />
              <div className="absolute inset-0 hp-segments pointer-events-none" />
            </div>
            <div className="flex items-center justify-between text-[9px] font-bold leading-tight mt-0.5 tabular-nums">
              <span className={isAlly ? 'text-emerald-300' : 'text-rose-300'}>
                {unit.hp}/{unit.maxHp}
              </span>
              {totalShield > 0 && (
                <span className="text-sky-300">🛡️{totalShield}</span>
              )}
            </div>
          </div>
        </div>

        {/* نوار باریک سپر (در صورت وجود) */}
        {totalShield > 0 && (
          <div className="mt-0.5 h-1 w-full rounded-full bg-neutral-900 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-300"
              style={{ width: `${shieldPercent}%` }}
            />
          </div>
        )}

        {/* نوار باریک بیداری (Aura 0..100) */}
        <div className="mt-1 flex items-center gap-1">
          <div className="flex-1 h-1.5 rounded-full bg-neutral-900 overflow-hidden border border-white/10">
            <div
              className={[
                'h-full rounded-full transition-all duration-300',
                auraReady
                  ? 'bg-gradient-to-l from-amber-300 via-yellow-400 to-amber-500'
                  : 'bg-gradient-to-l from-violet-400 to-fuchsia-600',
              ].join(' ')}
              style={{ width: `${auraPercent}%` }}
            />
          </div>
          <span
            className={[
              'text-[8px] font-black tabular-nums leading-none',
              auraReady ? 'text-amber-300' : 'text-violet-300',
            ].join(' ')}
          >
            {unit.aura}
          </span>
        </div>

        {/* ردیف کوچک آیکون وضعیت‌ها */}
        {unit.statuses.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-0.5">
            {unit.statuses.map((st) => {
              const vis = STATUS_VISUALS[st.id];
              return (
                <span
                  key={st.id}
                  title={`${vis.labelFa} (${st.duration} نوبت)`}
                  className={`inline-flex items-center gap-0.5 px-1 py-[1px] rounded text-[8px] font-bold border leading-none ${vis.chipClass}`}
                >
                  <span>{vis.icon}</span>
                  <span>{st.duration}</span>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* استند قدی گرافیکی کاراکتر (آماده جایگزینی با تصویر WebP) */}
      <button
        type="button"
        disabled={!isTargetable}
        onClick={onClick}
        className={[
          'relative w-[108px] h-[164px] rounded-2xl border-2 flex flex-col items-center justify-between p-2 transition-all duration-200 overflow-hidden',
          `bg-gradient-to-b ${factionVis.cardGradient}`,
          rarityVis.border,
          rarityVis.glow,
          isTargetable
            ? 'ring-3 ring-amber-400 scale-105 cursor-pointer brightness-115 shadow-[0_0_28px_rgba(251,191,36,0.55)]'
            : 'cursor-default',
          auraReady && !isTargetable ? 'animate-aura-ready' : '',
        ].join(' ')}
      >
        {/* افکت نور پس‌زمینه جناح */}
        <div
          className={`absolute inset-0 opacity-25 bg-gradient-to-tr ${factionVis.ultGradient} pointer-events-none`}
        />

        {/* نشانگر بالای استند: کمیابی و وضعیت‌های مهم */}
        <div className="relative z-10 w-full flex items-center justify-between gap-1">
          <span className={`text-[8px] px-1.5 py-0.5 rounded ${rarityVis.badge}`}>
            {rarityDef.nameFa}
          </span>
          {hasTaunt && (
            <span className="text-[8px] font-black px-1 py-0.5 rounded bg-amber-400 text-neutral-950">
              تمسخر
            </span>
          )}
          {isCC && !hasTaunt && (
            <span className="text-[8px] font-black px-1 py-0.5 rounded bg-cyan-400 text-neutral-950">
              قفل
            </span>
          )}
        </div>

        {/* فیگور گرافیکی قدی موقت با جهت ایستادن (خودی رو به راست، حریف رو به چپ) */}
        <div className="relative z-10 flex flex-col items-center justify-center my-auto">
          <div
            className={[
              'h-16 w-16 rounded-full bg-black/45 border border-white/15 flex items-center justify-center text-4xl shadow-inner',
              isAlly ? '' : '-scale-x-100',
            ].join(' ')}
          >
            {factionVis.icon}
          </div>
          <span className={`mt-1.5 text-[9px] font-bold ${factionVis.accentText}`}>
            {ROLE_LABELS_FA[charDef.role] ?? charDef.role}
          </span>
        </div>

        {/* پلاک نام کاراکتر پایین استند */}
        <div className="relative z-10 w-full rounded-lg bg-black/60 border border-white/10 px-1.5 py-1 text-center">
          <div className="text-[10px] font-extrabold text-white truncate leading-tight">
            {charDef.nameFa}
          </div>
        </div>

        {/* نشانگر هدف‌گیری هنگام انتخاب مهارت */}
        {isTargetable && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-amber-400/15 pointer-events-none">
            <div className="h-12 w-12 rounded-full border-2 border-dashed border-amber-300 flex items-center justify-center animate-spin">
              <span className="text-lg">🎯</span>
            </div>
          </div>
        )}

        {/* پوشش حذف شدن */}
        {!unit.alive && (
          <div className="absolute inset-0 z-20 bg-black/75 flex items-center justify-center">
            <span className="text-xs font-black text-rose-400 border border-rose-500/60 bg-rose-950/90 px-2 py-0.5 rounded-lg">
              حذف شد
            </span>
          </div>
        )}
      </button>

      {/* سایه روی زمین صحنه نبرد */}
      <div className="w-24 h-3 -mt-1.5 rounded-full bg-black/70 blur-[3px] pointer-events-none" />

      {/* اعداد شناور دمیج / کریتیکال / درمان */}
      <div className="pointer-events-none absolute inset-x-0 top-14 z-40 flex flex-col items-center">
        {floatingTexts.map((ft) => (
          <span
            key={ft.id}
            className={[
              'animate-float-damage absolute left-1/2 whitespace-nowrap font-black drop-shadow-[0_3px_8px_rgba(0,0,0,0.98)]',
              ft.kind === 'crit'
                ? 'text-xl text-amber-300'
                : ft.kind === 'damage'
                  ? 'text-base text-rose-400'
                  : ft.kind === 'counter'
                    ? 'text-sm text-orange-300'
                    : ft.kind === 'heal'
                      ? 'text-base text-emerald-300'
                      : ft.kind === 'shield'
                        ? 'text-sm text-sky-300'
                        : ft.kind === 'cheat_death'
                          ? 'text-sm text-yellow-200'
                          : ft.kind === 'dead'
                            ? 'text-sm text-rose-300'
                            : 'text-xs text-fuchsia-200',
            ].join(' ')}
          >
            {ft.text}
          </span>
        ))}
      </div>
    </div>
  );
}
