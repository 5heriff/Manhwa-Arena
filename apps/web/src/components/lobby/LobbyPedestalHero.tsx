import {
  CHARACTER_BY_ID,
  FACTION_BY_ID,
  type RarityId,
  type UserCharacterDTO,
} from '@manhwa-arena/shared';
import { getCharacterStandUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { FACTION_VISUALS } from '../arena/constants';
import { SmartImage } from '../common/SmartImage';
import { GameIcon } from '../game-ui';

interface LobbyPedestalHeroProps {
  characterId: string;
  userChar: UserCharacterDTO;
  isCenter: boolean;
  synergyActive: boolean;
  onClick: () => void;
}

const RARITY_BORDER: Record<RarityId, string> = {
  common: '#4B5770',
  rare: '#38BDF8',
  epic: '#A78BFA',
  legendary: '#E6A83A',
};

export function LobbyPedestalHero({
  characterId,
  userChar,
  isCenter,
  synergyActive,
  onClick,
}: LobbyPedestalHeroProps) {
  const def = CHARACTER_BY_ID.get(characterId);
  if (!def) return null;

  const factionVis = FACTION_VISUALS[def.faction];
  const factionDef = FACTION_BY_ID.get(def.faction);
  const rarityBorder = RARITY_BORDER[def.rarity] ?? '#38445C';
  const ringColor = synergyActive ? '#38BDF8' : '#38445C';

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'group relative flex flex-col items-center justify-end cursor-pointer select-none transition-transform duration-150 hover:scale-[1.025] active:scale-[0.985] focus:outline-none',
        isCenter ? 'w-[228px] -mt-6 z-20' : 'w-[194px] mt-2 z-10',
      ].join(' ')}
    >
      {/* فیگور قدی قهرمان روی سکوی معماری‌شده */}
      <div
        className={[
          'relative w-full flex items-end justify-center',
          isCenter ? 'h-[288px]' : 'h-[246px]',
        ].join(' ')}
      >
        {/* نور موضعی صحنه (Radial Spotlight خالص CSS بدون blur) برای جدا کردن قهرمان از پس‌زمینه تیره */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 bottom-0 -translate-x-1/2 z-0"
          style={{
            width: isCenter ? '220px' : '188px',
            height: isCenter ? '265px' : '225px',
            background: synergyActive
              ? 'radial-gradient(ellipse 52% 62% at 50% 56%, rgba(56, 189, 248, 0.28) 0%, rgba(56, 189, 248, 0.09) 42%, transparent 72%)'
              : 'radial-gradient(ellipse 52% 62% at 50% 56%, rgba(230, 168, 58, 0.18) 0%, rgba(148, 163, 184, 0.08) 44%, transparent 72%)',
          }}
        />
        {/* تصویر قدی با انیمیشن تنفس نرم (بدون filter: drop-shadow سنگین) */}
        <div
          className="relative z-10 h-full w-full flex items-end justify-center animate-idle-breath"
          style={{
            animationDelay: isCenter ? '0s' : '0.6s',
          }}
        >
          <SmartImage
            src={getCharacterStandUrl(characterId)}
            alt={def.nameFa}
            className="h-full w-full object-contain object-bottom pointer-events-none"
            fallback={
              <div className="flex flex-col items-center justify-center h-[160px] w-[110px] mb-4">
                <GameIcon name={factionVis.icon} className="h-14 w-14 text-[#647087] opacity-50" />
              </div>
            }
          />
        </div>

        {/* نشانگر ارتقا — مینیمال و خوانا */}
        {userChar.canUpgrade && (
          <span
            className="absolute top-3 left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-bold text-[#052016] bg-[#10B981] border border-[#6EE7B7]/80"
            style={{
              clipPath: 'polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)',
            }}
          >
            <GameIcon name="arrow_up" className="h-3 w-3 text-[#052016]" />
            <span>ارتقا</span>
          </span>
        )}
      </div>

      {/* سکوی سنگی-فولادی تمیز (Pure CSS، صفر SVG و صفر drop-shadow) */}
      <div className="relative -mt-4 w-full flex flex-col items-center pointer-events-none">
        {/* صفحه بالایی سکو */}
        <div
          className="relative flex items-center justify-center"
          style={{
            width: isCenter ? '190px' : '164px',
            height: isCenter ? '38px' : '32px',
            borderRadius: '50%',
            background: 'radial-gradient(ellipse at 50% 42%, #242C3D 0%, #141925 66%, #0B0E15 100%)',
            border: `1.5px solid ${synergyActive ? 'rgba(56, 189, 248, 0.72)' : '#38445C'}`,
            boxShadow: synergyActive
              ? '0 0 18px rgba(56, 189, 248, 0.22), 0 10px 22px rgba(0, 0, 0, 0.72)'
              : '0 10px 20px rgba(0, 0, 0, 0.72)',
          }}
        >
          {/* حلقه داخلی تاکتیکی سکو */}
          <div
            className={synergyActive ? 'animate-pedestal-pulse' : 'opacity-45'}
            style={{
              width: '78%',
              height: '66%',
              borderRadius: '50%',
              border: `1px ${synergyActive ? 'solid' : 'dashed'} ${ringColor}`,
            }}
          />
          {/* سایه تماس زیر پای قهرمان */}
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              width: '54%',
              height: '46%',
              background: 'radial-gradient(ellipse, rgba(0,0,0,0.78) 0%, transparent 72%)',
            }}
          />
        </div>

        {/* بدنه عمودی کوتاه زیر لبه سکو */}
        <div
          aria-hidden="true"
          className="-mt-[14px] -z-10"
          style={{
            width: isCenter ? '186px' : '160px',
            height: '18px',
            borderRadius: '0 0 50% 50% / 0 0 100% 100%',
            background: 'linear-gradient(90deg, #080A0F 0%, #1C2332 32%, #131823 68%, #080A0F 100%)',
            borderBottom: '1px solid #262F42',
          }}
        />

        {/* پلیت نام و سطح خوانا با حاشیه دقیق کمیابی */}
        <div
          className="-mt-2.5 relative z-20 flex items-center gap-2 px-2.5 py-1 bg-[#0E121B]/95 border border-[#262F42] transition-colors group-hover:bg-[#141A27]"
          style={{
            clipPath: 'polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)',
            borderBottomWidth: '2px',
            borderBottomColor: rarityBorder,
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
          }}
        >
          <span
            className="h-[20px] min-w-[20px] px-1 flex items-center justify-center text-[10px] game-num text-[#F1EFEA] bg-[#181E2B] border"
            style={{
              borderColor: rarityBorder,
              clipPath: 'polygon(3px 0, 100% 0, 100% calc(100% - 3px), calc(100% - 3px) 100%, 0 100%, 0 3px)',
            }}
          >
            {formatFaNumber(userChar.level)}
          </span>
          <div className="text-right leading-none min-w-0">
            <div className="text-[11px] font-bold text-[#F1EFEA] whitespace-nowrap group-hover:text-[#FDE68A] transition-colors">
              {def.nameFa}
            </div>
            <div className="text-[8.5px] font-medium text-[#96A0B5] whitespace-nowrap mt-[2px]">
              {factionDef?.nameFa}
            </div>
          </div>
        </div>
      </div>
    </button>
  );
}
