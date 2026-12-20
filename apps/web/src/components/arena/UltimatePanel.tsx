import { CHARACTER_BY_ID, FACTION_BY_ID } from '@manhwa-arena/shared';
import type { ActiveUltPanel } from '../../store/battleStore';
import { getCharacterPortraitUrl, getCharacterUltPanelUrl } from '../../utils/assets';
import { SmartImage } from '../common/SmartImage';
import { GameIcon } from '../game-ui';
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
    <div
      dir="ltr"
      className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/82 backdrop-blur-[3px] animate-ult-banner"
    >
      {/* خطوط سرعت تمام‌صفحه پس‌زمینه هم‌رنگ جناح */}
      <div
        className="animate-ult-speedlines absolute -inset-x-48 inset-y-0 opacity-45"
        style={{
          backgroundImage: `repeating-linear-gradient(
            -12deg,
            ${factionVisual.vfxPrimary}40 0px,
            ${factionVisual.vfxPrimary}40 2px,
            transparent 2px,
            transparent 22px
          )`,
        }}
      />

      {/* هاله نوری محو پشت بنر */}
      <div
        className="absolute inset-x-0 h-[62%] opacity-35 blur-3xl"
        style={{
          background: `linear-gradient(90deg, ${factionVisual.vfxPrimary} 0%, ${factionVisual.vfxSecondary} 45%, transparent 90%)`,
        }}
      />

      {/* بنر سینمایی افقی با ارتفاع ۴۵٪ صحنه */}
      <div
        className="animate-ult-comic-slide relative w-full h-[45%] min-h-[240px] max-h-[340px] overflow-hidden border-y-4 bg-[#06070d]"
        style={{
          borderColor: factionVisual.ultBorderColor,
          boxShadow: factionVisual.ultGlowShadow,
        }}
      >
        {/* تصویر اصلی ult_panel.webp با زوم آرام (Ken Burns) روی کل ۳ ثانیه */}
        <div className="animate-ult-ken-burns absolute inset-0">
          <SmartImage
            src={getCharacterUltPanelUrl(panel.characterId)}
            alt={charDef.nameFa}
            className="h-full w-full object-cover object-left"
            fallback={
              <div
                className={`relative h-full w-full bg-gradient-to-r ${factionVisual.ultGradient}`}
              >
                <div className="absolute left-12 top-1/2 -translate-y-1/2 h-40 w-40 rounded-2xl border-2 border-white/30 overflow-hidden shadow-2xl">
                  <SmartImage
                    src={getCharacterPortraitUrl(panel.characterId)}
                    alt={charDef.nameFa}
                    className="h-full w-full object-cover"
                    fallback={
                      <div className="flex h-full w-full items-center justify-center text-7xl">
                        {factionVisual.icon}
                      </div>
                    }
                  />
                </div>
              </div>
            }
            overlay={
              /* گرادیان بسیار ملایم فقط روی سمت راست خالی تصویر — صورت کاراکتر سمت چپ ۱۰۰٪ واضح می‌ماند */
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(to left, rgba(5,6,12,0.86) 0%, rgba(5,6,12,0.52) 30%, rgba(5,6,12,0.06) 52%, transparent 66%)',
                }}
              />
            }
          />
        </div>

        {/* نوارهای نازک خطوط سرعت هم‌رنگ جناح در بالا و پایین بنر */}
        <div
          className="animate-ult-speedlines pointer-events-none absolute -inset-x-48 top-0 h-[5px] opacity-90"
          style={{
            backgroundImage: `repeating-linear-gradient(
              90deg,
              ${factionVisual.vfxSecondary} 0px,
              ${factionVisual.vfxSecondary} 44px,
              transparent 44px,
              transparent 76px
            )`,
          }}
        />
        <div
          className="animate-ult-speedlines pointer-events-none absolute -inset-x-48 bottom-0 h-[5px] opacity-90"
          style={{
            backgroundImage: `repeating-linear-gradient(
              90deg,
              ${factionVisual.vfxPrimary} 0px,
              ${factionVisual.vfxPrimary} 52px,
              transparent 52px,
              transparent 84px
            )`,
          }}
        />

        {/* لایه خطوط سرعت مورب بسیار ظریف فقط در لبه‌ها تا روی چهره کاراکتر نیفتد */}
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-[44%] opacity-35"
          style={{
            backgroundImage: `repeating-linear-gradient(
              -16deg,
              ${factionVisual.vfxSecondary}44 0px,
              ${factionVisual.vfxSecondary}44 1.5px,
              transparent 1.5px,
              transparent 16px
            )`,
            maskImage: 'linear-gradient(to left, black 35%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to left, black 35%, transparent 100%)',
          }}
        />

        {/* متن نام مهارت و دیالوگ فقط در نیمه خالی سمت راست بنر (بدون پوشاندن چهره کاراکتر در سمت چپ) */}
        <div
          dir="rtl"
          className="relative z-10 ml-auto flex h-full w-[44%] min-w-[300px] max-w-[490px] flex-col justify-center gap-3 pr-7 pl-4 text-right"
        >
          <div className="flex flex-col items-start gap-1">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-black backdrop-blur-xs ${factionVisual.ultBadgeClass}`}
            >
              <GameIcon name="lightning" className="h-3.5 w-3.5" />
              <span>بیداری اولتیمیت • {factionDef?.nameFa}</span>
            </span>

            <h2
              className="text-3xl font-black leading-tight text-white drop-shadow-[0_3px_12px_rgba(0,0,0,0.95)]"
            >
              {charDef.nameFa}
            </h2>

            <p
              className="text-base font-black tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
              style={{ color: factionVisual.vfxSecondary }}
            >
              «{charDef.skills.ultimate.nameFa}»
            </p>
          </div>

          {/* کادر کمیک‌استریپی دیالوگ ultPanelQuote */}
          <div
            className="animate-ult-quote-pop relative w-fit max-w-full rounded-2xl border-[3px] border-neutral-950 bg-white px-5 py-3 text-neutral-950"
            style={{
              boxShadow: factionVisual.ultQuoteShadow,
            }}
          >
            <p className="skew-x-6 text-xl font-black leading-snug">
              «{panel.quote}»
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
