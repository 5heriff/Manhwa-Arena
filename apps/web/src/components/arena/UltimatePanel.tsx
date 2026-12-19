import { CHARACTER_BY_ID, FACTION_BY_ID } from '@manhwa-arena/shared';
import type { ActiveUltPanel } from '../../store/battleStore';
import { FACTION_VISUALS } from './constants';

interface UltimatePanelProps {
  panel: ActiveUltPanel;
}

export function UltimatePanel({ panel }: UltimatePanelProps) {
  const charDef = CHARACTER_BY_ID.get(panel.characterId);
  if (!charDef) return null;

  const factionVisual = FACTION_VISUALS[charDef.faction];
  const factionDef = FACTION_BY_ID.get(charDef.faction);

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/75 backdrop-blur-[2px] pointer-events-none animate-ult-banner">
      {/* بنر سینمایی افقی تمام‌عرض مانهوایی */}
      <div className="relative w-full py-7 border-y-4 border-amber-400 bg-black/90 shadow-[0_0_80px_rgba(0,0,0,0.95)] overflow-hidden">
        <div
          className={`absolute inset-0 bg-gradient-to-l ${factionVisual.ultGradient} opacity-95`}
        />
        <div className="absolute inset-0 manhwa-speedlines" />

        <div className="relative z-10 max-w-4xl mx-auto px-8 flex items-center justify-between gap-6">
          {/* بخش راست: آواتار و نام کاراکتر */}
          <div className="flex items-center gap-4">
            <div className="h-24 w-24 rounded-2xl border-2 border-amber-400/90 bg-black/60 flex items-center justify-center text-6xl shadow-[0_0_30px_rgba(250,204,21,0.5)]">
              {factionVisual.icon}
            </div>
            <div className="text-right">
              <span className="inline-block text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/50 mb-1.5">
                ⚡ بیداری اولتیمیت • {factionDef?.nameFa}
              </span>
              <h2 className="text-3xl font-black text-white drop-shadow-md">
                {charDef.nameFa}
              </h2>
              <p className="text-xs text-neutral-300 mt-0.5">
                {charDef.titleFa} — {charDef.skills.ultimate.nameFa}
              </p>
            </div>
          </div>

          {/* بخش چپ: کادر کمیک دیالوگ ultPanelQuote */}
          <div className="relative max-w-md rounded-2xl bg-white text-neutral-950 px-6 py-4 shadow-[8px_8px_0px_#f59e0b] border-3 border-neutral-950 -skew-x-6">
            <p className="skew-x-6 text-2xl font-black leading-snug text-center">
              «{panel.quote}»
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
