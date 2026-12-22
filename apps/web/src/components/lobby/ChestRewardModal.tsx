import {
  CHARACTERS_CATALOG,
  CHARACTER_BY_ID,
  CHEST_LABELS_FA,
  type ChestRewardDTO,
} from '@manhwa-arena/shared';
import { FACTION_VISUALS, RARITY_VISUALS } from '../arena/constants';
import { SmartImage } from '../common/SmartImage';
import { GameButton, GameIcon, GamePanel } from '../game-ui';
import { getCharacterPortraitUrl, getChestImageUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';

interface ChestRewardModalProps {
  reward: ChestRewardDTO;
  onClose: () => void;
}

const CHEST_ICONS = {
  silver: 'chest_silver',
  gold: 'chest_gold',
  epic: 'chest_epic',
  legendary: 'chest_legendary',
} as const;

export function ChestRewardModal({ reward, onClose }: ChestRewardModalProps) {
  return (
    <div className="ui-backdrop-in absolute inset-0 z-[70] bg-[#06040d]/85 flex items-center justify-center p-4">
      <GamePanel variant="gold" chamfer="lg" className="ui-modal-pop w-full max-w-lg" contentClassName="p-5 space-y-4">
        <div className="text-center">
          <div className="mx-auto h-16 w-16 mb-1 flex items-center justify-center">
            <SmartImage
              src={getChestImageUrl(reward.chestType)}
              alt={CHEST_LABELS_FA[reward.chestType]}
              className="w-full h-full object-contain drop-shadow-[0_6px_16px_rgba(251,191,36,0.45)] pointer-events-none"
              fallback={<GameIcon name={CHEST_ICONS[reward.chestType]} className="h-12 w-12" />}
            />
          </div>
          <h3 className="text-lg font-black text-amber-300 game-title-stroke">
            غنایم {CHEST_LABELS_FA[reward.chestType]}
          </h3>
          <div className="flex items-center justify-center gap-3 mt-2 text-xs font-black">
            <span className="px-3 py-1 rounded bg-amber-500/20 border border-amber-400/45 text-amber-200 game-num inline-flex items-center gap-1">
              <GameIcon name="gold" className="h-3.5 w-3.5" /> +{formatFaNumber(reward.goldEarned)} سکه
            </span>
            {reward.crystalsSpent > 0 && (
              <span className="px-3 py-1 rounded bg-sky-500/20 border border-sky-400/45 text-sky-200 game-num inline-flex items-center gap-1">
                <GameIcon name="crystal" className="h-3.5 w-3.5" /> -{formatFaNumber(reward.crystalsSpent)} کریستال
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[210px] overflow-y-auto game-scroll px-1">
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
                  'relative border-2 p-2 text-center bg-gradient-to-b',
                  factionVis.cardGradient,
                  rarityVis.border,
                  rarityVis.glow,
                ].join(' ')}
                style={{
                  clipPath: 'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)',
                }}
              >
                {drop.isNewUnlock && (
                  <span className="absolute -top-2 right-2 px-1.5 py-0.5 rounded bg-emerald-400 text-neutral-950 text-[9px] font-black shadow border border-[#07070d]">
                    جدید!
                  </span>
                )}
                <div className="relative mx-auto h-12 w-12 bg-black/45 border border-white/15 flex items-center justify-center mb-1 overflow-hidden">
                  <SmartImage
                    src={getCharacterPortraitUrl(drop.characterId)}
                    alt={def.nameFa}
                    className="w-full h-full object-cover object-top pointer-events-none"
                    fallback={<span className="text-xl">{factionVis.icon}</span>}
                  />
                </div>
                <div className="text-[11px] font-black text-white truncate game-title-stroke">{def.nameFa}</div>
                <div className="mt-0.5">
                  <span className={`text-[9px] px-1.5 py-0.5 rounded ${rarityVis.badge}`}>
                    {rarityDef.nameFa}
                  </span>
                </div>
                <div className="mt-1.5 text-[11px] game-num text-amber-300">
                  +{formatFaNumber(drop.cardsAdded)} کارت
                </div>
                <div className="text-[9px] game-num text-neutral-200">
                  سطح {formatFaNumber(drop.newLevel)} • ذخیره: {formatFaNumber(drop.totalCards)}
                </div>
              </div>
            );
          })}
        </div>

        <GameButton
          variant="gold"
          size="md"
          fullWidth
          onClick={() => {
            soundManager.playSfx('ui_click');
            onClose();
          }}
        >
          دریافت و بستن
        </GameButton>
      </GamePanel>
    </div>
  );
}
