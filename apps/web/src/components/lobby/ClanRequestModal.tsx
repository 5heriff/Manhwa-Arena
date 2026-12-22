import { useMemo } from 'react';
import {
  CHARACTERS,
  CLAN_DONATION_REWARD_BY_RARITY,
  CLAN_REQUESTABLE_RARITIES,
  CLAN_REQUEST_AMOUNT_BY_RARITY,
  type RarityId,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { getCharacterPortraitUrl } from '../../utils/assets';
import { soundManager } from '../../utils/soundManager';
import { SmartImage } from '../common/SmartImage';
import { GameButton, GameIcon, GamePanel } from '../game-ui';

interface ClanRequestModalProps {
  profile: UserProfileDTO;
  isBusy: boolean;
  onSelect: (cardId: string) => void;
  onClose: () => void;
}

const RARITY_BADGE: Record<RarityId, { labelFa: string; cls: string }> = {
  common: { labelFa: 'معمولی', cls: 'bg-slate-800 text-slate-200 border-slate-500/50' },
  rare: { labelFa: 'نادر', cls: 'bg-sky-950 text-sky-200 border-sky-400/60' },
  epic: { labelFa: 'حماسی', cls: 'bg-violet-950 text-violet-200 border-violet-400/50' },
  legendary: { labelFa: 'افسانه‌ای', cls: 'bg-amber-950 text-amber-200 border-amber-400/60' },
};

export function ClanRequestModal({
  profile,
  isBusy,
  onSelect,
  onClose,
}: ClanRequestModalProps) {
  const { charById, sortedCards } = useMemo(() => {
    const map = new Map(profile.characters.map((c) => [c.characterId, c]));
    const ownedRequestable: typeof CHARACTERS[number][] = [];
    const unownedRequestable: typeof CHARACTERS[number][] = [];
    const nonRequestable: typeof CHARACTERS[number][] = [];

    for (const ch of CHARACTERS) {
      const isReqRarity = CLAN_REQUESTABLE_RARITIES.includes(ch.rarity);
      if (!isReqRarity) {
        nonRequestable.push(ch);
      } else if (map.has(ch.id)) {
        ownedRequestable.push(ch);
      } else {
        unownedRequestable.push(ch);
      }
    }

    return {
      charById: map,
      sortedCards: [
        ...ownedRequestable.map((ch) => ({ ch, state: 'available' as const })),
        ...unownedRequestable.map((ch) => ({ ch, state: 'locked' as const })),
        ...nonRequestable.map((ch) => ({ ch, state: 'forbidden' as const })),
      ],
    };
  }, [profile.characters]);

  return (
    <div
      className="absolute inset-0 z-[60] bg-[#06040d]/85 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <GamePanel
        variant="obsidian"
        chamfer="lg"
        className="w-full max-w-[780px] max-h-[460px] flex flex-col"
        contentClassName="flex flex-col h-full min-h-0 p-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between pb-2.5 mb-2.5 border-b border-amber-500/25">
          <div className="flex items-center gap-2">
            <GameIcon name="card" className="h-5 w-5" />
            <div>
              <h3 className="text-sm font-black text-amber-200 game-title-stroke">
                انتخاب قهرمان برای درخواست از کلن
              </h3>
              <p className="text-[10.5px] text-neutral-300 mt-0.5">
                کارت‌های حماسی و افسانه‌ای قابل درخواست نیستند.
              </p>
            </div>
          </div>

          <GameButton
            variant="crimson"
            size="xs"
            onClick={() => {
              soundManager.playSfx('ui_click');
              onClose();
            }}
          >
            <GameIcon name="close" className="h-3.5 w-3.5" />
            <span>بستن</span>
          </GameButton>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto pl-1">
          <div className="grid grid-cols-4 gap-2">
            {sortedCards.map(({ ch, state }) => {
              const uc = charById.get(ch.id);
              const rarityInfo = RARITY_BADGE[ch.rarity];
              const maxReq = CLAN_REQUEST_AMOUNT_BY_RARITY[ch.rarity] ?? 0;
              const reward = CLAN_DONATION_REWARD_BY_RARITY[ch.rarity];
              const isAvailable = state === 'available';

              if (!isAvailable) {
                return (
                  <div
                    key={ch.id}
                    aria-disabled="true"
                    className="p-2 rounded-xl bg-[#11101a] border border-white/10 flex flex-col items-center gap-1.5 text-center grayscale opacity-40 pointer-events-none select-none"
                  >
                    <div className="relative h-14 w-14 rounded-lg overflow-hidden border border-white/15 bg-black/50">
                      <SmartImage
                        src={getCharacterPortraitUrl(ch.id)}
                        alt={ch.nameFa}
                        className="h-full w-full object-cover"
                        fallback={
                          <div className="h-full w-full flex items-center justify-center bg-slate-900">
                            <GameIcon name="lock" className="h-5 w-5" />
                          </div>
                        }
                      />
                      <span
                        className={`absolute bottom-0 inset-x-0 text-[8.5px] font-black border-t ${rarityInfo.cls}`}
                      >
                        {rarityInfo.labelFa}
                      </span>
                    </div>

                    <div className="text-[11px] font-black text-neutral-200 truncate w-full">
                      {ch.nameFa}
                    </div>

                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/60 border border-white/15 text-[9px] font-bold text-neutral-300">
                      <GameIcon name="lock" className="h-2.5 w-2.5" />
                      {state === 'locked' ? 'آزاد نشده' : 'غیرقابل درخواست'}
                    </span>
                  </div>
                );
              }

              return (
                <button
                  key={ch.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    soundManager.playSfx('ui_click');
                    onSelect(ch.id);
                  }}
                  className="p-2 rounded-xl bg-[#151423] border border-amber-500/25 hover:border-emerald-400 hover:bg-[#1a2224] transition-colors flex flex-col items-center gap-1.5 text-center cursor-pointer disabled:opacity-50"
                >
                  <div className="relative h-14 w-14 rounded-lg overflow-hidden border border-amber-400/35 bg-black/50">
                    <SmartImage
                      src={getCharacterPortraitUrl(ch.id)}
                      alt={ch.nameFa}
                      className="h-full w-full object-cover"
                      fallback={
                        <div className="h-full w-full flex items-center justify-center bg-violet-950/60">
                          <GameIcon name="card" className="h-6 w-6" />
                        </div>
                      }
                    />
                    <span
                      className={`absolute bottom-0 inset-x-0 text-[8.5px] font-black border-t ${rarityInfo.cls}`}
                    >
                      {rarityInfo.labelFa}
                    </span>
                  </div>

                  <div className="text-[11px] font-black text-amber-50 truncate w-full">
                    {ch.nameFa}
                  </div>

                  <div className="text-[9.5px] text-neutral-300 game-num">
                    موجودی: {uc?.cardsCount ?? 0} | سقف: {maxReq}
                  </div>

                  {reward && (
                    <div className="text-[9px] font-bold text-emerald-300 inline-flex items-center gap-1">
                      <GameIcon name="gold" className="h-3 w-3" />
                      <span>+{reward.gold}</span>
                      <span>•</span>
                      <span>+{reward.passXp} XP</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </GamePanel>
    </div>
  );
}
