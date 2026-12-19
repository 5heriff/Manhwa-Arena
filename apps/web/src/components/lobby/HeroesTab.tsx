import { useEffect, useMemo, useState } from 'react';
import {
  CHARACTERS,
  CHARACTERS_CATALOG,
  CHARACTER_BY_ID,
  FACTION_BY_ID,
  STAT_LABELS_FA,
  TEAM_SIZE,
  computeTeamSynergy,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { FACTION_VISUALS, RARITY_VISUALS, ROLE_LABELS_FA } from '../arena/constants';
import { useGameStore } from '../../store/gameStore';

interface HeroesTabProps {
  profile: UserProfileDTO;
}

export function HeroesTab({ profile }: HeroesTabProps) {
  const updateDeck = useGameStore((s) => s.updateDeck);
  const upgradeCharacter = useGameStore((s) => s.upgradeCharacter);
  const isBusy = useGameStore((s) => s.isBusy);

  const [selectedIds, setSelectedIds] = useState<string[]>(profile.deck);

  useEffect(() => {
    setSelectedIds(profile.deck);
  }, [profile.deck]);

  const ownedMap = useMemo(
    () => new Map(profile.characters.map((c) => [c.characterId, c])),
    [profile.characters],
  );

  const previewSynergy = useMemo(
    () => computeTeamSynergy(selectedIds, CHARACTER_BY_ID, FACTION_BY_ID),
    [selectedIds],
  );

  const deckDirty = useMemo(() => {
    if (selectedIds.length !== profile.deck.length) return true;
    return selectedIds.some((id, idx) => id !== profile.deck[idx]);
  }, [selectedIds, profile.deck]);

  const toggleSelect = (charId: string) => {
    if (!ownedMap.has(charId)) return;
    setSelectedIds((prev) => {
      if (prev.includes(charId)) {
        return prev.filter((id) => id !== charId);
      }
      if (prev.length >= TEAM_SIZE) {
        return [...prev.slice(1), charId];
      }
      return [...prev, charId];
    });
  };

  const handleSaveDeck = () => {
    if (selectedIds.length !== TEAM_SIZE) return;
    void updateDeck(selectedIds);
  };

  return (
    <div className="h-full w-full flex flex-col px-5 py-2.5 overflow-hidden">
      {/* نوار پیش‌نمایش زنده تیم و سینرژی */}
      <div className="shrink-0 mb-2.5 rounded-2xl bg-black/45 border border-white/10 px-4 py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-extrabold text-amber-300 shrink-0">
            تیم انتخابی ({selectedIds.length}/{TEAM_SIZE}):
          </span>
          <div className="flex items-center gap-1.5 min-w-0">
            {selectedIds.map((id) => {
              const def = CHARACTER_BY_ID.get(id);
              if (!def) return null;
              const fVis = FACTION_VISUALS[def.faction];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleSelect(id)}
                  className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold text-white flex items-center gap-1 cursor-pointer hover:brightness-125 ${fVis.badgeBg}`}
                >
                  <span>{fVis.icon}</span>
                  <span>{def.nameFa}</span>
                  <span className="text-rose-300/80 text-[9px]">✕</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {previewSynergy ? (
            <span
              className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${FACTION_VISUALS[previewSynergy.factionId].badgeBg}`}
            >
              {FACTION_VISUALS[previewSynergy.factionId].icon} سینرژی {previewSynergy.factionNameFa} ({previewSynergy.count}): +{Math.round(previewSynergy.bonusPercent * 100)}% {STAT_LABELS_FA[previewSynergy.stat]}
            </span>
          ) : (
            <span className="text-[10px] text-neutral-400">
              ۲ یا ۳ قهرمان هم‌جناح = سینرژی فعال
            </span>
          )}

          <button
            type="button"
            disabled={isBusy || !deckDirty || selectedIds.length !== TEAM_SIZE}
            onClick={handleSaveDeck}
            className={[
              'px-4 py-1.5 rounded-xl text-[11px] font-black transition-all',
              !isBusy && deckDirty && selectedIds.length === TEAM_SIZE
                ? 'bg-gradient-to-l from-emerald-500 to-teal-500 text-neutral-950 hover:brightness-110 cursor-pointer shadow'
                : 'bg-neutral-800 text-neutral-500 cursor-not-allowed',
            ].join(' ')}
          >
            {deckDirty ? 'ذخیره تیم' : 'ذخیره شده ✓'}
          </button>
        </div>
      </div>

      {/* لیست ۱۶ قهرمان (بازشده و قفل‌شده با رنگ‌بندی کمیابی) */}
      <div className="flex-1 overflow-y-auto pl-1">
        <div className="grid grid-cols-4 gap-2.5 pb-1">
          {CHARACTERS.map((char) => {
            const owned = ownedMap.get(char.id);
            const isPicked = selectedIds.includes(char.id);
            const factionVis = FACTION_VISUALS[char.faction];
            const rarityVis = RARITY_VISUALS[char.rarity];
            const rarityDef = CHARACTERS_CATALOG.rarities[char.rarity];
            const factionDef = FACTION_BY_ID.get(char.faction);
            const level = owned?.level ?? rarityDef.startLevel;
            const scale = 1 + 0.07 * (level - 1);

            const reqCards = owned?.upgradeCardsRequired ?? null;
            const reqGold = owned?.upgradeCostGold ?? null;
            const cardProgress =
              reqCards && reqCards > 0
                ? Math.min(100, Math.round(((owned?.cardsCount ?? 0) / reqCards) * 100))
                : 100;

            return (
              <div
                key={char.id}
                onClick={() => toggleSelect(char.id)}
                className={[
                  'relative rounded-xl border p-2.5 transition-all flex flex-col justify-between bg-gradient-to-b',
                  factionVis.cardGradient,
                  rarityVis.border,
                  owned ? rarityVis.glow : 'opacity-50 grayscale-[65%]',
                  owned ? 'cursor-pointer hover:brightness-110' : 'cursor-default',
                  isPicked ? 'ring-2 ring-amber-400 brightness-110' : '',
                ].join(' ')}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <div className="flex items-center gap-1">
                      <span className="text-sm leading-none">{factionVis.icon}</span>
                      <span className={`text-[9px] px-1.5 py-[1px] rounded ${rarityVis.badge}`}>
                        {rarityDef.nameFa}
                      </span>
                    </div>
                    {owned ? (
                      <span className="text-[10px] font-black text-amber-300 bg-black/50 px-1.5 py-[1px] rounded tabular-nums">
                        Lv.{owned.level}
                      </span>
                    ) : (
                      <span className="text-[9px] font-bold text-neutral-300 bg-black/60 px-1.5 py-[1px] rounded">
                        🔒 قفل
                      </span>
                    )}
                  </div>

                  <div className="text-xs font-black text-white truncate">{char.nameFa}</div>
                  <div className="text-[9px] text-neutral-400 truncate mb-1.5">
                    {factionDef?.nameFa} • {ROLE_LABELS_FA[char.role] ?? char.role}
                  </div>

                  <div className="flex items-center justify-between text-[9px] text-neutral-200 bg-black/40 rounded-lg px-1.5 py-0.5 tabular-nums mb-1.5">
                    <span>❤️ {Math.round(char.baseStats.hp * scale)}</span>
                    <span>⚔️ {Math.round(char.baseStats.atk * scale)}</span>
                    <span>⚡ {char.baseStats.speed}</span>
                  </div>
                </div>

                {owned ? (
                  <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-between text-[9px] text-neutral-300 tabular-nums">
                      <span>کارت:</span>
                      <span>
                        {reqCards !== null ? `${owned.cardsCount}/${reqCards}` : 'حداکثر'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-black/60 overflow-hidden">
                      <div
                        className={`h-full transition-all ${owned.canUpgrade ? 'bg-emerald-400' : rarityVis.bar}`}
                        style={{ width: `${cardProgress}%` }}
                      />
                    </div>
                    {reqCards !== null && reqGold !== null ? (
                      <button
                        type="button"
                        disabled={isBusy || !owned.canUpgrade}
                        onClick={() => void upgradeCharacter(char.id)}
                        className={[
                          'w-full py-1 rounded-lg text-[10px] font-black transition tabular-nums',
                          owned.canUpgrade && !isBusy
                            ? 'bg-emerald-400 text-neutral-950 hover:brightness-110 cursor-pointer'
                            : 'bg-black/40 text-neutral-500 cursor-not-allowed',
                        ].join(' ')}
                      >
                        ارتقا ↑ (🪙 {reqGold})
                      </button>
                    ) : (
                      <div className="text-center text-[9px] font-bold text-amber-300 py-1">
                        سقف لول {rarityDef.maxLevel}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center text-[9px] text-neutral-400 bg-black/40 rounded-lg py-1.5">
                    از طریق صندوقچه‌ها باز می‌شود
                  </div>
                )}

                {isPicked && (
                  <span className="absolute -top-1.5 -left-1.5 h-5 w-5 rounded-full bg-amber-400 text-neutral-950 text-[10px] font-black flex items-center justify-center shadow">
                    {selectedIds.indexOf(char.id) + 1}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
