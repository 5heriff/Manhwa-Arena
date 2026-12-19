import {
  CHARACTERS_CATALOG,
  CHARACTER_BY_ID,
  CHEST_LABELS_FA,
  type ChestRewardDTO,
} from '@manhwa-arena/shared';
import { FACTION_VISUALS, RARITY_VISUALS } from '../arena/constants';

interface ChestRewardModalProps {
  reward: ChestRewardDTO;
  onClose: () => void;
}

const CHEST_ICONS = {
  silver: '🥈',
  gold: '🥇',
  epic: '🔮',
  legendary: '👑',
} as const;

export function ChestRewardModal({ reward, onClose }: ChestRewardModalProps) {
  return (
    <div className="absolute inset-0 z-[70] bg-black/82 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-gradient-to-b from-[#17192e] to-[#0c0d18] border border-amber-400/35 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.95)] space-y-4">
        <div className="text-center">
          <div className="text-5xl mb-1">{CHEST_ICONS[reward.chestType]}</div>
          <h3 className="text-lg font-black text-amber-300">
            غنایم {CHEST_LABELS_FA[reward.chestType]}
          </h3>
          <div className="flex items-center justify-center gap-3 mt-2 text-xs font-bold">
            <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 tabular-nums">
              🪙 +{reward.goldEarned} سکه
            </span>
            {reward.crystalsSpent > 0 && (
              <span className="px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-200 tabular-nums">
                💎 -{reward.crystalsSpent} کریستال
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[210px] overflow-y-auto px-1">
          {reward.cards.map((drop) => {
            const def = CHARACTER_BY_ID.get(drop.characterId);
            if (!def) return null;
            const rarityVis = RARITY_VISUALS[drop.rarity];
            const factionVis = FACTION_VISUALS[def.faction];
            const rarityDef = CHARACTERS_CATALOG.rarities[drop.rarity];

            return (
              <div
                key={drop.characterId}
                className={[
                  'relative rounded-xl border p-2.5 text-center bg-gradient-to-b',
                  factionVis.cardGradient,
                  rarityVis.border,
                  rarityVis.glow,
                ].join(' ')}
              >
                {drop.isNewUnlock && (
                  <span className="absolute -top-2 right-2 px-1.5 py-0.5 rounded-full bg-emerald-400 text-neutral-950 text-[9px] font-black shadow">
                    جدید!
                  </span>
                )}
                <div className="text-xl mb-1">{factionVis.icon}</div>
                <div className="text-[11px] font-black text-white truncate">{def.nameFa}</div>
                <div className="mt-0.5">
                  <span className={`text-[9px] px-1.5 py-0.5 rounded ${rarityVis.badge}`}>
                    {rarityDef.nameFa}
                  </span>
                </div>
                <div className="mt-1.5 text-[11px] font-extrabold text-amber-300 tabular-nums">
                  +{drop.cardsAdded} کارت
                </div>
                <div className="text-[9px] text-neutral-300 tabular-nums">
                  لول {drop.newLevel} • ذخیره: {drop.totalCards}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-orange-500 text-neutral-950 font-black text-sm hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
        >
          دریافت و بستن
        </button>
      </div>
    </div>
  );
}
