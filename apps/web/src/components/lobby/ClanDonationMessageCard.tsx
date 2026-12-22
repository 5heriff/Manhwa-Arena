import {
  CHARACTER_BY_ID,
  CLAN_DONATION_REWARD_BY_RARITY,
  CLAN_MAX_DONATIONS_PER_REQUEST,
  type ClanDonationStateDTO,
  type ClanMessageDTO,
  type RarityId,
  type UserProfileDTO,
} from '@manhwa-arena/shared';
import { getCharacterPortraitUrl } from '../../utils/assets';
import { formatFaNumber } from '../../utils/format';
import { soundManager } from '../../utils/soundManager';
import { SmartImage } from '../common/SmartImage';
import { GameButton, GameIcon } from '../game-ui';

interface ClanDonationMessageCardProps {
  message: ClanMessageDTO;
  profile: UserProfileDTO;
  donationState: ClanDonationStateDTO | null;
  isBusy: boolean;
  onDonate: (messageId: string) => void;
}

const RARITY_LABEL_FA: Record<RarityId, string> = {
  common: 'معمولی',
  rare: 'نادر',
  epic: 'حماسی',
  legendary: 'افسانه‌ای',
};

export function ClanDonationMessageCard({
  message,
  profile,
  donationState,
  isBusy,
  onDonate,
}: ClanDonationMessageCardProps) {
  const charDef = message.cardId ? CHARACTER_BY_ID.get(message.cardId) : undefined;
  const userChar = message.cardId
    ? profile.characters.find((c) => c.characterId === message.cardId)
    : undefined;
  const requested = message.requestedAmount ?? 1;
  const donated = message.donatedAmount ?? 0;
  const percent = Math.min(100, Math.round((donated / Math.max(1, requested)) * 100));
  const isFulfilled = donated >= requested;
  const isMine = message.userId === profile.id;
  const myDonatedHere = message.donorIds.filter((id) => id === profile.id).length;
  const donorLimitHit = myDonatedHere >= CLAN_MAX_DONATIONS_PER_REQUEST;
  const dailyLimitHit = (donationState?.remainingToday ?? 12) <= 0;
  const ownedCopies = userChar?.cardsCount ?? 0;
  const hasCopy = ownedCopies >= 1;
  const canDonate =
    !isMine && !isFulfilled && !donorLimitHit && !dailyLimitHit && hasCopy && !isBusy;

  const reward = charDef ? CLAN_DONATION_REWARD_BY_RARITY[charDef.rarity] : undefined;

  let disabledReason = '';
  if (isFulfilled) disabledReason = 'تکمیل شد';
  else if (isMine) disabledReason = 'درخواست شما';
  else if (donorLimitHit) disabledReason = 'سقف ۲ اهدا';
  else if (dailyLimitHit) disabledReason = 'سقف روزانه';
  else if (!hasCopy) disabledReason = 'موجودی: ۰';

  return (
    <div
      className={[
        'p-2.5 border flex items-center gap-2.5 bg-[#11151E]',
        isFulfilled
          ? 'border-[#10B981]/45 border-r-2 border-r-[#10B981]'
          : isMine
            ? 'border-[#38445C] border-r-2 border-r-[#E6A83A]'
            : 'border-[#262F42] border-r-2 border-r-[#38BDF8]',
      ].join(' ')}
    >
      <div className="relative h-12 w-12 shrink-0 overflow-hidden border border-[#38445C] bg-[#090B10]">
        {message.cardId && (
          <SmartImage
            src={getCharacterPortraitUrl(message.cardId)}
            alt={charDef?.nameFa ?? message.cardId}
            className="h-full w-full object-cover object-top"
            fallback={
              <div className="h-full w-full flex items-center justify-center bg-[#181E2B]">
                <GameIcon name="card" className="h-5 w-5 text-[#96A0B5]" />
              </div>
            }
          />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-bold text-[#F1EFEA] truncate">
            <span>{message.username ?? 'بازیکن'}</span>
            <span className="text-[#96A0B5] font-medium"> • {charDef?.nameFa ?? message.cardId}</span>
          </div>
          {charDef && (
            <span className="shrink-0 text-[9px] font-bold px-1.5 py-[1px] bg-[#181E2B] border border-[#38445C] text-[#96A0B5]">
              {RARITY_LABEL_FA[charDef.rarity]}
            </span>
          )}
        </div>

        <div className="mt-1.5 flex items-center gap-2">
          <div className="flex-1 h-2 bg-[#090B10] border border-[#262F42] overflow-hidden">
            <div
              className={[
                'h-full transition-all duration-300',
                isFulfilled ? 'bg-[#10B981]' : 'bg-[#38BDF8]',
              ].join(' ')}
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="text-[10px] font-bold game-num text-[#F1EFEA] shrink-0">
            {formatFaNumber(donated)}/{formatFaNumber(requested)}
          </span>
        </div>

        <div className="mt-1 flex items-center justify-between text-[9px] text-[#96A0B5]">
          <span>
            {reward && !isMine && !isFulfilled ? (
              <span className="inline-flex items-center gap-1 text-[#10B981] font-bold">
                <GameIcon name="gold" className="h-3 w-3 text-[#FACC15]" />
                <span>+{formatFaNumber(reward.gold)}</span>
                <span className="text-[#647087]">•</span>
                <span className="text-[#38BDF8]">+{formatFaNumber(reward.passXp)} امتیاز فصل</span>
              </span>
            ) : (
              <span>
                {myDonatedHere > 0
                  ? `شما ${formatFaNumber(myDonatedHere)} کارت اهدا کرده‌اید`
                  : 'درخواست کارت کلنی'}
              </span>
            )}
          </span>
          {!isMine && !isFulfilled && (
            <span className="text-[#647087] game-num">
              موجودی شما: {formatFaNumber(ownedCopies)}
            </span>
          )}
        </div>
      </div>

      <div className="shrink-0">
        <GameButton
          variant={canDonate ? 'emerald' : 'stone'}
          size="xs"
          disabled={!canDonate}
          onClick={() => {
            soundManager.playSfx('ui_click');
            onDonate(message.id);
          }}
          className="min-w-[78px]"
        >
          {canDonate ? (
            <>
              <GameIcon name="plus" className="h-3.5 w-3.5" />
              <span>اهدا +{formatFaNumber(1)}</span>
            </>
          ) : isFulfilled ? (
            <>
              <GameIcon name="check" className="h-3.5 w-3.5 text-[#10B981]" />
              <span>{disabledReason}</span>
            </>
          ) : (
            <span>{disabledReason}</span>
          )}
        </GameButton>
      </div>
    </div>
  );
}
