import {
  CHARACTER_BY_ID,
  FACTION_BY_ID,
  type UserCharacterDTO,
} from '@manhwa-arena/shared';
import { getCharacterStandUrl } from '../../utils/assets';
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
  const ringColor = synergyActive ? factionVis.vfxPrimary : '#c89843';

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'group relative flex flex-col items-center justify-end cursor-pointer select-none transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98]',
        isCenter ? 'w-[220px] -mt-5 z-20' : 'w-[190px] mt-3 z-10',
      ].join(' ')}
    >
      {/* فیگور قدی قهرمان روی سکوی باز */}
      <div
        className={[
          'relative w-full flex items-end justify-center',
          isCenter ? 'h-[268px]' : 'h-[234px]',
        ].join(' ')}
      >
        {/* هاله عمودی ظریف پشت قهرمان */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 w-[135px] h-[165px] rounded-full blur-[34px] opacity-38 transition-opacity group-hover:opacity-60"
          style={{ background: ringColor }}
        />

        {/* تصویر قدی با انیمیشن تنفس */}
        <div
          className="relative z-10 h-full w-full flex items-end justify-center animate-idle-breath"
          style={{
            animationDelay: isCenter ? '0s' : '0.6s',
            filter: 'drop-shadow(0 12px 18px rgba(0,0,0,0.75))',
          }}
        >
          <SmartImage
            src={getCharacterStandUrl(characterId)}
            alt={def.nameFa}
            className="h-full w-full object-contain object-bottom pointer-events-none"
            fallback={
              <div className="flex flex-col items-center justify-center h-[160px] w-[110px] mb-4">
                <GameIcon name={factionVis.icon} className="h-14 w-14 opacity-40" />
              </div>
            }
          />
        </div>

        {/* بج ارتقا بالای سر قهرمان */}
        {userChar.canUpgrade && (
          <span
            className="absolute top-2 left-1/2 -translate-x-1/2 z-30 px-2.5 py-0.5 text-[10px] font-black text-neutral-950 animate-bounce"
            style={{
              clipPath: 'polygon(6px 0, calc(100% - 6px) 0, 100% 50%, calc(100% - 6px) 100%, 6px 100%, 0 50%)',
              background: 'linear-gradient(180deg, #6ee7b7, #10b981)',
              filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.9))',
            }}
          >
            ارتقا ↑
          </span>
        )}
      </div>

      {/* سکوی سنگی جادویی + حلقه هاله سینرژی زیر پای کاراکتر */}
      <div className="relative -mt-6 w-full flex flex-col items-center pointer-events-none">
        <svg
          viewBox="0 0 220 74"
          className="w-full h-[64px] overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`ped-top-${characterId}`} cx="50%" cy="42%" r="55%">
              <stop offset="0%" stopColor="#353147" />
              <stop offset="68%" stopColor="#1b1826" />
              <stop offset="100%" stopColor="#0b0a12" />
            </radialGradient>
            <linearGradient id={`ped-side-${characterId}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0a0910" />
              <stop offset="30%" stopColor="#2c2420" />
              <stop offset="60%" stopColor="#19151d" />
              <stop offset="100%" stopColor="#08070d" />
            </linearGradient>
          </defs>

          {/* سایه نرم روی زمین لابی */}
          <ellipse cx="110" cy="54" rx="94" ry="18" fill="#000000" fillOpacity="0.62" />

          {/* بدنه سنگی سکو */}
          <path
            d="M28 32 L28 46 C28 58 65 66 110 66 C155 66 192 58 192 46 L192 32 Z"
            fill={`url(#ped-side-${characterId})`}
            stroke="#07070d"
            strokeWidth="2.4"
          />

          {/* سطح بالایی سکو */}
          <ellipse
            cx="110"
            cy="32"
            rx="82"
            ry="20"
            fill={`url(#ped-top-${characterId})`}
            stroke={synergyActive ? ringColor : '#b4873a'}
            strokeWidth="2.5"
          />

          {/* حلقه هاله جادویی سینرژی */}
          <ellipse
            cx="110"
            cy="32"
            rx="68"
            ry="14.5"
            fill="none"
            stroke={ringColor}
            strokeWidth={synergyActive ? '2.4' : '1.4'}
            strokeDasharray={synergyActive ? '10 6' : '6 8'}
            className={synergyActive ? 'animate-pedestal-pulse' : 'opacity-55'}
            style={{
              filter: synergyActive ? `drop-shadow(0 0 8px ${ringColor})` : undefined,
            }}
          />

          {/* سایه تماس زیر کفش */}
          <ellipse cx="110" cy="31" rx="44" ry="8" fill="#000000" fillOpacity="0.72" />
        </svg>

        {/* بج لول و نام قهرمان به شکل تمیز زیر پای سکو */}
        <div
          className="-mt-4 relative z-20 flex items-center gap-1.5 px-3 py-1"
          style={{
            clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 50%, calc(100% - 8px) 100%, 8px 100%, 0 50%)',
            background: 'linear-gradient(180deg, #241f31 0%, #0d0c16 100%)',
            filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.92))',
            borderBottom: `2px solid ${synergyActive ? ringColor : '#b4873a'}`,
          }}
        >
          <span
            className="h-5 w-5 rounded-full flex items-center justify-center text-[9.5px] game-num text-amber-100 border border-[#07070d]"
            style={{
              background: 'linear-gradient(155deg, #fbbf24 0%, #92400e 100%)',
            }}
          >
            {userChar.level}
          </span>
          <div className="text-right leading-none">
            <div className="text-[10.5px] font-black text-amber-50 whitespace-nowrap game-title-stroke">
              {def.nameFa}
            </div>
            <div className="text-[8px] font-bold text-neutral-300 whitespace-nowrap mt-[1px]">
              {factionDef?.nameFa}
            </div>
          </div>
        </div>
      </div>
    </button>
  );
}
