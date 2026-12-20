import { useState } from 'react';
import {
  CHARACTERS,
  CHARACTERS_CATALOG,
  FACTION_BY_ID,
  TEAM_SIZE,
  TeamMemberSelection,
} from '@manhwa-arena/shared';
import { FACTION_VISUALS, RARITY_VISUALS, ROLE_LABELS_FA } from '../arena/constants';
import { GameIcon } from '../game-ui';

interface QuickLobbyProps {
  connected: boolean;
  onStartBotMatch: (team: TeamMemberSelection[]) => void;
}

const DEFAULT_TEAM_IDS = ['sung_jinwoo', 'kim_dokja', 'jin_taekyung'];

export function QuickLobby({ connected, onStartBotMatch }: QuickLobbyProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(DEFAULT_TEAM_IDS);

  const toggleCharacter = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= TEAM_SIZE) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const handleStart = () => {
    if (selectedIds.length !== TEAM_SIZE) return;
    const team: TeamMemberSelection[] = selectedIds.map((id) => {
      const def = CHARACTERS.find((c) => c.id === id)!;
      const startLevel = CHARACTERS_CATALOG.rarities[def.rarity].startLevel;
      return { characterId: id, level: startLevel };
    });
    onStartBotMatch(team);
  };

  return (
    <div className="flex flex-col h-full w-full bg-[radial-gradient(ellipse_at_top,_rgba(124,58,237,0.28),_transparent_58%)]">
      {/* هدر */}
      <header className="px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-4 bg-black/40">
        <div>
          <h1 className="text-xl font-black tracking-tight text-white inline-flex items-center gap-1.5">
            <GameIcon name="swords" className="h-5 w-5" /> مانهوا آرنا
          </h1>
          <p className="text-[11px] text-neutral-400">
            تیم ۳ نفره خود را انتخاب کنید و وارد مبارزه نوبتی افقی (۱۶:۹) مقابل حریف شوید.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-neutral-300 bg-white/5 border border-white/10 px-3 py-1 rounded-full">
            تیم انتخابی: {selectedIds.length}/{TEAM_SIZE}
          </span>
          <span
            className={[
              'text-[11px] font-bold px-3 py-1 rounded-full border',
              connected
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                : 'bg-amber-500/15 text-amber-300 border-amber-400/40 animate-pulse',
            ].join(' ')}
          >
            {connected ? '● متصل به سرور' : '○ در حال اتصال...'}
          </span>
        </div>
      </header>

      {/* شبکه ۴ ستونه کاراکترها */}
      <div className="flex-1 overflow-y-auto px-6 py-3">
        <div className="grid grid-cols-4 gap-2.5">
          {CHARACTERS.map((char) => {
            const isPicked = selectedIds.includes(char.id);
            const factionVis = FACTION_VISUALS[char.faction];
            const rarityVis = RARITY_VISUALS[char.rarity];
            const factionDef = FACTION_BY_ID.get(char.faction);
            const rarityDef = CHARACTERS_CATALOG.rarities[char.rarity];

            return (
              <button
                key={char.id}
                type="button"
                onClick={() => toggleCharacter(char.id)}
                className={[
                  'relative rounded-xl border p-2 text-right transition-all cursor-pointer',
                  `bg-gradient-to-b ${factionVis.cardGradient}`,
                  rarityVis.border,
                  isPicked
                    ? 'ring-2 ring-amber-400 scale-[1.02] brightness-115'
                    : 'opacity-80 hover:opacity-100',
                ].join(' ')}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <GameIcon name={factionVis.icon} className="h-4 w-4" />
                  <span className={`text-[9px] px-1.5 py-0.5 rounded ${rarityVis.badge}`}>
                    {rarityDef.nameFa}
                  </span>
                </div>

                <div className="text-xs font-extrabold text-white truncate">
                  {char.nameFa}
                </div>
                <div className="text-[9px] text-neutral-400 truncate mb-1.5">
                  {factionDef?.nameFa} • {ROLE_LABELS_FA[char.role] ?? char.role}
                </div>

                <div className="flex items-center justify-between text-[9px] text-neutral-300 bg-black/40 rounded-lg px-1.5 py-0.5 tabular-nums">
                  <span className="inline-flex items-center gap-0.5"><GameIcon name="heart" className="h-3 w-3" /> {char.baseStats.hp}</span>
                  <span className="inline-flex items-center gap-0.5"><GameIcon name="swords" className="h-3 w-3" /> {char.baseStats.atk}</span>
                  <span className="inline-flex items-center gap-0.5"><GameIcon name="lightning" className="h-3 w-3" /> {char.baseStats.speed}</span>
                </div>

                {isPicked && (
                  <span className="absolute -top-1.5 -left-1.5 h-5 w-5 rounded-full bg-amber-400 text-neutral-950 text-[11px] font-black flex items-center justify-center shadow">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* نوار پایین شروع مبارزه */}
      <footer className="px-6 py-3 bg-neutral-950/95 border-t border-white/10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-neutral-300 min-w-0">
          <span className="font-bold text-amber-300 shrink-0">اعضای تیم:</span>
          <div className="flex items-center gap-1.5 truncate">
            {selectedIds.map((id) => {
              const c = CHARACTERS.find((item) => item.id === id);
              return (
                <span
                  key={id}
                  className="px-2 py-0.5 rounded-lg bg-white/10 border border-white/10 text-[11px] font-bold text-white"
                >
                  {c?.nameFa}
                </span>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={!connected || selectedIds.length !== TEAM_SIZE}
          onClick={handleStart}
          className={[
            'shrink-0 px-8 py-2.5 rounded-xl font-black text-sm transition-all',
            connected && selectedIds.length === TEAM_SIZE
              ? 'bg-gradient-to-l from-violet-600 via-fuchsia-600 to-amber-500 text-white shadow-lg shadow-violet-600/30 hover:brightness-110 active:scale-[0.98] cursor-pointer'
              : 'bg-neutral-800 text-neutral-500 cursor-not-allowed',
          ].join(' ')}
        >
          {connected ? (
            <span className="inline-flex items-center gap-1.5">شروع مبارزه ۳ به ۳ <GameIcon name="swords" className="h-4 w-4" /></span>
          ) : 'در حال اتصال...'}
        </button>
      </footer>
    </div>
  );
}
