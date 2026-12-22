import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  BattleUnit,
  CHARACTER_BY_ID,
  CHARACTERS_CATALOG,
  MAX_AURA,
} from '@manhwa-arena/shared';
import type { FloatingTextItem, ShakingUnitState } from '../../store/battleStore';
import { getCharacterStandUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { SmartImage } from '../common/SmartImage';
import { GameIcon } from '../game-ui';
import { UnitVfxOverlay, type CombatVfxItem } from './CombatVfxLayer';
import {
  FACTION_VISUALS,
  RARITY_VISUALS,
  ROLE_LABELS_FA,
  STATUS_VISUALS,
} from './constants';

interface UnitStandeeProps {
  unit: BattleUnit;
  isAlly: boolean;
  /** موقعیت absolute (bottom/left|right/scale) روی کف سنگ‌فرش */
  slotStyle: CSSProperties;
  zClass: string;
  isTargetable: boolean;
  isDimmedTarget: boolean;
  shakeState?: ShakingUnitState;
  isCasting: boolean;
  vfxItems: CombatVfxItem[];
  floatingTexts: FloatingTextItem[];
  onClick: () => void;
}

export function UnitStandee({
  unit,
  isAlly,
  slotStyle,
  zClass,
  isTargetable,
  isDimmedTarget,
  shakeState,
  isCasting,
  vfxItems,
  floatingTexts,
  onClick,
}: UnitStandeeProps) {
  const charDef = CHARACTER_BY_ID.get(unit.characterId);
  const [standLoaded, setStandLoaded] = useState(false);
  const shakeRef = useRef<HTMLDivElement | null>(null);

  // بازپخش انیمیشن لرزش ضربه بدون remount شدن تصویر کاراکتر
  useEffect(() => {
    const el = shakeRef.current;
    if (!el) return;
    el.classList.remove('animate-card-shake', 'animate-card-shake-crit', 'z-20', 'z-30');
    if (!shakeState) return;
    void el.offsetWidth;
    el.classList.add(
      shakeState.isCrit ? 'animate-card-shake-crit' : 'animate-card-shake',
      shakeState.isCrit ? 'z-30' : 'z-20',
    );
  }, [shakeState]);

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
  const isFrozen = unit.alive && unit.statuses.some((s) => s.id === 'freeze');
  const isStunned = unit.alive && unit.statuses.some((s) => s.id === 'stun');
  const isBleeding = unit.alive && unit.statuses.some((s) => s.id === 'bleed');
  const isPoisoned = unit.alive && unit.statuses.some((s) => s.id === 'poison');
  const isCC = isFrozen || isStunned;

  const lungeClass = isCasting
    ? isAlly
      ? 'animate-lunge-right'
      : 'animate-lunge-left'
    : '';

  return (
    <div
      style={{ ...slotStyle, transformOrigin: 'bottom center' }}
      className={[
        'absolute pointer-events-auto flex flex-col items-center justify-end select-none w-[132px] bg-transparent',
        isCasting ? 'z-40' : zClass,
        isDimmedTarget ? 'opacity-40' : '',
        !unit.alive ? 'opacity-35 grayscale' : '',
      ].join(' ')}
    >
      {/* ظرف داخلی حمله (Lunge): کاراکتر و سایه تماسی با هم حرکت می‌کنند تا از هم جدا نشوند */}
      <div className={['relative flex flex-col items-center justify-end w-full', lungeClass].join(' ')}>
        {/* نوار حجاری‌شده بالای سر کاراکتر: مدالیون لول + نوار جان بخش‌بندی‌شده براق + نوار باریک بیداری + بج وضعیت */}
      <div dir="rtl" className="relative w-[132px] mb-1.5 z-20 select-none">
        {/* نام کاراکتر با کادر جوهر مشکی */}
        <div className="text-center text-[9.5px] font-black text-amber-50 truncate leading-none mb-0.5 game-title-stroke">
          {charDef.nameFa}
        </div>

        <div className="relative flex items-center">
          {/* مدالیون دایره‌ای لول چسبیده به کنار نوار */}
          <div
            className="relative z-30 shrink-0 -ml-2.5 h-7 w-7 rounded-full flex items-center justify-center"
            style={{
              background: isAlly
                ? 'linear-gradient(155deg, #d1fae5 0%, #10b981 42%, #064e3b 100%)'
                : 'linear-gradient(155deg, #fecdd3 0%, #e11d48 42%, #4c0519 100%)',
              border: '2px solid #07070d',
              boxShadow: '0 2px 6px rgba(0,0,0,0.9), inset 0 1px 2px rgba(255,255,255,0.65)',
            }}
          >
            <div
              className="h-[20px] w-[20px] rounded-full flex items-center justify-center"
              style={{
                background: isAlly
                  ? 'radial-gradient(circle at 35% 30%, #065f46, #022c22)'
                  : 'radial-gradient(circle at 35% 30%, #881337, #2d0611)',
              }}
            >
              <span className="text-[10px] game-num text-amber-100 leading-none">
                {formatFaNumber(unit.level)}
              </span>
            </div>
          </div>

          {/* قاب فلزی ضخیم و اریب نوار جان و بیداری */}
          <div
            className="flex-1 min-w-0 p-[2px]"
            style={{
              clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 5px), calc(100% - 6px) 100%, 0 100%, 0 5px)',
              background: 'linear-gradient(180deg, #e5c37e 0%, #8a6428 52%, #3d280c 100%)',
              filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.92))',
            }}
          >
            <div
              className="relative bg-[#090a12] overflow-hidden"
              style={{
                clipPath: 'polygon(5px 0, 100% 0, 100% calc(100% - 4px), calc(100% - 5px) 100%, 0 100%, 0 4px)',
              }}
            >
              {/* نوار جان بخش‌بندی‌شده و براق */}
              <div className="relative h-[14px] w-full bg-[#110d14] overflow-hidden">
                <div
                  className="h-full transition-all duration-300 relative"
                  style={{
                    width: `${hpPercent}%`,
                    background: isAlly
                      ? 'linear-gradient(180deg, #6ee7b7 0%, #10b981 45%, #047857 100%)'
                      : 'linear-gradient(180deg, #fda4af 0%, #e11d48 45%, #881337 100%)',
                  }}
                >
                  {/* برق براق بالای نوار جان */}
                  <div className="absolute inset-x-0 top-0 h-[42%] bg-gradient-to-b from-white/45 to-transparent" />
                </div>

                {/* نوار سپر روی نوار جان */}
                {totalShield > 0 && (
                  <div
                    className="absolute inset-y-0 left-0 bg-gradient-to-b from-sky-200/85 to-sky-500/85 border-r border-white/80 transition-all duration-300"
                    style={{ width: `${shieldPercent}%` }}
                  />
                )}

                {/* بخش‌بندی HP */}
                <div className="absolute inset-0 hp-segments pointer-events-none" />

                {/* عدد دقیق HP وسط نوار با کادر مشکی */}
                <div className="absolute inset-0 flex items-center justify-center pr-2 pointer-events-none">
                  <span dir="ltr" className="text-[9px] game-num text-white leading-none">
                    {formatFaNumber(unit.hp)}/{formatFaNumber(unit.maxHp)}
                    {totalShield > 0 ? ` +${formatFaNumber(totalShield)}` : ''}
                  </span>
                </div>
              </div>

              {/* نوار باریک درخشان بیداری (Aura) چسبیده زیر نوار جان */}
              <div className="relative h-[5px] w-full bg-[#06060d] border-t border-black/90 overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${auraPercent}%`,
                    background: auraReady
                      ? 'linear-gradient(90deg, #f59e0b 0%, #fde047 50%, #fef9c3 100%)'
                      : 'linear-gradient(90deg, #7c3aed 0%, #c084fc 60%, #e879f9 100%)',
                    boxShadow: auraReady
                      ? '0 0 8px rgba(253,224,71,0.95)'
                      : '0 0 5px rgba(192,132,252,0.7)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* بج‌های کوچک وضعیت‌ها چسبیده زیر نوار */}
        {unit.statuses.length > 0 && (
          <div className="mt-0.5 flex flex-wrap justify-center gap-0.5 pr-3">
            {unit.statuses.map((st) => {
              const vis = STATUS_VISUALS[st.id];
              return (
                <span
                  key={st.id}
                  title={`${vis.labelFa} (${formatFaNumber(st.duration)} نوبت)`}
                  className={`inline-flex items-center gap-0.5 px-1 py-[1px] rounded-[4px] text-[8px] font-black border leading-none shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${vis.chipClass}`}
                >
                  <GameIcon name={vis.icon} className="h-2.5 w-2.5" />
                  <span className="game-num">{formatFaNumber(st.duration)}</span>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* استند قدی گرافیکی کاراکتر (تصویر WebP با Fallback خودکار به طرح CSS) */}
      <div
        ref={shakeRef}
        className="relative z-10 flex flex-col items-center justify-end"
      >
        <button
          type="button"
          disabled={!isTargetable}
          onClick={onClick}
          className={[
            'relative flex flex-col items-center justify-end origin-bottom transition-opacity duration-200',
            standLoaded
              ? 'w-[128px] h-[182px] bg-transparent border-0 p-0 overflow-visible'
              : [
                  'w-[108px] h-[164px] rounded-2xl border-2 justify-between p-2 overflow-hidden',
                  `bg-gradient-to-b ${factionVis.cardGradient}`,
                  rarityVis.border,
                  rarityVis.glow,
                ].join(' '),
            isTargetable
              ? standLoaded
                ? 'scale-105 cursor-pointer drop-shadow-[0_0_22px_rgba(251,191,36,0.85)]'
                : 'ring-3 ring-amber-400 scale-105 cursor-pointer brightness-115 shadow-[0_0_28px_rgba(251,191,36,0.55)]'
              : 'cursor-default',
            auraReady && !isTargetable
              ? standLoaded
                ? 'drop-shadow-[0_0_18px_rgba(250,204,21,0.8)]'
                : 'animate-aura-ready'
              : '',
            isFrozen ? 'brightness-110 saturate-75 hue-rotate-[16deg]' : '',
          ].join(' ')}
        >
        <div
          style={{
            animationDelay: `${unit.slotIndex * 0.45}s`,
            transformOrigin: 'bottom center',
          }}
          className={[
            'w-full h-full flex flex-col items-center justify-end origin-bottom',
            unit.alive && !isFrozen ? 'animate-idle-breath' : '',
          ].join(' ')}
        >
        <SmartImage
          src={getCharacterStandUrl(unit.characterId)}
          alt={charDef.nameFa}
          onLoadChange={setStandLoaded}
          className={[
            'block w-full h-full object-contain object-bottom pointer-events-none select-none',
            isAlly ? '' : 'scale-x-[-1]',
          ].join(' ')}
          fallback={
            <>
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
                  <span className="text-[8px] font-black leading-tight px-1.5 py-0.5 rounded bg-amber-400 text-neutral-950">
                    تمسخر
                  </span>
                )}
                {isCC && !hasTaunt && (
                  <span className="text-[8px] font-black leading-tight px-1.5 py-0.5 rounded bg-cyan-400 text-neutral-950">
                    قفل
                  </span>
                )}
              </div>

              {/* فیگور گرافیکی قدی موقت با جهت ایستادن (خودی رو به راست، حریف رو به چپ) */}
              <div className="relative z-10 flex flex-col items-center justify-center my-auto">
                <div
                  className={[
                    'h-16 w-16 rounded-full bg-black/45 border border-white/15 flex items-center justify-center text-4xl shadow-inner',
                    isAlly ? '' : 'scale-x-[-1]',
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
            </>
          }
          overlay={
            <>
              {/* بج وضعیت بالای پاها بدون پوشاندن کفش و خط تماس با زمین */}
              {(hasTaunt || isCC) && (
                <div className="absolute bottom-3 inset-x-1 z-10 flex items-center justify-center gap-1 pointer-events-none">
                  {hasTaunt && (
                    <span className="shrink-0 text-[9px] font-black leading-tight px-2 py-0.5 rounded-md bg-amber-400 text-neutral-950 shadow-[0_2px_6px_rgba(0,0,0,0.85)] border border-amber-200/70">
                      تمسخر
                    </span>
                  )}
                  {isCC && !hasTaunt && (
                    <span className="shrink-0 text-[9px] font-black leading-tight px-2 py-0.5 rounded-md bg-cyan-400 text-neutral-950 shadow-[0_2px_6px_rgba(0,0,0,0.85)] border border-cyan-200/70">
                      قفل
                    </span>
                  )}
                </div>
              )}
            </>
          }
        />
        </div>

        {/* هاله/سپر شش‌ضلعی شفاف دور کاراکتر هنگام فعال بودن SHIELD */}
        {unit.alive && totalShield > 0 && (
          <svg
            viewBox="0 0 140 180"
            className="animate-vfx-status-spark pointer-events-none absolute -inset-x-2 -inset-y-1 z-20 h-[calc(100%+8px)] w-[calc(100%+16px)]"
            style={{ filter: 'drop-shadow(0 0 8px rgba(56,189,248,0.65))' }}
          >
            <polygon
              points="70,6 130,38 130,142 70,174 10,142 10,38"
              fill="rgba(56,189,248,0.09)"
              stroke="rgba(125,211,252,0.8)"
              strokeWidth="2.5"
            />
            <polygon
              points="70,18 118,45 118,135 70,162 22,135 22,45"
              fill="none"
              stroke="rgba(224,242,254,0.35)"
              strokeWidth="1.2"
              strokeDasharray="6 6"
            />
          </svg>
        )}

        {/* هاله یخی روی کاراکتر منجمد (FREEZE) */}
        {isFrozen && (
          <div
            className="pointer-events-none absolute -inset-1 z-20 rounded-2xl border-2 border-cyan-300/80"
            style={{
              background:
                'linear-gradient(160deg, rgba(165,243,252,0.34) 0%, rgba(34,211,238,0.12) 45%, rgba(6,182,212,0.32) 100%)',
              boxShadow: 'inset 0 0 18px rgba(103,232,249,0.55), 0 0 16px rgba(34,211,238,0.55)',
            }}
          >
            <GameIcon name="freeze" className="absolute top-1 left-1 h-3.5 w-3.5 drop-shadow" />
            <GameIcon name="freeze" className="absolute bottom-3 right-1 h-3.5 w-3.5 drop-shadow" />
          </div>
        )}

        {/* برق زرد دور سر کاراکتر استان‌شده (STUN) */}
        {isStunned && (
          <svg
            viewBox="0 0 110 46"
            className="animate-vfx-stun-arc pointer-events-none absolute -top-3 left-1/2 z-30 h-[44px] w-[108px] -translate-x-1/2"
            style={{ filter: 'drop-shadow(0 0 8px rgba(250,204,21,0.95))' }}
          >
            <ellipse
              cx="55"
              cy="22"
              rx="38"
              ry="12"
              fill="none"
              stroke="#fef08a"
              strokeWidth="2"
              strokeDasharray="10 7"
            />
            <polyline
              points="16,28 28,12 24,24 38,10"
              fill="none"
              stroke="#facc15"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <polyline
              points="72,14 84,26 80,12 96,26"
              fill="none"
              stroke="#facc15"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {/* هاله هشدار خونریزی / سم */}
        {(isBleeding || isPoisoned) && !isFrozen && (
          <div
            className="animate-vfx-status-spark pointer-events-none absolute inset-x-1 bottom-0 z-10 h-14 rounded-b-2xl"
            style={{
              background: isPoisoned
                ? 'linear-gradient(to top, rgba(132,204,22,0.34), transparent)'
                : 'linear-gradient(to top, rgba(225,29,72,0.34), transparent)',
            }}
          />
        )}

        {/* نشانگر هدف‌گیری هنگام انتخاب مهارت */}
        {isTargetable && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-amber-400/15 rounded-2xl pointer-events-none">
            <div className="h-12 w-12 rounded-full border-2 border-dashed border-amber-300 flex items-center justify-center animate-spin">
              <GameIcon name="target" className="h-4 w-4" />
            </div>
          </div>
        )}

        {/* پوشش حذف شدن */}
        {!unit.alive && (
          <div className="absolute inset-0 z-20 bg-black/75 rounded-2xl flex items-center justify-center">
            <span className="text-xs font-black text-rose-400 border border-rose-500/60 bg-rose-950/90 px-2 py-0.5 rounded-lg">
              حذف شد
            </span>
          </div>
        )}
        </button>
      </div>

      {/* سایه تماسی دولایه واقعی چسبیده زیر کفش‌ها (همراه با Lunge حرکت می‌کند و با مرگ محو می‌شود) */}
      <div
        aria-hidden="true"
        className={[
          'absolute left-1/2 -translate-x-1/2 bottom-[2px] z-[5] h-0 w-[108px] flex items-center justify-center pointer-events-none transition-opacity duration-300',
          unit.alive ? 'opacity-100' : 'opacity-0',
        ].join(' ')}
      >
        {/* لایه بیرونی: هاله نرم سایه روی سنگ‌فرش */}
        <div
          className={[
            'h-[16px] w-[108px] rounded-[50%] blur-[6px] transition-colors duration-200',
            isCasting ? 'bg-violet-950/75' : 'bg-black/48',
          ].join(' ')}
        />
        {/* لایه داخلی: هسته بیضی تیره دقیقاً زیر کفش‌ها */}
        <div
          className={[
            'absolute h-[7px] w-[66px] rounded-[50%] blur-[1.4px] transition-colors duration-200',
            isCasting ? 'bg-black/90' : 'bg-black/82',
          ].join(' ')}
        />
      </div>

      {/* افکت‌های VFX جناح‌ها و مهارت‌ها روی همین کاراکتر */}
      <UnitVfxOverlay items={vfxItems} />

      {/* اعداد شناور دمیج / کریتیکال / درمان */}
      <div className="pointer-events-none absolute inset-x-0 top-14 z-50 flex flex-col items-center">
        {floatingTexts.map((ft) => (
          <span
            key={ft.id}
            style={
              ft.kind === 'crit'
                ? {
                    WebkitTextStroke: '1.2px #7c2d12',
                    textShadow:
                      '0 0 18px rgba(250,204,21,0.95), 0 4px 10px rgba(0,0,0,0.98)',
                  }
                : undefined
            }
            className={[
              'absolute left-1/2 whitespace-nowrap font-black drop-shadow-[0_3px_8px_rgba(0,0,0,0.98)]',
              ft.kind === 'crit'
                ? 'animate-float-crit text-2xl text-amber-200 tracking-wide'
                : ft.kind === 'damage'
                  ? 'animate-float-damage text-lg text-rose-400'
                  : ft.kind === 'counter'
                    ? 'animate-float-damage text-sm text-orange-300'
                    : ft.kind === 'heal'
                      ? 'animate-float-damage text-base text-emerald-300'
                      : ft.kind === 'shield'
                        ? 'animate-float-damage text-sm text-sky-300'
                        : ft.kind === 'cheat_death'
                          ? 'animate-float-damage text-sm text-yellow-200'
                          : ft.kind === 'dead'
                            ? 'animate-float-damage text-sm text-rose-300'
                            : 'animate-float-damage text-xs text-fuchsia-200',
            ].join(' ')}
          >
            {ft.text}
          </span>
        ))}
      </div>
      </div>
    </div>
  );
}
