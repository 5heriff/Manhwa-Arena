import type { CSSProperties } from 'react';
import { DEFAULT_FINISHER_VFX_ID, FINISHER_VFX_BY_ID } from '@manhwa-arena/shared';

export type FinisherVfxIntensity = 'ult' | 'ko';

export interface FinisherVfxOverlayProps {
  vfxId?: string | null;
  intensity?: FinisherVfxIntensity;
  label?: string;
  /** نمایش فشرده برای کارت‌های فروشگاه و پروفایل */
  staticPreview?: boolean;
  className?: string;
}

const GOLDEN_SPARKS = [
  { fx: '-130px', fy: '-85px', rot: '-35deg', delay: '40ms', size: 12 },
  { fx: '140px', fy: '-92px', rot: '42deg', delay: '60ms', size: 14 },
  { fx: '-160px', fy: '35px', rot: '-65deg', delay: '80ms', size: 10 },
  { fx: '155px', fy: '52px', rot: '58deg', delay: '50ms', size: 13 },
  { fx: '-65px', fy: '115px', rot: '18deg', delay: '95ms', size: 11 },
  { fx: '88px', fy: '-120px', rot: '-22deg', delay: '70ms', size: 9 },
  { fx: '24px', fy: '112px', rot: '72deg', delay: '85ms', size: 10 },
  { fx: '-105px', fy: '-25px', rot: '-12deg', delay: '30ms', size: 8 },
];

const AZURE_SPARKS = [
  { fx: '-110px', fy: '-70px', rot: '-25deg', delay: '30ms', size: 10 },
  { fx: '115px', fy: '-55px', rot: '38deg', delay: '45ms', size: 11 },
  { fx: '-135px', fy: '48px', rot: '-52deg', delay: '65ms', size: 9 },
  { fx: '125px', fy: '70px', rot: '64deg', delay: '80ms', size: 12 },
  { fx: '-20px', fy: '-115px', rot: '15deg', delay: '55ms', size: 8 },
  { fx: '40px', fy: '105px', rot: '-40deg', delay: '70ms', size: 9 },
];

function DefaultSilverSequence({
  primary,
  accent,
  dur,
}: {
  primary: string;
  accent: string;
  dur: string;
}) {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${accent}cc 0%, ${primary}55 34%, transparent 72%)`,
          animation: `fvfx-flash-fade ${dur} ease-out forwards`,
        }}
      />
      <div
        className="fvfx-speedlines-conic absolute -inset-[20%]"
        style={
          {
            '--fvfx-line': 'rgba(241,245,249,0.42)',
            animation: `fvfx-speedlines-spin ${dur} cubic-bezier(0.16,1,0.3,1) forwards`,
          } as CSSProperties
        }
      />
      <div
        className="absolute left-1/2 top-1/2 h-[220px] w-[220px] rounded-full border-[6px]"
        style={{
          borderColor: accent,
          boxShadow: `0 0 28px ${primary}, inset 0 0 24px ${accent}`,
          animation: `fvfx-ring-burst ${dur} cubic-bezier(0.16,1,0.3,1) forwards`,
        }}
      />
      <div
        className="absolute left-1/2 top-1/2 h-[145px] w-[145px] rounded-full border-[3px]"
        style={{
          borderColor: primary,
          animation: `fvfx-ring-burst ${dur} cubic-bezier(0.16,1,0.3,1) 60ms forwards`,
        }}
      />
    </>
  );
}

function AzureLightningSequence({
  primary,
  secondary,
  accent,
  dur,
  isKo,
}: {
  primary: string;
  secondary: string;
  accent: string;
  dur: string;
  isKo: boolean;
}) {
  return (
    <>
      {/* فلاش آبی لبه صحنه */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 50%, transparent 32%, ${primary}55 78%, ${secondary}cc 100%)`,
          boxShadow: `inset 0 0 70px ${primary}, inset 0 0 120px ${secondary}`,
          animation: `fvfx-edge-flash ${dur} ease-out forwards`,
        }}
      />
      {/* خطوط سرعت برقی */}
      <div
        className="fvfx-speedlines-conic absolute -inset-[20%]"
        style={
          {
            '--fvfx-line': 'rgba(56,189,248,0.45)',
            animation: `fvfx-speedlines-spin ${dur} cubic-bezier(0.16,1,0.3,1) forwards`,
          } as CSSProperties
        }
      />
      {/* صاعقه‌های شکسته SVG با رسم فوری از بالا به پایین */}
      <svg
        viewBox="0 0 800 450"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
        style={{
          filter: `drop-shadow(0 0 14px ${primary}) drop-shadow(0 0 28px ${secondary})`,
        }}
      >
        {/* صاعقه اصلی چپ-مرکز */}
        <path
          d="M 255 0 L 315 105 L 268 135 L 368 258 L 322 288 L 418 450"
          fill="none"
          stroke={primary}
          strokeWidth={isKo ? 18 : 13}
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray="900"
          style={{ animation: `fvfx-bolt-draw ${dur} ease-out forwards` }}
        />
        <path
          d="M 255 0 L 315 105 L 268 135 L 368 258 L 322 288 L 418 450"
          fill="none"
          stroke={accent}
          strokeWidth={isKo ? 7 : 5}
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray="900"
          style={{ animation: `fvfx-bolt-draw ${dur} ease-out forwards` }}
        />
        {/* شاخه‌های فرعی صاعقه اصلی */}
        <path
          d="M 315 105 L 195 170 L 222 196 L 145 268"
          fill="none"
          stroke={accent}
          strokeWidth="4"
          strokeLinejoin="round"
          strokeDasharray="900"
          style={{ animation: `fvfx-bolt-draw ${dur} ease-out 45ms forwards` }}
        />
        <path
          d="M 368 258 L 495 232 L 548 286"
          fill="none"
          stroke={primary}
          strokeWidth="4.5"
          strokeLinejoin="round"
          strokeDasharray="900"
          style={{ animation: `fvfx-bolt-draw ${dur} ease-out 65ms forwards` }}
        />
        {/* صاعقه دوم راست */}
        <path
          d="M 595 0 L 525 112 L 570 142 L 455 280 L 492 310 L 385 450"
          fill="none"
          stroke={primary}
          strokeWidth={isKo ? 14 : 10}
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray="900"
          style={{ animation: `fvfx-bolt-draw ${dur} ease-out 50ms forwards` }}
        />
        <path
          d="M 595 0 L 525 112 L 570 142 L 455 280 L 492 310 L 385 450"
          fill="none"
          stroke="#ffffff"
          strokeWidth="4"
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeDasharray="900"
          style={{ animation: `fvfx-bolt-draw ${dur} ease-out 50ms forwards` }}
        />
      </svg>
      {/* جرقه‌های برقی */}
      {AZURE_SPARKS.map((sp, i) => (
        <span
          key={i}
          className="absolute left-1/2 top-1/2"
          style={
            {
              width: sp.size,
              height: sp.size * 2.2,
              background: `linear-gradient(180deg, #ffffff, ${primary})`,
              clipPath: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
              boxShadow: `0 0 12px ${primary}`,
              '--fx': sp.fx,
              '--fy': sp.fy,
              '--frot': sp.rot,
              animation: `fvfx-spark-fly ${dur} cubic-bezier(0.16,1,0.3,1) ${sp.delay} forwards`,
            } as CSSProperties
          }
        />
      ))}
    </>
  );
}

function GoldenSlashSequence({
  primary,
  secondary,
  accent,
  dur,
  isKo,
}: {
  primary: string;
  secondary: string;
  accent: string;
  dur: string;
  isKo: boolean;
}) {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${accent}aa 0%, ${primary}44 36%, transparent 74%)`,
          animation: `fvfx-flash-fade ${dur} ease-out forwards`,
        }}
      />
      {/* خطوط سرعت کمیک با repeating-conic-gradient */}
      <div
        className="fvfx-speedlines-conic absolute -inset-[22%]"
        style={
          {
            '--fvfx-line': 'rgba(250,204,21,0.52)',
            animation: `fvfx-speedlines-spin ${dur} cubic-bezier(0.16,1,0.3,1) forwards`,
          } as CSSProperties
        }
      />
      {/* دو خط برش مورب و تیز شمشیر طلایی */}
      <svg
        viewBox="0 0 800 450"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
        style={{
          filter: `drop-shadow(0 0 14px ${primary}) drop-shadow(0 0 28px ${secondary})`,
        }}
      >
        {/* برش اول: پایین-چپ به بالا-راست */}
        <g style={{ animation: `fvfx-slash-clip ${dur} cubic-bezier(0.16,1,0.3,1) forwards` }}>
          <polygon
            points="-20,415 820,10 820,76 -20,455"
            fill={secondary}
            fillOpacity="0.55"
          />
          <polygon
            points="-20,425 820,26 820,56 -20,445"
            fill={primary}
          />
          <polygon
            points="-20,432 820,37 820,46 -20,438"
            fill={accent}
          />
        </g>
        {/* برش دوم: متقاطع تیز */}
        <g
          style={{
            animation: `fvfx-slash-clip ${dur} cubic-bezier(0.16,1,0.3,1) 60ms forwards`,
          }}
        >
          <polygon
            points="-20,88 820,350 820,382 -20,122"
            fill={primary}
            fillOpacity="0.9"
          />
          <polygon
            points="-20,100 820,360 820,372 -20,110"
            fill="#ffffff"
          />
        </g>
        {isKo && (
          <path
            d="M 100 225 L 700 225"
            stroke={accent}
            strokeWidth="3"
            strokeDasharray="1000"
            style={{ animation: `fvfx-svg-draw ${dur} ease-out 85ms forwards` }}
          />
        )}
      </svg>
      {/* انفجار جرقه‌های طلایی */}
      {GOLDEN_SPARKS.map((sp, i) => (
        <span
          key={i}
          className="absolute left-1/2 top-1/2"
          style={
            {
              width: sp.size,
              height: sp.size,
              clipPath: 'polygon(50% 0%, 64% 36%, 100% 50%, 64% 64%, 50% 100%, 36% 64%, 0% 50%, 36% 36%)',
              background: i % 2 === 0 ? accent : primary,
              boxShadow: `0 0 12px ${primary}`,
              '--fx': sp.fx,
              '--fy': sp.fy,
              '--frot': sp.rot,
              animation: `fvfx-spark-fly ${dur} cubic-bezier(0.16,1,0.3,1) ${sp.delay} forwards`,
            } as CSSProperties
          }
        />
      ))}
    </>
  );
}

function AbyssBurstSequence({
  primary,
  secondary,
  accent,
  dur,
  isKo,
}: {
  primary: string;
  secondary: string;
  accent: string;
  dur: string;
  isKo: boolean;
}) {
  return (
    <>
      {/* فریم ضربه تاریک مانهوایی (۸۰ms کنتراست بالا) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, #f5d0fe 0%, #090312 36%, #020105 100%)',
          animation: `fvfx-impact-frame ${dur} steps(1, end) forwards`,
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${primary}66 0%, ${secondary}aa 48%, rgba(4,2,10,0.45) 100%)`,
          animation: `fvfx-flash-fade ${dur} ease-out forwards`,
        }}
      />
      <div
        className="fvfx-speedlines-conic absolute -inset-[22%]"
        style={
          {
            '--fvfx-line': 'rgba(192,132,252,0.52)',
            animation: `fvfx-speedlines-spin ${dur} cubic-bezier(0.16,1,0.3,1) forwards`,
          } as CSSProperties
        }
      />
      {/* شکاف‌های ابعادی سیاه و بنفش SVG از مرکز */}
      <svg
        viewBox="0 0 600 360"
        className="absolute left-1/2 top-1/2 h-full w-full overflow-visible"
        style={{
          filter: `drop-shadow(0 0 18px ${primary})`,
          animation: `fvfx-rift-open ${dur} cubic-bezier(0.16,1,0.3,1) forwards`,
        }}
      >
        {/* شکاف اصلی ستاره‌ای */}
        <polygon
          points="300,18 326,138 442,68 352,162 560,180 352,198 442,292 326,222 300,342 274,222 158,292 248,198 40,180 248,162 158,68 274,138"
          fill="#090312"
          stroke={primary}
          strokeWidth={isKo ? 6 : 4}
        />
        {/* ترک‌های بنفش نورانی */}
        <path
          d="M 300 180 L 110 72 M 300 180 L 495 92 M 300 180 L 82 260 M 300 180 L 520 272 M 300 180 L 300 16 M 300 180 L 300 344"
          fill="none"
          stroke={accent}
          strokeWidth="3"
          strokeDasharray="1000"
          style={{ animation: `fvfx-svg-draw ${dur} ease-out forwards` }}
        />
        {/* هسته ابعادی */}
        <ellipse
          cx="300"
          cy="180"
          rx={isKo ? 78 : 58}
          ry={isKo ? 28 : 20}
          fill="#030107"
          stroke={accent}
          strokeWidth="3.5"
        />
      </svg>
      {/* حلقه موج شوک بنفش */}
      <div
        className="absolute left-1/2 top-1/2 h-[230px] w-[230px] rounded-full border-[8px]"
        style={{
          borderColor: primary,
          boxShadow: `0 0 42px ${primary}, inset 0 0 28px ${accent}`,
          animation: `fvfx-ring-burst ${dur} cubic-bezier(0.16,1,0.3,1) 40ms forwards`,
        }}
      />
      <div
        className="absolute left-1/2 top-1/2 h-[155px] w-[155px] rounded-full border-[3px]"
        style={{
          borderColor: accent,
          animation: `fvfx-ring-burst ${dur} cubic-bezier(0.16,1,0.3,1) 110ms forwards`,
        }}
      />
    </>
  );
}

function CrimsonSealSequence({
  primary,
  secondary,
  accent,
  dur,
  isKo,
}: {
  primary: string;
  secondary: string;
  accent: string;
  dur: string;
  isKo: boolean;
}) {
  return (
    <>
      {/* هاله شعله سرخ */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${primary}88 0%, ${secondary}99 42%, transparent 78%)`,
          animation: `fvfx-flash-fade ${dur} ease-out forwards`,
        }}
      />
      <div
        className="fvfx-speedlines-conic absolute -inset-[20%]"
        style={
          {
            '--fvfx-line': 'rgba(239,68,68,0.48)',
            animation: `fvfx-speedlines-spin ${dur} cubic-bezier(0.16,1,0.3,1) forwards`,
          } as CSSProperties
        }
      />
      {/* مهر دایره‌ای باستانی موریم با حروف/خطوط هندسی سرخ */}
      <svg
        viewBox="0 0 320 320"
        className="absolute left-1/2 top-1/2 h-[300px] w-[300px] overflow-visible"
        style={{
          filter: `drop-shadow(0 0 20px ${primary}) drop-shadow(0 0 36px ${secondary})`,
          animation: `fvfx-seal-expand ${dur} cubic-bezier(0.16,1,0.3,1) forwards`,
        }}
      >
        <circle cx="160" cy="160" r="134" fill="rgba(127,29,29,0.22)" stroke={primary} strokeWidth={isKo ? 7 : 5} />
        <circle cx="160" cy="160" r="118" fill="none" stroke={accent} strokeWidth="2.5" strokeDasharray="18 10 6 10" />
        {/* ستاره هشت‌پر هندسی باستانی موریم */}
        <rect
          x="78"
          y="78"
          width="164"
          height="164"
          fill="none"
          stroke={primary}
          strokeWidth="4.5"
        />
        <rect
          x="78"
          y="78"
          width="164"
          height="164"
          fill="none"
          stroke={accent}
          strokeWidth="2.5"
          transform="rotate(45 160 160)"
        />
        {/* علائم هندسی مهر اژدها */}
        <polygon
          points="160,44 260,216 60,216"
          fill="none"
          stroke={primary}
          strokeWidth="3.5"
        />
        <polygon
          points="160,276 260,104 60,104"
          fill="none"
          stroke={primary}
          strokeWidth="3.5"
        />
        <circle cx="160" cy="160" r="44" fill="rgba(127,29,29,0.55)" stroke={accent} strokeWidth="3.5" />
        <path
          d="M 160 124 L 160 196 M 124 160 L 196 160 M 136 136 L 184 184 M 184 136 L 136 184"
          stroke={accent}
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      {/* برش جوهر سرخ موریم */}
      <svg
        viewBox="0 0 800 450"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
      >
        <path
          d="M 35 375 C 240 215, 510 155, 770 85"
          fill="none"
          stroke="#0a0305"
          strokeWidth={isKo ? 26 : 18}
          strokeLinecap="round"
          strokeDasharray="1000"
          style={{ animation: `fvfx-svg-draw ${dur} cubic-bezier(0.16,1,0.3,1) 40ms forwards` }}
        />
        <path
          d="M 35 375 C 240 215, 510 155, 770 85"
          fill="none"
          stroke={primary}
          strokeWidth={isKo ? 10 : 7}
          strokeLinecap="round"
          strokeDasharray="1000"
          style={{ animation: `fvfx-svg-draw ${dur} cubic-bezier(0.16,1,0.3,1) 40ms forwards` }}
        />
        <path
          d="M 55 368 C 248 218, 505 162, 748 92"
          fill="none"
          stroke={accent}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="1000"
          style={{ animation: `fvfx-svg-draw ${dur} cubic-bezier(0.16,1,0.3,1) 70ms forwards` }}
        />
      </svg>
    </>
  );
}

/** پیش‌نمایش ایستا و سبک برای بندانگشتی فروشگاه/پروفایل بدون بار پردازشی اضافه */
function StaticVfxThumbnail({
  styleKey,
  primary,
  secondary,
  accent,
}: {
  styleKey: string;
  primary: string;
  secondary: string;
  accent: string;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="absolute inset-0 opacity-75"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${primary}55 0%, ${secondary}44 48%, #070812 100%)`,
        }}
      />
      <svg viewBox="0 0 320 140" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        {styleKey === 'azure_lightning' && (
          <>
            <polyline points="110,0 140,48 122,62 162,108 148,140" fill="none" stroke={primary} strokeWidth="7" strokeLinejoin="round" />
            <polyline points="110,0 140,48 122,62 162,108 148,140" fill="none" stroke={accent} strokeWidth="2.5" strokeLinejoin="round" />
            <polyline points="220,0 194,52 212,68 178,140" fill="none" stroke={primary} strokeWidth="4" strokeLinejoin="round" />
          </>
        )}
        {styleKey === 'golden_slash' && (
          <>
            <polygon points="0,126 320,8 320,26 0,140" fill={primary} />
            <polygon points="0,132 320,15 320,20 0,136" fill={accent} />
            <polygon points="0,32 320,108 320,118 0,44" fill={accent} fillOpacity="0.82" />
          </>
        )}
        {styleKey === 'abyss_burst' && (
          <>
            <polygon points="160,12 178,56 232,36 192,70 250,70 192,82 222,120 172,90 160,132 148,90 98,120 128,82 70,70 128,70 88,36 142,56" fill="#090312" stroke={primary} strokeWidth="3.5" />
            <circle cx="160" cy="70" r="46" fill="none" stroke={accent} strokeWidth="2.2" strokeDasharray="10 6" />
          </>
        )}
        {styleKey === 'crimson_seal' && (
          <>
            <circle cx="160" cy="70" r="52" fill="rgba(127,29,29,0.28)" stroke={primary} strokeWidth="4" />
            <rect x="128" y="38" width="64" height="64" fill="none" stroke={accent} strokeWidth="2.2" />
            <rect x="128" y="38" width="64" height="64" fill="none" stroke={primary} strokeWidth="2.5" transform="rotate(45 160 70)" />
            <path d="M 10 122 Q 160 66 310 18" fill="none" stroke={accent} strokeWidth="2" />
          </>
        )}
        {styleKey === 'default' && (
          <>
            <circle cx="160" cy="70" r="46" fill="none" stroke={accent} strokeWidth="3.5" strokeOpacity="0.7" />
            <circle cx="160" cy="70" r="28" fill="none" stroke={primary} strokeWidth="2" strokeOpacity="0.8" />
          </>
        )}
      </svg>
    </div>
  );
}

/**
 * افکت آلتیمیت و فینیشر KO — ۱۰۰٪ CSS و SVG برداری (بدون هیچ استفاده از Canvas)
 */
export function FinisherVfxOverlay({
  vfxId,
  intensity = 'ko',
  label,
  staticPreview = false,
  className = '',
}: FinisherVfxOverlayProps) {
  const def =
    FINISHER_VFX_BY_ID.get(vfxId || DEFAULT_FINISHER_VFX_ID) ??
    FINISHER_VFX_BY_ID.get(DEFAULT_FINISHER_VFX_ID);
  if (!def) return null;

  const isKo = intensity === 'ko';
  const durationMs = isKo ? 1300 : 900;
  const dur = `${durationMs}ms`;
  const displayLabel = label ?? (isKo ? 'ضربه نهایی!' : '');

  if (staticPreview) {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-10 overflow-hidden ${className}`}
      >
        <StaticVfxThumbnail
          styleKey={def.style}
          primary={def.primaryColor}
          secondary={def.secondaryColor}
          accent={def.accentColor}
        />
        {displayLabel && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span
              dir="rtl"
              className="font-display text-lg leading-none"
              style={{
                color: def.accentColor,
                textShadow: `0 0 12px ${def.primaryColor}, 0 2px 0 #090a10`,
              }}
            >
              {displayLabel}
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-40 flex items-center justify-center overflow-hidden ${className}`}
    >
      {def.style === 'azure_lightning' && (
        <AzureLightningSequence
          primary={def.primaryColor}
          secondary={def.secondaryColor}
          accent={def.accentColor}
          dur={dur}
          isKo={isKo}
        />
      )}
      {def.style === 'golden_slash' && (
        <GoldenSlashSequence
          primary={def.primaryColor}
          secondary={def.secondaryColor}
          accent={def.accentColor}
          dur={dur}
          isKo={isKo}
        />
      )}
      {def.style === 'abyss_burst' && (
        <AbyssBurstSequence
          primary={def.primaryColor}
          secondary={def.secondaryColor}
          accent={def.accentColor}
          dur={dur}
          isKo={isKo}
        />
      )}
      {def.style === 'crimson_seal' && (
        <CrimsonSealSequence
          primary={def.primaryColor}
          secondary={def.secondaryColor}
          accent={def.accentColor}
          dur={dur}
          isKo={isKo}
        />
      )}
      {def.style === 'default' && (
        <DefaultSilverSequence
          primary={def.primaryColor}
          accent={def.accentColor}
          dur={dur}
        />
      )}

      {/* تایپوگرافی لحظه‌ای ضربه نهایی با font-display (بدون WebkitTextStroke برای حفظ اتصال حروف فارسی) */}
      {displayLabel && (
        <div
          dir="rtl"
          className="relative z-20 select-none font-display leading-none"
          style={{
            fontSize: isKo ? 'clamp(2.4rem, 5.5vw, 4.4rem)' : 'clamp(1.7rem, 3.6vw, 2.7rem)',
            color: def.accentColor,
            textShadow: [
              '2px 0 0 #07070f',
              '-2px 0 0 #07070f',
              '0 2px 0 #07070f',
              '0 -2px 0 #07070f',
              '1.5px 1.5px 0 #07070f',
              '-1.5px 1.5px 0 #07070f',
              '1.5px -1.5px 0 #07070f',
              '-1.5px -1.5px 0 #07070f',
              '0 6px 0 #07070f',
              `0 0 28px ${def.primaryColor}`,
              `0 0 54px ${def.secondaryColor}`,
            ].join(', '),
            animation: `fvfx-ko-slam ${dur} cubic-bezier(0.16,1,0.3,1) forwards`,
          }}
        >
          {displayLabel}
        </div>
      )}
    </div>
  );
}
