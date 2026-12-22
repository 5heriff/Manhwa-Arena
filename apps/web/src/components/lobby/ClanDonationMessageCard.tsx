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
  if (isFulfilled) disabledReason = 'تکمیل شده';
  else if (isMine) disabledReason = 'درخواست شما';
  else if (donorLimitHit) disabledReason = 'حداکثر ۲ اهدا';
  else if (dailyLimitHit) disabledReason = 'سقف روزانه پر';
  else if (!hasCopy) disabledReason = 'موجودی: ۰';

  return (
    <div
      className={[
        'p-2.5 border flex items-center gap-2.5',
        isFulfilled
          ? 'bg-emerald-950/30 border-emerald-500/35'
          : isMine
            ? 'bg-violet-950/45 border-violet-400/45'
            : 'bg-[#191b2e]/95 border-amber-400/45',
      ].join(' ')}
      style={{
        clipPath:
          'polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px)',
      }}
    >
      <div className="relative h-12 w-12 shrink-0 rounded-lg overflow-hidden border border-amber-400/50 bg-black/60">
        {message.cardId && (
          <SmartImage
            src={getCharacterPortraitUrl(message.cardId)}
            alt={charDef?.nameFa ?? message.cardId}
            className="h-full w-full object-cover"
            fallback={
              <div className="h-full w-full flex items-center justify-center bg-violet-950/70">
                <GameIcon name="card" className="h-6 w-6" />
              </div>
            }
          />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-black text-amber-100 truncate game-title-stroke">
            <span>{message.username ?? 'بازیکن'}</span>
            <span className="text-neutral-300 font-bold"> • {charDef?.nameFa ?? message.cardId}</span>
          </div>
          {charDef && (
            <span className="shrink-0 text-[9px] font-black px-1.5 py-[1px] rounded bg-black/50 border border-white/15 text-sky-200">
              {RARITY_LABEL_FA[charDef.rarity]}
            </span>
          )}
        </div>

        <div className="mt-1.5 flex items-center gap-2">
          <div className="flex-1 h-2.5 rounded-full bg-black/80 border border-amber-500/30 overflow-hidden">
            <div
              className={[
                'h-full transition-all duration-300',
                isFulfilled
                  ? 'bg-gradient-to-l from-emerald-400 to-teal-500'
                  : 'bg-gradient-to-l from-amber-300 via-emerald-400 to-emerald-500',
              ].join(' ')}
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="text-[10px] font-black game-num text-amber-200 shrink-0">
            {donated}/{requested}
          </span>
        </div>

        <div className="mt-1 flex items-center justify-between text-[9px] text-neutral-300">
          <span>
            {reward && !isMine && !isFulfilled ? (
              <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                <GameIcon name="gold" className="h-3 w-3" />+{reward.gold}
                <span>•</span>+{reward.passXp} XP
              </span>
            ) : (
              <span>
                {myDonatedHere > 0 ? `شما ${myDonatedHere} کارت اهدا کرده‌اید` : 'درخواست کارت کلنی'}
              </span>
            )}
          </span>
          {!isMine && !isFulfilled && (
            <span className="text-neutral-400 game-num">موجودی شما: {ownedCopies}</span>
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
          className="min-w-[82px]"
        >
          {canDonate ? (
            <>
              <GameIcon name="plus" className="h-3.5 w-3.5" />
              <span>اهدا +۱</span>
            </>
          ) : isFulfilled ? (
            <>
              <GameIcon name="check" className="h-3.5 w-3.5" />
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
