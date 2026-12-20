import type { CSSProperties } from 'react';
import { MAX_ENERGY } from '@manhwa-arena/shared';

interface EnergyVialProps {
  energy: number;
}

const BUBBLES: Array<{ left: string; size: number; delay: string; dur: string; bx: string }> = [
  { left: '22%', size: 5, delay: '0s', dur: '2.1s', bx: '4px' },
  { left: '58%', size: 4, delay: '0.7s', dur: '2.5s', bx: '-3px' },
  { left: '40%', size: 6, delay: '1.3s', dur: '2.8s', bx: '2px' },
  { left: '70%', size: 3.5, delay: '1.9s', dur: '2.0s', bx: '-4px' },
];

export function EnergyVial({ energy }: EnergyVialProps) {
  const clamped = Math.max(0, Math.min(MAX_ENERGY, energy));
  const fillPercent = (clamped / MAX_ENERGY) * 100;

  return (
    <div
      className="relative shrink-0 w-[52px] flex flex-col items-center justify-end pb-0.5 select-none -mt-6 z-20"
      title={`انرژی تیمی: ${clamped}/${MAX_ENERGY}`}
      style={{ filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.92))' }}
    >
      {/* درپوش برنزی بالای لوله */}
      <div
        className="w-[34px] h-[10px] z-20 -mb-[2px]"
        style={{
          clipPath: 'polygon(4px 0, calc(100% - 4px) 0, 100% 100%, 0 100%)',
          background: 'linear-gradient(180deg, #f3d28e 0%, #9a702c 55%, #4a3110 100%)',
          border: '1.5px solid #07070d',
        }}
      />

      {/* لوله شیشه‌ای عمودی انرژی با مایع آبی درخشان و حباب‌های متحرک */}
      <div
        className="relative w-[30px] flex-1 min-h-[76px] p-[2.5px] z-10"
        style={{
          borderRadius: '10px 10px 4px 4px',
          background: 'linear-gradient(90deg, #6b4b1a 0%, #e6c681 35%, #5b3f14 70%, #d4af64 100%)',
          boxShadow: 'inset 0 0 4px #000',
        }}
      >
        <div
          className="relative h-full w-full overflow-hidden"
          style={{
            borderRadius: '7px 7px 2px 2px',
            background: 'linear-gradient(90deg, #060913 0%, #0d1629 50%, #050710 100%)',
            boxShadow: 'inset 0 0 10px rgba(0,0,0,0.95)',
          }}
        >
          {/* مایع آبی درخشان */}
          <div
            className="absolute inset-x-0 bottom-0 transition-all duration-500 ease-out"
            style={{
              height: `${fillPercent}%`,
              background:
                'linear-gradient(180deg, #bae6fd 0%, #38bdf8 16%, #0284c7 62%, #1e3a8a 100%)',
              boxShadow: '0 0 16px rgba(56, 189, 248, 0.9), inset 0 2px 6px rgba(255,255,255,0.65)',
            }}
          >
            {/* موج درخشان سطح مایع */}
            {clamped > 0 && (
              <div
                className="absolute -top-1 left-0 w-[160%] h-[5px] animate-mana-wave opacity-90"
                style={{
                  background:
                    'radial-gradient(ellipse at center, #ffffff 0%, #7dd3fc 55%, transparent 100%)',
                }}
              />
            )}

            {/* حباب‌های متحرک داخل مایع */}
            {clamped > 0 &&
              BUBBLES.map((b, i) => (
                <span
                  key={i}
                  className="animate-mana-bubble absolute bottom-1 rounded-full bg-white/80"
                  style={
                    {
                      left: b.left,
                      width: `${b.size}px`,
                      height: `${b.size}px`,
                      animationDelay: b.delay,
                      '--bdur': b.dur,
                      '--bx': b.bx,
                      boxShadow: '0 0 4px #e0f2fe',
                    } as CSSProperties
                  }
                />
              ))}
          </div>

          {/* خطوط درجه‌بندی ۰ تا ۶ روی شیشه */}
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-evenly z-10">
            {Array.from({ length: MAX_ENERGY - 1 }).map((_, idx) => (
              <div
                key={idx}
                className="w-full h-[1px] bg-black/55 border-b border-white/10"
              />
            ))}
          </div>

          {/* انعکاس براق شیشه */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-[3px] w-[4px] rounded-full bg-gradient-to-b from-white/55 via-white/15 to-transparent z-20"
          />
        </div>
      </div>

      {/* الماس/نگین حجاری‌شده عدد انرژی در پایین لوله */}
      <div className="relative -mt-2.5 z-30 h-[40px] w-[40px] flex items-center justify-center">
        <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="ev-rim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#b45309" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
            <linearGradient id="ev-gem" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={clamped > 0 ? '#bae6fd' : '#334155'} />
              <stop offset="48%" stopColor={clamped > 0 ? '#0284c7' : '#1e293b'} />
              <stop offset="100%" stopColor={clamped > 0 ? '#1e3a8a' : '#0f172a'} />
            </linearGradient>
          </defs>
          {/* قاب الماس فلزی */}
          <polygon points="24,1 47,24 24,47 1,24" fill="#06060b" />
          <polygon points="24,3 45,24 24,45 3,24" fill="url(#ev-rim)" />
          {/* نگین داخلی */}
          <polygon points="24,7 41,24 24,41 7,24" fill="url(#ev-gem)" stroke="#07070d" strokeWidth="1.6" />
          {/* بازتاب براق روی الماس */}
          <polygon points="24,7 41,24 24,24" fill="#ffffff" fillOpacity={clamped > 0 ? '0.26' : '0.08'} />
          <polygon points="24,7 7,24 24,24" fill="#ffffff" fillOpacity={clamped > 0 ? '0.42' : '0.12'} />
        </svg>
        <span className="relative z-10 text-base game-num-lg text-white leading-none">
          {clamped}
        </span>
      </div>
    </div>
  );
}
