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
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import { SmartImage } from '../common/SmartImage';
import { GameButton, GameIcon } from '../game-ui';

interface ClanRequestModalProps {
  profile: UserProfileDTO;
  isBusy: boolean;
  onSelect: (cardId: string) => void;
  onClose: () => void;
}

const RARITY_BADGE: Record<RarityId, { labelFa: string; cls: string }> = {
  common: { labelFa: 'معمولی', cls: 'bg-[#181E2B] text-[#96A0B5] border-[#38445C]' },
  rare: { labelFa: 'نادر', cls: 'bg-[#0F1D2E] text-[#38BDF8] border-[#38BDF8]/55' },
  epic: { labelFa: 'حماسی', cls: 'bg-[#1E1528] text-[#C084FC] border-[#A855F7]/50' },
  legendary: { labelFa: 'افسانه‌ای', cls: 'bg-[#2A1C0A] text-[#FDE68A] border-[#E6A83A]/60' },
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
      className="ui-backdrop-in absolute inset-0 z-[60] bg-[#090B10]/90 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="ui-modal-pop w-full max-w-[780px] max-h-[460px] flex flex-col bg-[#0D111A] border border-[#38445C] p-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#262F42]">
          <div className="flex items-center gap-2">
            <GameIcon name="card" className="h-5 w-5 text-[#E6A83A]" />
            <div>
              <h3 className="font-display text-lg text-[#F1EFEA] leading-none pt-0.5">
                انتخاب قهرمان برای درخواست از کلن
              </h3>
              <p className="text-[10.5px] text-[#96A0B5] mt-1">
                کارت‌های حماسی و افسانه‌ای قابل درخواست نیستند.
              </p>
            </div>
          </div>

          <GameButton
            variant="stone"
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
                    className="p-2 bg-[#090B10] border border-[#1E2534] flex flex-col items-center gap-1.5 text-center grayscale opacity-40 pointer-events-none select-none"
                  >
                    <div className="relative h-14 w-14 overflow-hidden border border-[#262F42] bg-[#090B10]">
                      <SmartImage
                        src={getCharacterPortraitUrl(ch.id)}
                        alt={ch.nameFa}
                        className="h-full w-full object-cover object-top"
                        fallback={
                          <div className="h-full w-full flex items-center justify-center bg-[#181E2B]">
                            <GameIcon name="lock" className="h-5 w-5 text-[#647087]" />
                          </div>
                        }
                      />
                      <span
                        className={`absolute bottom-0 inset-x-0 text-[8.5px] font-bold border-t ${rarityInfo.cls}`}
                      >
                        {rarityInfo.labelFa}
                      </span>
                    </div>

                    <div className="text-[11px] font-bold text-[#96A0B5] truncate w-full">
                      {ch.nameFa}
                    </div>

                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#11151E] border border-[#262F42] text-[9px] font-bold text-[#647087]">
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
                  className="p-2 bg-[#11151E] border border-[#262F42] hover:border-[#10B981] hover:bg-[#141E20] transition-colors flex flex-col items-center gap-1.5 text-center cursor-pointer disabled:opacity-50"
                >
                  <div className="relative h-14 w-14 overflow-hidden border border-[#38445C] bg-[#090B10]">
                    <SmartImage
                      src={getCharacterPortraitUrl(ch.id)}
                      alt={ch.nameFa}
                      className="h-full w-full object-cover object-top"
                      fallback={
                        <div className="h-full w-full flex items-center justify-center bg-[#181E2B]">
                          <GameIcon name="card" className="h-6 w-6 text-[#96A0B5]" />
                        </div>
                      }
                    />
                    <span
                      className={`absolute bottom-0 inset-x-0 text-[8.5px] font-bold border-t ${rarityInfo.cls}`}
                    >
                      {rarityInfo.labelFa}
                    </span>
                  </div>

                  <div className="text-[11px] font-bold text-[#F1EFEA] truncate w-full">
                    {ch.nameFa}
                  </div>

                  <div className="text-[9.5px] text-[#96A0B5] game-num">
                    موجودی: {formatFaNumber(uc?.cardsCount ?? 0)} | سقف: {formatFaNumber(maxReq)}
                  </div>

                  {reward && (
                    <div className="text-[9px] font-bold text-[#10B981] inline-flex items-center gap-1 game-num">
                      <GameIcon name="gold" className="h-3 w-3 text-[#FACC15]" />
                      <span>+{formatFaNumber(reward.gold)}</span>
                      <span className="text-[#647087]">•</span>
                      <span className="text-[#38BDF8]">+{formatFaNumber(reward.passXp)} امتیاز فصل</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
