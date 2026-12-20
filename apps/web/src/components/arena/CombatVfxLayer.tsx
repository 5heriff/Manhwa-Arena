import type { CSSProperties } from 'react';
import type { FactionId, StatusId } from '@manhwa-arena/shared';
import { FACTION_VISUALS } from './constants';

export type CombatVfxKind =
  | 'hit'
  | 'crit'
  | 'heal'
  | 'shield'
  | 'status'
  | 'ult_impact';

export interface CombatVfxItem {
  id: string;
  targetId: string;
  faction: FactionId;
  kind: CombatVfxKind;
  /** نوع وضعیت در صورت kind === 'status' */
  statusId?: StatusId;
  /** عدد تصادفی کوچک برای تنوع بین ضربات پیاپی (0..2) */
  variant: number;
  /** جهت حمله برای چرخش طبیعی برش‌ها */
  fromAlly?: boolean;
}

export interface StageUltImpact {
  id: string;
  faction: FactionId;
}

interface CombatVfxLayerProps {
  /** کلید یکتای فلش کریتیکال */
  critFlashKey: number | null;
  /** موج ضربه اولتیمیت پس از بسته شدن بنر */
  ultImpact: StageUltImpact | null;
  /** افکت متمرکز روی کل میدان هنگام اجرای مهارت توسط یک جناح */
  castingFaction: FactionId | null;
  /** آیا مهاجم فعلی از تیم خودی است (چپ) یا حریف (راست) */
  castingFromAlly?: boolean;
}

const SMOKE_PUFFS = [
  { tx: '-38px', ty: '-26px', size: 34, delay: '0ms' },
  { tx: '36px', ty: '-22px', size: 38, delay: '30ms' },
  { tx: '-26px', ty: '24px', size: 30, delay: '45ms' },
  { tx: '32px', ty: '22px', size: 36, delay: '20ms' },
  { tx: '0px', ty: '-40px', size: 28, delay: '10ms' },
  { tx: '4px', ty: '34px', size: 26, delay: '60ms' },
];

const BLOSSOM_PETALS = [
  { tx: '58px', ty: '-44px', rot: '240deg', delay: '0ms', color: '#f9a8d4' },
  { tx: '-54px', ty: '-36px', rot: '-210deg', delay: '30ms', color: '#fbcfe8' },
  { tx: '48px', ty: '38px', rot: '185deg', delay: '50ms', color: '#fb7185' },
  { tx: '-46px', ty: '32px', rot: '-260deg', delay: '20ms', color: '#f43f5e' },
  { tx: '12px', ty: '-60px', rot: '310deg', delay: '40ms', color: '#fda4af' },
  { tx: '-18px', ty: '-52px', rot: '-160deg', delay: '70ms', color: '#f9a8d4' },
  { tx: '64px', ty: '6px', rot: '195deg', delay: '35ms', color: '#fb923c' },
  { tx: '-60px', ty: '10px', rot: '-290deg', delay: '55ms', color: '#fda4af' },
];

const ICE_SHARDS = [
  { tx: '52px', ty: '-38px', ang: '35deg', delay: '0ms' },
  { tx: '-50px', ty: '-34px', ang: '-45deg', delay: '20ms' },
  { tx: '56px', ty: '24px', ang: '125deg', delay: '35ms' },
  { tx: '-54px', ty: '28px', ang: '-130deg', delay: '15ms' },
  { tx: '6px', ty: '-56px', ang: '0deg', delay: '25ms' },
  { tx: '-4px', ty: '50px', ang: '180deg', delay: '40ms' },
];

const HEAL_PARTICLES = [
  { tx: '-26px', delay: '0ms', size: 10 },
  { tx: '22px', delay: '80ms', size: 12 },
  { tx: '0px', delay: '40ms', size: 14 },
  { tx: '-12px', delay: '150ms', size: 8 },
  { tx: '30px', delay: '190ms', size: 9 },
  { tx: '-32px', delay: '120ms', size: 9 },
  { tx: '10px', delay: '220ms', size: 11 },
];

const DEBUFF_STATUSES = new Set<StatusId>([
  'bleed',
  'poison',
  'stun',
  'freeze',
  'def_down',
  'atk_down',
  'heal_block',
  'mark',
]);

/** افکت‌های VFX تمام‌صحنه (فلش کریت، هاله جناح مهاجم، موج ضربه اولتیمیت) */
export function CombatVfxLayer({
  critFlashKey,
  ultImpact,
  castingFaction,
  castingFromAlly = true,
}: CombatVfxLayerProps) {
  const castVis = castingFaction ? FACTION_VISUALS[castingFaction] : null;
  const ultVis = ultImpact ? FACTION_VISUALS[ultImpact.faction] : null;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {/* هاله موجی کوتاه هنگام اجرای مهارت با رنگ‌بندی جناح */}
      {castVis && (
        <div
          className="absolute inset-0 transition-opacity duration-200"
          style={{
            background: castingFromAlly
              ? `radial-gradient(ellipse at 26% 62%, ${castVis.vfxPrimary}2e 0%, transparent 58%)`
              : `radial-gradient(ellipse at 74% 62%, ${castVis.vfxPrimary}2e 0%, transparent 58%)`,
          }}
        />
      )}

      {/* فلش کوتاه سفید/طلایی برای ضربه کریتیکال */}
      {critFlashKey !== null && (
        <div
          key={critFlashKey}
          className="animate-crit-flash absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 52%, rgba(255,255,255,0.92) 0%, rgba(253,224,71,0.48) 38%, rgba(245,158,11,0.12) 72%, transparent 100%)',
          }}
        />
      )}

      {/* موج ضربه سینمایی پس از اتمام بنر اولتیمیت */}
      {ultImpact && ultVis && (
        <div key={ultImpact.id} className="absolute inset-0 overflow-hidden">
          <div
            className="animate-crit-flash absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 55%, #ffffff 0%, ${ultVis.vfxPrimary}88 30%, ${ultVis.vfxDark}00 72%)`,
            }}
          />
          <div
            className="animate-ult-shockwave absolute left-1/2 top-[56%] h-[220px] w-[220px] rounded-full border-[6px]"
            style={{
              borderColor: ultVis.vfxPrimary,
              boxShadow: `0 0 40px ${ultVis.vfxPrimary}, inset 0 0 30px ${ultVis.vfxSecondary}`,
            }}
          />
          <div
            className="animate-ult-shockwave absolute left-1/2 top-[56%] h-[150px] w-[150px] rounded-full border-[3px]"
            style={{
              borderColor: ultVis.vfxSecondary,
              animationDelay: '60ms',
            }}
          />
        </div>
      )}
    </div>
  );
}

/** افکت‌های VFX متمرکز و دقیقاً هم‌راستا روی هر کاراکتر هدف */
export function UnitVfxOverlay({ items }: { items: CombatVfxItem[] }) {
  if (items.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center overflow-visible">
      {items.map((item) => {
        if (item.kind === 'heal') {
          return <HealVfx key={item.id} />;
        }
        if (item.kind === 'shield') {
          return <ShieldVfx key={item.id} />;
        }
        if (item.kind === 'status' && item.statusId) {
          return <StatusBurstVfx key={item.id} statusId={item.statusId} />;
        }
        return (
          <FactionHitVfx
            key={item.id}
            faction={item.faction}
            isCrit={item.kind === 'crit' || item.kind === 'ult_impact'}
            isUlt={item.kind === 'ult_impact'}
            variant={item.variant}
            fromAlly={item.fromAlly}
          />
        );
      })}
    </div>
  );
}

function FactionHitVfx({
  faction,
  isCrit,
  isUlt,
  variant,
  fromAlly,
}: {
  faction: FactionId;
  isCrit: boolean;
  isUlt: boolean;
  variant: number;
  fromAlly?: boolean;
}) {
  const flipX = fromAlly === false ? 'scaleX(-1)' : 'scaleX(1)';
  const scaleClass = isUlt ? 'scale-125' : isCrit ? 'scale-115' : 'scale-100';

  return (
    <div
      className={`pointer-events-none absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 w-[170px] h-[170px] ${scaleClass}`}
    >
      {/* انفجار ستاره‌ای طلایی/سفید اضافی برای ضربات کریتیکال */}
      {isCrit && <CritStarburst />}

      {faction === 'hunters' && <HuntersVfx flipX={flipX} variant={variant} />}
      {faction === 'murim' && <MurimVfx flipX={flipX} variant={variant} />}
      {faction === 'tower_magic' && <TowerMagicVfx variant={variant} />}
      {faction === 'cultivation' && <CultivationVfx flipX={flipX} variant={variant} />}
    </div>
  );
}

/** شکارچیان (Hunters): برش بنفش تیره و آبی نئونی + دود سایه + حلقه نوری سیستم */
function HuntersVfx({ flipX, variant }: { flipX: string; variant: number }) {
  return (
    <div className="relative h-full w-full" style={{ transform: flipX }}>
      {/* انفجار دود سایه (Shadow Smoke) */}
      {SMOKE_PUFFS.map((puff, i) => (
        <span
          key={i}
          className="animate-vfx-smoke absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={
            {
              width: puff.size,
              height: puff.size,
              background:
                'radial-gradient(circle, rgba(88,28,135,0.92) 0%, rgba(15,10,30,0.75) 60%, transparent 100%)',
              animationDelay: puff.delay,
              '--tx': puff.tx,
              '--ty': puff.ty,
            } as CSSProperties
          }
        />
      ))}

      {/* حلقه نوری سیستم */}
      <svg
        viewBox="0 0 160 160"
        className="animate-vfx-ring absolute left-1/2 top-1/2 h-[142px] w-[142px]"
      >
        <circle
          cx="80"
          cy="80"
          r="56"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2.5"
          strokeDasharray="16 8 4 8"
          opacity="0.95"
        />
        <circle
          cx="80"
          cy="80"
          r="42"
          fill="none"
          stroke="#a855f7"
          strokeWidth="3"
          strokeDasharray="24 12"
          opacity="0.85"
        />
        <polygon
          points="80,22 86,34 74,34"
          fill="#38bdf8"
        />
        <polygon
          points="80,138 86,126 74,126"
          fill="#a855f7"
        />
      </svg>

      {/* خطوط برش دوگانه بنفش تیره و آبی نئونی */}
      <svg
        viewBox="0 0 170 170"
        className="absolute inset-0 h-full w-full overflow-visible"
        style={{
          filter: 'drop-shadow(0 0 10px #a855f7) drop-shadow(0 0 18px #38bdf8)',
          transform: variant % 2 === 1 ? 'rotate(-16deg)' : 'rotate(4deg)',
        }}
      >
        <path
          d="M 16 142 Q 78 72 154 24"
          fill="none"
          stroke="#1e1036"
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray="180"
          className="animate-vfx-slash"
        />
        <path
          d="M 18 140 Q 78 74 152 26"
          fill="none"
          stroke="#a855f7"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray="180"
          className="animate-vfx-slash"
        />
        <path
          d="M 22 136 Q 80 76 148 28"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray="180"
          className="animate-vfx-slash"
          style={{ animationDelay: '35ms' }}
        />
        <path
          d="M 28 34 Q 88 86 146 138"
          fill="none"
          stroke="#c084fc"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray="180"
          className="animate-vfx-slash"
          style={{ animationDelay: '75ms' }}
        />
      </svg>
    </div>
  );
}

/** موریم (Murim): قوس برش جوهر مشکی + گلبرگ شکوفه آلو یا جرقه‌های آتش سرخ */
function MurimVfx({ flipX, variant }: { flipX: string; variant: number }) {
  const isFireStyle = variant % 2 === 1;

  return (
    <div className="relative h-full w-full" style={{ transform: flipX }}>
      {/* قوس برش جوهر مشکی (Ink Slash) با لبه سرخ/صورتی */}
      <svg
        viewBox="0 0 180 180"
        className="absolute inset-0 h-full w-full overflow-visible"
        style={{
          filter: isFireStyle
            ? 'drop-shadow(0 0 12px #f43f5e)'
            : 'drop-shadow(0 0 10px #f9a8d4)',
        }}
      >
        <path
          d="M 14 146 C 48 56, 118 28, 168 42 C 122 52, 62 78, 14 146 Z"
          fill="#0a0608"
          opacity="0.92"
          className="animate-vfx-claw"
        />
        <path
          d="M 18 144 Q 78 44 164 42"
          fill="none"
          stroke={isFireStyle ? '#ef4444' : '#f9a8d4'}
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray="190"
          className="animate-vfx-slash"
        />
        <path
          d="M 28 134 Q 82 56 154 48"
          fill="none"
          stroke={isFireStyle ? '#fbbf24' : '#fff1f2'}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="180"
          className="animate-vfx-slash"
          style={{ animationDelay: '40ms' }}
        />
      </svg>

      {/* گلبرگ‌های صورتی شکوفه آلو یا جرقه‌های آتش سرخ */}
      {BLOSSOM_PETALS.map((p, i) => (
        <span
          key={i}
          className="animate-vfx-petal absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={
            {
              width: isFireStyle ? 10 : 14,
              height: isFireStyle ? 10 : 8,
              borderRadius: isFireStyle ? '9999px' : '80% 10% 80% 10%',
              background: isFireStyle
                ? i % 2 === 0
                  ? '#ef4444'
                  : '#fbbf24'
                : p.color,
              boxShadow: isFireStyle
                ? '0 0 10px rgba(239,68,68,0.9)'
                : '0 0 8px rgba(249,168,212,0.85)',
              animationDelay: p.delay,
              '--tx': p.tx,
              '--ty': p.ty,
              '--rot': p.rot,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** برج و جادو (Tower Magic): صاعقه فیروزه‌ای + کریستال یخ + موج هندسی آبی درخشان */
function TowerMagicVfx({ variant }: { variant: number }) {
  const isLightning = variant % 2 === 0;

  return (
    <div className="relative h-full w-full">
      {/* موج هندسی مانا (هشت‌ضلعی/دایره جادویی) */}
      <svg
        viewBox="0 0 160 160"
        className="animate-vfx-ring absolute left-1/2 top-1/2 h-[146px] w-[146px]"
        style={{ filter: 'drop-shadow(0 0 12px #22d3ee)' }}
      >
        <polygon
          points="80,14 128,32 146,80 128,128 80,146 32,128 14,80 32,32"
          fill="rgba(34,211,238,0.12)"
          stroke="#22d3ee"
          strokeWidth="3"
        />
        <rect
          x="42"
          y="42"
          width="76"
          height="76"
          fill="none"
          stroke="#60a5fa"
          strokeWidth="2.5"
          transform="rotate(45 80 80)"
        />
        <circle
          cx="80"
          cy="80"
          r="26"
          fill="none"
          stroke="#cffafe"
          strokeWidth="2"
          strokeDasharray="8 6"
        />
      </svg>

      {/* صاعقه فیروزه‌ای */}
      {isLightning && (
        <svg
          viewBox="0 0 90 190"
          className="animate-vfx-lightning absolute left-1/2 top-[-28px] h-[196px] w-[96px] overflow-visible"
          style={{ filter: 'drop-shadow(0 0 12px #22d3ee) drop-shadow(0 0 22px #3b82f6)' }}
        >
          <polyline
            points="52,0 32,58 58,64 26,124 54,128 28,184"
            fill="none"
            stroke="#22d3ee"
            strokeWidth="10"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <polyline
            points="52,0 32,58 58,64 26,124 54,128 28,184"
            fill="none"
            stroke="#ecfeff"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      )}

      {/* شکستن کریستال‌های یخ */}
      {ICE_SHARDS.map((shard, i) => (
        <span
          key={i}
          className="animate-vfx-shard absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={
            {
              width: 11,
              height: 22,
              clipPath: 'polygon(50% 0%, 100% 45%, 50% 100%, 0% 45%)',
              background:
                'linear-gradient(135deg, #ecfeff 0%, #22d3ee 55%, #0284c7 100%)',
              boxShadow: '0 0 10px rgba(34,211,238,0.85)',
              animationDelay: shard.delay,
              '--tx': shard.tx,
              '--ty': shard.ty,
              '--ang': shard.ang,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** تزکیه‌گران (Cultivation): موج هاله سبز یشمی/سمی + برش هلالی نقره‌ای-طلایی یا پنجه زرشکی تاریک */
function CultivationVfx({ flipX, variant }: { flipX: string; variant: number }) {
  const isClaw = variant % 2 === 1;

  return (
    <div className="relative h-full w-full" style={{ transform: flipX }}>
      {/* موج‌های هاله سبز یشمی / سمی */}
      <svg
        viewBox="0 0 160 160"
        className="animate-vfx-ring absolute left-1/2 top-1/2 h-[150px] w-[150px]"
        style={{ filter: 'drop-shadow(0 0 12px #10b981)' }}
      >
        <circle
          cx="80"
          cy="80"
          r="58"
          fill="rgba(16,185,129,0.14)"
          stroke="#10b981"
          strokeWidth="4"
          strokeDasharray="28 14"
        />
        <circle
          cx="80"
          cy="80"
          r="38"
          fill="none"
          stroke="#34d399"
          strokeWidth="2.5"
        />
      </svg>

      {isClaw ? (
        /* پنجه انرژی زرشکی تاریک */
        <svg
          viewBox="0 0 170 170"
          className="animate-vfx-claw absolute inset-0 h-full w-full overflow-visible"
          style={{ filter: 'drop-shadow(0 0 12px #9f1239)' }}
        >
          <path
            d="M 136 22 Q 86 68 26 112"
            fill="none"
            stroke="#4c0519"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 136 22 Q 86 68 26 112"
            fill="none"
            stroke="#e11d48"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M 148 48 Q 96 86 38 134"
            fill="none"
            stroke="#4c0519"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M 148 48 Q 96 86 38 134"
            fill="none"
            stroke="#f43f5e"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M 152 78 Q 108 112 58 152"
            fill="none"
            stroke="#4c0519"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M 152 78 Q 108 112 58 152"
            fill="none"
            stroke="#fb7185"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        /* برش هلالی نقره‌ای-طلایی */
        <svg
          viewBox="0 0 180 180"
          className="absolute inset-0 h-full w-full overflow-visible"
          style={{
            filter: 'drop-shadow(0 0 10px #fbbf24) drop-shadow(0 0 16px #10b981)',
          }}
        >
          <path
            d="M 30 34 C 136 24, 158 114, 72 156 C 122 110, 108 56, 30 34 Z"
            fill="url(#silverGoldCrescent)"
            className="animate-vfx-center-impact"
            style={{ transformOrigin: '50% 50%' }}
          />
          <path
            d="M 34 36 C 132 30, 152 112, 74 152"
            fill="none"
            stroke="#fef08a"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray="190"
            className="animate-vfx-slash"
          />
          <defs>
            <linearGradient id="silverGoldCrescent" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="55%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
          </defs>
        </svg>
      )}
    </div>
  );
}

/** ستاره انفجاری برای ضربه کریتیکال */
function CritStarburst() {
  return (
    <svg
      viewBox="0 0 180 180"
      className="animate-vfx-center-impact absolute left-1/2 top-1/2 h-[185px] w-[185px] overflow-visible"
      style={{ filter: 'drop-shadow(0 0 14px #fde047)' }}
    >
      <polygon
        points="90,2 104,64 158,28 120,76 178,90 120,104 158,152 104,116 90,178 76,116 22,152 60,104 2,90 60,76 22,28 76,64"
        fill="rgba(255,255,255,0.88)"
        stroke="#f59e0b"
        strokeWidth="3"
      />
    </svg>
  );
}

/** ذرات نور سبز/طلایی بالارونده برای HEAL */
function HealVfx() {
  return (
    <div className="pointer-events-none absolute left-1/2 top-[58%] h-[180px] w-[130px] -translate-x-1/2 -translate-y-1/2">
      <div
        className="animate-vfx-ring absolute left-1/2 top-[76%] h-[86px] w-[124px] rounded-full border-2 border-emerald-300/80"
        style={{
          background:
            'radial-gradient(ellipse, rgba(52,211,153,0.45) 0%, rgba(251,191,36,0.18) 55%, transparent 100%)',
        }}
      />
      {HEAL_PARTICLES.map((p, i) => (
        <span
          key={i}
          className="animate-vfx-heal absolute left-1/2 top-[68%] -translate-x-1/2 font-black"
          style={
            {
              width: p.size,
              height: p.size,
              animationDelay: p.delay,
              '--tx': p.tx,
            } as CSSProperties
          }
        >
          <span
            className="block h-full w-full rotate-45 rounded-[2px]"
            style={{
              background:
                i % 2 === 0
                  ? 'linear-gradient(135deg, #d1fae5, #10b981)'
                  : 'linear-gradient(135deg, #fef9c3, #f59e0b)',
              boxShadow:
                i % 2 === 0
                  ? '0 0 10px rgba(16,185,129,0.9)'
                  : '0 0 10px rgba(251,191,36,0.9)',
            }}
          />
        </span>
      ))}
    </div>
  );
}

/** انفجار سپر شش‌ضلعی شفاف برای SHIELD */
function ShieldVfx() {
  return (
    <svg
      viewBox="0 0 160 180"
      className="animate-vfx-shield absolute left-1/2 top-[56%] h-[168px] w-[148px] overflow-visible"
      style={{ filter: 'drop-shadow(0 0 12px rgba(56,189,248,0.85))' }}
    >
      <polygon
        points="80,10 144,46 144,126 80,164 16,126 16,46"
        fill="rgba(56,189,248,0.22)"
        stroke="#7dd3fc"
        strokeWidth="4"
      />
      <polygon
        points="80,28 128,55 128,118 80,146 32,118 32,55"
        fill="none"
        stroke="#e0f2fe"
        strokeWidth="2"
        strokeDasharray="10 6"
      />
    </svg>
  );
}

/** افکت لحظه‌ای اعمال وضعیت (Stun / Freeze / Debuff / Buff) */
function StatusBurstVfx({ statusId }: { statusId: StatusId }) {
  const isDebuff = DEBUFF_STATUSES.has(statusId);

  if (statusId === 'freeze') {
    return (
      <div className="pointer-events-none absolute left-1/2 top-[56%] h-[156px] w-[156px] -translate-x-1/2 -translate-y-1/2">
        <div
          className="animate-vfx-ring absolute left-1/2 top-1/2 h-[126px] w-[126px] rounded-full border-4 border-cyan-300"
          style={{ boxShadow: '0 0 24px rgba(34,211,238,0.9)' }}
        />
        {ICE_SHARDS.slice(0, 4).map((shard, i) => (
          <span
            key={i}
            className="animate-vfx-shard absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={
              {
                width: 10,
                height: 18,
                clipPath: 'polygon(50% 0%, 100% 45%, 50% 100%, 0% 45%)',
                background: 'linear-gradient(135deg, #ffffff, #22d3ee)',
                '--tx': shard.tx,
                '--ty': shard.ty,
                '--ang': shard.ang,
              } as CSSProperties
            }
          />
        ))}
      </div>
    );
  }

  if (statusId === 'stun') {
    return (
      <svg
        viewBox="0 0 120 120"
        className="animate-vfx-lightning absolute left-1/2 top-[28%] h-[110px] w-[110px]"
        style={{ filter: 'drop-shadow(0 0 12px #facc15)' }}
      >
        <polyline
          points="20,42 46,24 38,54 78,20 68,52 102,38"
          fill="none"
          stroke="#facc15"
          strokeWidth="5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle
          cx="60"
          cy="44"
          r="34"
          fill="none"
          stroke="#fef08a"
          strokeWidth="2.5"
          strokeDasharray="10 8"
        />
      </svg>
    );
  }

  return (
    <div
      className="animate-vfx-ring absolute left-1/2 top-[56%] h-[116px] w-[116px] rounded-full border-[3px]"
      style={{
        borderColor: isDebuff ? '#f43f5e' : '#34d399',
        boxShadow: isDebuff
          ? '0 0 20px rgba(244,63,94,0.75)'
          : '0 0 20px rgba(52,211,153,0.75)',
      }}
    />
  );
}
